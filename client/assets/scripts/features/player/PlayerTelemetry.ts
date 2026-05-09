import type {
  PlayerAttributeName,
  PlayerUpgradeResponse,
} from "../../services/api/ApiTypes";
import {
  telemetry as defaultTelemetry,
  type TelemetryPayload,
} from "../../services/telemetry";

export interface PlayerTelemetryTracker {
  track(eventName: string, payload: TelemetryPayload): Promise<unknown>;
}

export function trackAttributeUpgraded(
  response: PlayerUpgradeResponse,
  attribute: PlayerAttributeName,
  requestId?: string,
  tracker: PlayerTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  const payload: TelemetryPayload = {
    userId: response.player.userId,
    playerId: response.player.id,
    attribute,
    levels: getChangedLevels(response, attribute),
    spentTrainingPoints: response.spentTrainingPoints,
    oldRank: response.oldRank,
    newRank: response.newRank,
    promoted: response.promoted,
  };

  if (requestId) {
    payload.requestId = requestId;
  }

  return tracker.track("attribute_upgraded", payload);
}

function getChangedLevels(
  response: PlayerUpgradeResponse,
  attribute: PlayerAttributeName,
): number {
  return Math.max(
    0,
    (response.newAttributes[attribute] ?? 0) -
      (response.oldAttributes[attribute] ?? 0),
  );
}
