import {
  telemetry as defaultTelemetry,
  type TelemetryPayload,
} from "../../services/telemetry";

export interface SocialTelemetryTracker {
  track(eventName: string, payload: TelemetryPayload): Promise<unknown>;
}

export interface PosterGeneratedTelemetryInput extends TelemetryPayload {
  userId?: string;
  playerId?: string;
  templateId?: string;
  posterId?: string;
  status?: string;
  requestId?: string;
}

export interface GroupShareOpenedTelemetryInput extends TelemetryPayload {
  userId?: string;
  playerId?: string;
  matchId?: string;
  sourceGroupKey?: string;
  source?: string;
  requestId?: string;
}

export interface PkReportViewedTelemetryInput extends TelemetryPayload {
  userId?: string;
  playerId?: string;
  opponentPlayerId?: string;
  opponentSource?: string;
  result?: string;
  requestId?: string;
}

export interface LeaderboardViewedTelemetryInput extends TelemetryPayload {
  userId?: string;
  playerId?: string;
  scope?: string;
  scoreType?: string;
  dateKey?: string;
  requestId?: string;
}

export function trackPosterGenerated(
  input: PosterGeneratedTelemetryInput,
  tracker: SocialTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("poster_generated", compactPayload({
    userId: input.userId,
    playerId: input.playerId,
    templateId: input.templateId,
    posterId: input.posterId,
    status: input.status,
    requestId: input.requestId,
  }));
}

export function trackGroupShareOpened(
  input: GroupShareOpenedTelemetryInput,
  tracker: SocialTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("group_share_opened", compactPayload({
    userId: input.userId,
    playerId: input.playerId,
    matchId: input.matchId,
    sourceGroupKey: input.sourceGroupKey,
    source: input.source,
    requestId: input.requestId,
  }));
}

export function trackPkReportViewed(
  input: PkReportViewedTelemetryInput,
  tracker: SocialTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("pk_report_viewed", compactPayload({
    userId: input.userId,
    playerId: input.playerId,
    opponentPlayerId: input.opponentPlayerId,
    opponentSource: input.opponentSource,
    result: input.result,
    requestId: input.requestId,
  }));
}

export function trackLeaderboardViewed(
  input: LeaderboardViewedTelemetryInput,
  tracker: SocialTelemetryTracker = defaultTelemetry,
): Promise<unknown> {
  return tracker.track("leaderboard_viewed", compactPayload({
    userId: input.userId,
    playerId: input.playerId,
    scope: input.scope,
    scoreType: input.scoreType,
    dateKey: input.dateKey,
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
