import {
  telemetry as defaultTelemetry,
  type TelemetryPayload,
} from "../../services/telemetry";

export interface SettlementTelemetryTracker {
  track(eventName: string, payload: TelemetryPayload): Promise<unknown>;
}

export interface RewardClaimedTelemetryInput extends TelemetryPayload {
  userId?: string;
  playerId?: string;
  rewardId?: string;
  settlementId?: string;
  trainingPoint?: number;
  coin?: number;
  requestId?: string;
}

export function trackRewardClaimed(
  input: RewardClaimedTelemetryInput,
  tracker: SettlementTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("reward_claimed", compactPayload({
    userId: input.userId,
    playerId: input.playerId,
    rewardId: input.rewardId,
    settlementId: input.settlementId,
    trainingPoint: input.trainingPoint,
    coin: input.coin,
    requestId: input.requestId,
  }));
}

function compactPayload(payload: TelemetryPayload): TelemetryPayload {
  return Object.keys(payload).reduce<TelemetryPayload>((next, key) => {
    const value = payload[key];

    if (value !== undefined) {
      next[key] = value;
    }

    return next;
  }, {});
}
