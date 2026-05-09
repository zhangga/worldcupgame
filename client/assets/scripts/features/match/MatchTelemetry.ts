import type {
  MatchGetDetailResponse,
  PlayerDto,
} from "../../services/api/ApiTypes";
import {
  telemetry as defaultTelemetry,
  type TelemetryPayload,
} from "../../services/telemetry";

export interface MatchTelemetryTracker {
  track(eventName: string, payload: TelemetryPayload): Promise<unknown>;
}

export function trackMatchViewed(
  detail: MatchGetDetailResponse,
  player?: PlayerDto,
  tracker: MatchTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  const payload: TelemetryPayload = {
    matchId: detail.match.id,
    matchStatus: detail.match.status,
    canSubmitPrediction: detail.canSubmitPrediction,
  };

  if (player?.userId) {
    payload.userId = player.userId;
  }

  if (player?.id) {
    payload.playerId = player.id;
  }

  return tracker.track("match_viewed", payload);
}
