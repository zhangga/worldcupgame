import type { ApiClient } from "../../services/api/ApiClient";
import type { MatchOutcome } from "../../services/api/ApiTypes";
import {
  L1_OUTCOME_OPTIONS,
  MatchPredictionController,
  type PredictionSubmitResult,
  type PredictionTelemetryTracker,
  getPredictionErrorMessage,
  toPredictionSubmitResult,
} from "./MatchPredictionController";

export { L1_OUTCOME_OPTIONS, getPredictionErrorMessage, toPredictionSubmitResult };

export type L1PredictionSubmitResult = PredictionSubmitResult;

export interface L1PredictionControllerRuntime {
  api: ApiClient;
  getUserId?: () => string | undefined;
  getPlayerId: () => string | undefined;
  telemetry?: PredictionTelemetryTracker;
}

export class L1PredictionController {
  private readonly matchPredictionController = new MatchPredictionController();

  public configure(runtime: L1PredictionControllerRuntime): void {
    this.matchPredictionController.configure(runtime);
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
    return this.matchPredictionController.submitL1Outcome(matchId, outcome);
  }
}

export const toL1PredictionSubmitResult = toPredictionSubmitResult;
