import type { ApiClient } from "../../services/api/ApiClient";
import type {
  ApiResponse,
  MatchOutcome,
  PredictionDto,
  PredictionLevel,
  PredictionSubmitResponse,
  SharedErrorCode,
} from "../../services/api/ApiTypes";
import {
  telemetry as defaultTelemetry,
  type TelemetryPayload,
} from "../../services/telemetry";

export type StablePredictionEvent = "clean_sheet" | "red_card" | "late_goal";

export const L1_OUTCOME_OPTIONS: readonly MatchOutcome[] = [
  "home_win",
  "draw",
  "away_win",
];

export const STABLE_PREDICTION_EVENTS: readonly StablePredictionEvent[] = [
  "clean_sheet",
  "red_card",
  "late_goal",
];

export interface PredictionSubmitResult {
  ok: boolean;
  prediction?: PredictionDto;
  message: string;
  errorCode?: SharedErrorCode;
  requestId?: string;
}

export interface PredictionTelemetryTracker {
  track(eventName: string, payload: TelemetryPayload): Promise<unknown>;
}

export interface MatchPredictionControllerRuntime {
  api: ApiClient;
  getUserId?: () => string | undefined;
  getPlayerId: () => string | undefined;
  getSourceGroupKey?: (matchId: string) => string | undefined;
  telemetry?: PredictionTelemetryTracker;
}

export class MatchPredictionController {
  private api: ApiClient | null = null;

  private getUserId: (() => string | undefined) | null = null;

  private getPlayerId: (() => string | undefined) | null = null;

  private getSourceGroupKey:
    | ((matchId: string) => string | undefined)
    | null = null;

  private telemetry: PredictionTelemetryTracker = defaultTelemetry;

  public configure(runtime: MatchPredictionControllerRuntime): void {
    this.api = runtime.api;
    this.getUserId = runtime.getUserId ?? null;
    this.getPlayerId = runtime.getPlayerId;
    this.getSourceGroupKey = runtime.getSourceGroupKey ?? null;
    this.telemetry = runtime.telemetry ?? defaultTelemetry;
  }

  public submitL1Outcome(
    matchId: string,
    outcome: MatchOutcome,
  ): Promise<PredictionSubmitResult> {
    return this.submit(matchId, "L1", {
      level: "L1",
      outcome,
    });
  }

  public submitL2Score(
    matchId: string,
    homeScore: number,
    awayScore: number,
  ): Promise<PredictionSubmitResult> {
    const scoreError = validateScoreRange(homeScore, awayScore);

    if (scoreError) {
      this.trackPredictionError(matchId, "L2", undefined, scoreError);
      return Promise.resolve(scoreError);
    }

    return this.submit(matchId, "L2", {
      level: "L2",
      outcome: getOutcomeFromScore(homeScore, awayScore),
      homeScore,
      awayScore,
    });
  }

  public submitL3Event(
    matchId: string,
    homeScore: number,
    awayScore: number,
    specialEvent: StablePredictionEvent | string,
  ): Promise<PredictionSubmitResult> {
    const scoreError = validateScoreRange(homeScore, awayScore);

    if (scoreError) {
      this.trackPredictionError(matchId, "L3", undefined, scoreError);
      return Promise.resolve(scoreError);
    }

    if (!isStablePredictionEvent(specialEvent)) {
      const result = toLocalInvalidResult("请选择可用事件");
      this.trackPredictionError(
        matchId,
        "L3",
        {
          level: "L3",
          outcome: getOutcomeFromScore(homeScore, awayScore),
          homeScore,
          awayScore,
          specialEvent,
        },
        result,
      );
      return Promise.resolve(result);
    }

    return this.submit(matchId, "L3", {
      level: "L3",
      outcome: getOutcomeFromScore(homeScore, awayScore),
      homeScore,
      awayScore,
      specialEvent,
    });
  }

  public submitSuperEvent(
    matchId: string,
    homeScore: number,
    awayScore: number,
    specialEvent: StablePredictionEvent | string,
  ): Promise<PredictionSubmitResult> {
    const scoreError = validateScoreRange(homeScore, awayScore);

    if (scoreError) {
      this.trackPredictionError(matchId, "SUPER", undefined, scoreError);
      return Promise.resolve(scoreError);
    }

    if (!isStablePredictionEvent(specialEvent)) {
      const result = toLocalInvalidResult("请选择可用事件");
      this.trackPredictionError(
        matchId,
        "SUPER",
        {
          level: "SUPER",
          outcome: getOutcomeFromScore(homeScore, awayScore),
          homeScore,
          awayScore,
          specialEvent,
        },
        result,
      );
      return Promise.resolve(result);
    }

    return this.submit(matchId, "SUPER", {
      level: "SUPER",
      outcome: getOutcomeFromScore(homeScore, awayScore),
      homeScore,
      awayScore,
      specialEvent,
      confidenceTag: "high_risk_high_reward",
    });
  }

  private async submit(
    matchId: string,
    level: PredictionLevel,
    pick: PredictionDto["pick"],
  ): Promise<PredictionSubmitResult> {
    if (!this.api) {
      const result: PredictionSubmitResult = {
        ok: false,
        message: "启动中，请稍后再试",
      };
      this.trackPredictionError(matchId, level, pick, result);
      return result;
    }

    const playerId = this.getPlayerId?.();

    if (!playerId) {
      const result: PredictionSubmitResult = {
        ok: false,
        message: "请先创建球员",
      };
      this.trackPredictionError(matchId, level, pick, result);
      return result;
    }

    const sourceGroupKey = this.getSourceGroupKey?.(matchId);
    const response = await this.api.prediction.submit({
      matchId,
      playerId,
      level,
      pick,
      ...(sourceGroupKey ? { sourceGroupKey } : {}),
    });

    const result = toPredictionSubmitResult(response);

    if (result.ok && result.prediction) {
      this.trackPredictionSubmitted(matchId, pick, result);
    } else {
      this.trackPredictionError(matchId, level, pick, result);
    }

    return result;
  }

  private trackPredictionSubmitted(
    matchId: string,
    pick: PredictionDto["pick"],
    result: PredictionSubmitResult,
  ): void {
    if (!result.prediction) {
      return;
    }

    void this.telemetry.track("prediction_submitted", {
      userId: result.prediction.userId,
      playerId: result.prediction.playerId,
      matchId,
      predictionId: result.prediction.id,
      level: result.prediction.level,
      outcome: pick.outcome,
      requestId: result.requestId,
    });
  }

  private trackPredictionError(
    matchId: string,
    level: PredictionLevel,
    pick: PredictionDto["pick"] | undefined,
    result: PredictionSubmitResult,
  ): void {
    const payload: TelemetryPayload = {
      matchId,
      level,
      message: result.message,
    };
    const userId = this.getUserId?.();
    const playerId = this.getPlayerId?.();

    if (userId) {
      payload.userId = userId;
    }

    if (playerId) {
      payload.playerId = playerId;
    }

    if (pick?.outcome) {
      payload.outcome = pick.outcome;
    }

    if (result.errorCode) {
      payload.errorCode = result.errorCode;
    }

    if (result.requestId) {
      payload.requestId = result.requestId;
    }

    void this.telemetry.track("prediction_error", payload);
  }
}

export function toPredictionSubmitResult(
  response: ApiResponse<PredictionSubmitResponse>,
): PredictionSubmitResult {
  if (response.ok && response.data) {
    return {
      ok: true,
      prediction: response.data.prediction,
      message: "预测已提交",
      requestId: response.requestId,
    };
  }

  return {
    ok: false,
    message: getPredictionErrorMessage(response.errorCode, response.message),
    errorCode: response.errorCode,
    requestId: response.requestId,
  };
}

export function getPredictionErrorMessage(
  errorCode?: SharedErrorCode,
  fallbackMessage?: string,
): string {
  if (errorCode === "PREDICTION_DUPLICATE") {
    return "该层预测已提交";
  }

  if (errorCode === "MATCH_LOCKED") {
    return "比赛已锁盘";
  }

  if (errorCode === "PREDICTION_INVALID") {
    return "预测内容不符合规则";
  }

  if (errorCode === "MATCH_NOT_FOUND") {
    return "比赛不存在或已下线";
  }

  return fallbackMessage || "预测提交失败";
}

export function getOutcomeFromScore(
  homeScore: number,
  awayScore: number,
): MatchOutcome {
  if (homeScore > awayScore) {
    return "home_win";
  }

  if (awayScore > homeScore) {
    return "away_win";
  }

  return "draw";
}

export function isStablePredictionEvent(
  value: string,
): value is StablePredictionEvent {
  return STABLE_PREDICTION_EVENTS.indexOf(value as StablePredictionEvent) >= 0;
}

function validateScoreRange(
  homeScore: number,
  awayScore: number,
): PredictionSubmitResult | undefined {
  if (!isValidScore(homeScore) || !isValidScore(awayScore)) {
    return toLocalInvalidResult("比分需为 0-20 的整数");
  }

  return undefined;
}

function isValidScore(score: number): boolean {
  return Number.isInteger(score) && score >= 0 && score <= 20;
}

function toLocalInvalidResult(message: string): PredictionSubmitResult {
  return {
    ok: false,
    message,
    errorCode: "PREDICTION_INVALID",
  };
}
