import {
  telemetry as defaultTelemetry,
  type TelemetryPayload,
} from "../../services/telemetry";

export interface MonetizationTelemetryTracker {
  track(eventName: string, payload: TelemetryPayload): Promise<unknown>;
}

export interface RewardedVideoCompletedTelemetryInput extends TelemetryPayload {
  userId?: string;
  rewardId?: string;
  adScene?: string;
  watchStatus?: string;
  requestId?: string;
}

export function trackRewardedVideoCompleted(
  input: RewardedVideoCompletedTelemetryInput,
  tracker: MonetizationTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("rewarded_video_completed", compactPayload({
    userId: input.userId,
    rewardId: input.rewardId,
    adScene: input.adScene,
    watchStatus: input.watchStatus,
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
