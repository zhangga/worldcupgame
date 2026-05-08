import type { ApiClient } from "../../services/api/ApiClient";
import type {
  ApiResponse,
  MatchOutcome,
  PredictionDto,
  PredictionSubmitResponse,
  SharedErrorCode,
} from "../../services/api/ApiTypes";

export const L1_OUTCOME_OPTIONS: readonly MatchOutcome[] = [
  "home_win",
  "draw",
  "away_win",
];

export interface L1PredictionSubmitResult {
  ok: boolean;
  prediction?: PredictionDto;
  message: string;
  errorCode?: SharedErrorCode;
  requestId?: string;
}

export interface L1PredictionControllerRuntime {
  api: ApiClient;
  getPlayerId: () => string | undefined;
}

export class L1PredictionController {
  private api: ApiClient | null = null;

  private getPlayerId: (() => string | undefined) | null = null;

  public configure(runtime: L1PredictionControllerRuntime): void {
    this.api = runtime.api;
    this.getPlayerId = runtime.getPlayerId;
  }

  public submitHomeWin(matchId: string): Promise<L1PredictionSubmitResult> {
    return this.submit(matchId, "home_win");
  }

  public submitDraw(matchId: string): Promise<L1PredictionSubmitResult> {
    return this.submit(matchId, "draw");
  }

  public submitAwayWin(matchId: string): Promise<L1PredictionSubmitResult> {
    return this.submit(matchId, "away_win");
  }

  public async submit(
    matchId: string,
    outcome: MatchOutcome,
  ): Promise<L1PredictionSubmitResult> {
    if (!this.api) {
      return {
        ok: false,
        message: "启动中，请稍后再试",
      };
    }

    const playerId = this.getPlayerId?.();

    if (!playerId) {
      return {
        ok: false,
        message: "请先创建球员",
      };
    }

    const response = await this.api.prediction.submit({
      matchId,
      playerId,
      level: "L1",
      pick: {
        level: "L1",
        outcome,
      },
    });

    return toL1PredictionSubmitResult(response);
  }
}

export function toL1PredictionSubmitResult(
  response: ApiResponse<PredictionSubmitResponse>,
): L1PredictionSubmitResult {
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

  if (errorCode === "MATCH_NOT_FOUND") {
    return "比赛不存在或已下线";
  }

  return fallbackMessage || "预测提交失败";
}
