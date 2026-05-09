import type { PlayerDto } from "../../services/api/ApiTypes";
import {
  telemetry as defaultTelemetry,
  type TelemetryPayload,
} from "../../services/telemetry";

export interface OnboardingTelemetryTracker {
  track(eventName: string, payload: TelemetryPayload): Promise<unknown>;
}

export function trackOnboardingStart(
  tracker: OnboardingTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("onboarding_start", {
    route: "onboarding",
    source: "route_enter",
  });
}

export function trackPlayerCreated(
  player: PlayerDto,
  tracker: OnboardingTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("player_created", {
    userId: player.userId,
    playerId: player.id,
    templateId: player.templateId,
  });
}
