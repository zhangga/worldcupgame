import {
  telemetry as defaultTelemetry,
  type TelemetryPayload,
} from "../services/telemetry";

export interface AppTelemetryTracker {
  track(eventName: string, payload: TelemetryPayload): Promise<unknown>;
}

export interface AppStartedTelemetryInput extends TelemetryPayload {
  userId?: string;
  route?: string;
  clientVersion?: string;
  environment?: string;
  channel?: string;
}

export interface ScheduleViewedTelemetryInput extends TelemetryPayload {
  userId?: string;
  playerId?: string;
  matchCount?: number;
  dateKey?: string;
  source?: string;
}

export interface CriticalErrorTelemetryInput extends TelemetryPayload {
  userId?: string;
  playerId?: string;
  surface?: string;
  errorCode?: string;
  severity?: string;
  recoverable?: boolean;
  requestId?: string;
}

export function trackAppStarted(
  input: AppStartedTelemetryInput,
  tracker: AppTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("app_started", compactPayload({
    userId: input.userId,
    route: input.route,
    clientVersion: input.clientVersion,
    environment: input.environment,
    channel: input.channel,
  }));
}

export function trackScheduleViewed(
  input: ScheduleViewedTelemetryInput,
  tracker: AppTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("schedule_viewed", compactPayload({
    userId: input.userId,
    playerId: input.playerId,
    matchCount: input.matchCount,
    dateKey: input.dateKey,
    source: input.source,
  }));
}

export function trackCriticalError(
  input: CriticalErrorTelemetryInput,
  tracker: AppTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("critical_error", compactPayload({
    userId: input.userId,
    playerId: input.playerId,
    surface: input.surface,
    errorCode: input.errorCode,
    severity: input.severity,
    recoverable: input.recoverable,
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
