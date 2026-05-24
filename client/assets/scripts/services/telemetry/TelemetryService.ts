import {
  errorResponse,
  okResponse,
} from "../api/ApiClient";
import type { ApiResponse } from "../api/ApiTypes";

export const TELEMETRY_EVENT_NAMES = [
  "app_started",
  "onboarding_start",
  "player_created",
  "schedule_viewed",
  "match_viewed",
  "prediction_submitted",
  "prediction_error",
  "admin_result_set",
  "settlement_triggered",
  "reward_claimed",
  "attribute_upgraded",
  "poster_generated",
  "group_share_opened",
  "pk_report_viewed",
  "leaderboard_viewed",
  "rewarded_video_completed",
  "critical_error",
] as const;

export type TelemetryEventName = (typeof TELEMETRY_EVENT_NAMES)[number];

export type TelemetryPayloadValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly TelemetryPayloadValue[]
  | {
      readonly [key: string]: TelemetryPayloadValue;
    };

export type TelemetryPayload = Record<string, TelemetryPayloadValue>;

export type TelemetryEventPayloadMap = {
  app_started: TelemetryPayload & {
    userId?: string;
    route?: string;
    clientVersion?: string;
    environment?: string;
    channel?: string;
  };
  onboarding_start: TelemetryPayload & {
    userId?: string;
    route?: string;
    source?: string;
    sessionId?: string;
  };
  player_created: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    templateId?: string;
    nickname?: string;
  };
  schedule_viewed: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    matchCount?: number;
    dateKey?: string;
    source?: string;
  };
  match_viewed: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    matchId?: string;
    matchStatus?: string;
    canSubmitPrediction?: boolean;
  };
  prediction_submitted: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    matchId?: string;
    predictionId?: string;
    level?: string;
    outcome?: string;
    requestId?: string;
  };
  prediction_error: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    matchId?: string;
    level?: string;
    outcome?: string;
    errorCode?: string;
    message?: string;
    requestId?: string;
  };
  admin_result_set: TelemetryPayload & {
    userId?: string;
    matchId?: string;
    outcome?: string;
    finalScoreHome?: number;
    finalScoreAway?: number;
    resultSource?: string;
    idempotent?: boolean;
    requestId?: string;
  };
  settlement_triggered: TelemetryPayload & {
    userId?: string;
    matchId?: string;
    settledCount?: number;
    skippedCount?: number;
    failedCount?: number;
    rewardCount?: number;
    idempotent?: boolean;
    requestId?: string;
  };
  reward_claimed: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    rewardId?: string;
    settlementId?: string;
    trainingPoint?: number;
    coin?: number;
    requestId?: string;
  };
  attribute_upgraded: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    attribute?: string;
    levels?: number;
    spentTrainingPoints?: number;
    oldRank?: string;
    newRank?: string;
    promoted?: boolean;
    requestId?: string;
  };
  poster_generated: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    templateId?: string;
    posterId?: string;
    status?: string;
    requestId?: string;
  };
  group_share_opened: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    matchId?: string;
    sourceGroupKey?: string;
    source?: string;
    requestId?: string;
  };
  pk_report_viewed: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    opponentPlayerId?: string;
    opponentSource?: string;
    result?: string;
    requestId?: string;
  };
  leaderboard_viewed: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    scope?: string;
    scoreType?: string;
    dateKey?: string;
    requestId?: string;
  };
  rewarded_video_completed: TelemetryPayload & {
    userId?: string;
    rewardId?: string;
    adScene?: string;
    watchStatus?: string;
    requestId?: string;
  };
  critical_error: TelemetryPayload & {
    userId?: string;
    playerId?: string;
    surface?: string;
    errorCode?: string;
    severity?: string;
    recoverable?: boolean;
    requestId?: string;
  };
};

export interface TelemetryRecordedEvent {
  eventName: TelemetryEventName;
  payload: TelemetryPayload;
  clientTime: string;
}

export interface TelemetryTrackResponse {
  accepted: boolean;
  event: TelemetryRecordedEvent;
}

export interface TelemetryTransport {
  log(event: TelemetryRecordedEvent): Promise<ApiResponse<TelemetryTrackResponse>>;
}

export interface TelemetryOptions {
  transport?: TelemetryTransport;
  now?: () => string;
}

export interface MockTelemetryTransportOptions {
  print?: boolean;
}

const ALLOWED_PAYLOAD_FIELDS: Record<TelemetryEventName, readonly string[]> = {
  app_started: ["userId", "route", "clientVersion", "environment", "channel"],
  onboarding_start: ["userId", "route", "source", "sessionId"],
  player_created: ["userId", "playerId", "templateId", "nickname"],
  schedule_viewed: ["userId", "playerId", "matchCount", "dateKey", "source"],
  match_viewed: [
    "userId",
    "playerId",
    "matchId",
    "matchStatus",
    "canSubmitPrediction",
  ],
  prediction_submitted: [
    "userId",
    "playerId",
    "matchId",
    "predictionId",
    "level",
    "outcome",
    "requestId",
  ],
  prediction_error: [
    "userId",
    "playerId",
    "matchId",
    "level",
    "outcome",
    "errorCode",
    "message",
    "requestId",
  ],
  admin_result_set: [
    "userId",
    "matchId",
    "outcome",
    "finalScoreHome",
    "finalScoreAway",
    "resultSource",
    "idempotent",
    "requestId",
  ],
  settlement_triggered: [
    "userId",
    "matchId",
    "settledCount",
    "skippedCount",
    "failedCount",
    "rewardCount",
    "idempotent",
    "requestId",
  ],
  reward_claimed: [
    "userId",
    "playerId",
    "rewardId",
    "settlementId",
    "trainingPoint",
    "coin",
    "requestId",
  ],
  attribute_upgraded: [
    "userId",
    "playerId",
    "attribute",
    "levels",
    "spentTrainingPoints",
    "oldRank",
    "newRank",
    "promoted",
    "requestId",
  ],
  poster_generated: [
    "userId",
    "playerId",
    "templateId",
    "posterId",
    "status",
    "requestId",
  ],
  group_share_opened: [
    "userId",
    "playerId",
    "matchId",
    "sourceGroupKey",
    "source",
    "requestId",
  ],
  pk_report_viewed: [
    "userId",
    "playerId",
    "opponentPlayerId",
    "opponentSource",
    "result",
    "requestId",
  ],
  leaderboard_viewed: [
    "userId",
    "playerId",
    "scope",
    "scoreType",
    "dateKey",
    "requestId",
  ],
  rewarded_video_completed: [
    "userId",
    "rewardId",
    "adScene",
    "watchStatus",
    "requestId",
  ],
  critical_error: [
    "userId",
    "playerId",
    "surface",
    "errorCode",
    "severity",
    "recoverable",
    "requestId",
  ],
};

const SENSITIVE_FIELD_NAMES = new Set([
  "address",
  "avatarurl",
  "email",
  "idcard",
  "idnumber",
  "latitude",
  "location",
  "longitude",
  "mobile",
  "openid",
  "phonenumber",
  "phone",
  "realname",
  "unionid",
  "wxopenid",
]);

function isTelemetryEventName(value: string): value is TelemetryEventName {
  return TELEMETRY_EVENT_NAMES.indexOf(value as TelemetryEventName) >= 0;
}

function normalizeFieldName(fieldName: string): string {
  return fieldName.toLowerCase().replace(/[_-]/g, "");
}

function isSensitiveField(fieldName: string): boolean {
  return SENSITIVE_FIELD_NAMES.has(normalizeFieldName(fieldName));
}

function isInternalUserId(value: TelemetryPayloadValue): boolean {
  return typeof value === "string" && value.indexOf("user_") === 0;
}

function sanitizeValue(value: TelemetryPayloadValue): TelemetryPayloadValue {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  if (value && typeof value === "object") {
    return Object.keys(value).reduce<TelemetryPayload>((next, key) => {
      if (isSensitiveField(key)) {
        return next;
      }

      next[key] = sanitizeValue(value[key]);
      return next;
    }, {});
  }

  return value;
}

export function sanitizeTelemetryPayload(
  eventName: TelemetryEventName,
  payload: TelemetryPayload = {},
): TelemetryPayload {
  const allowedFields = new Set(ALLOWED_PAYLOAD_FIELDS[eventName]);
  return Object.keys(payload).reduce<TelemetryPayload>((next, key) => {
    if (!allowedFields.has(key) || isSensitiveField(key)) {
      return next;
    }

    const value = payload[key];

    if (key === "userId" && !isInternalUserId(value)) {
      return next;
    }

    next[key] = sanitizeValue(value);
    return next;
  }, {});
}

export class MockTelemetryTransport implements TelemetryTransport {
  private readonly bufferedEvents: TelemetryRecordedEvent[] = [];

  private readonly print: boolean;

  public constructor(options: MockTelemetryTransportOptions = {}) {
    this.print = options.print ?? true;
  }

  public async log(
    event: TelemetryRecordedEvent,
  ): Promise<ApiResponse<TelemetryTrackResponse>> {
    this.bufferedEvents.push(event);

    if (this.print) {
      console.log("[telemetry]", event.eventName, event.payload);
    }

    return okResponse({
      accepted: true,
      event,
    });
  }

  public getBufferedEvents(): readonly TelemetryRecordedEvent[] {
    return [...this.bufferedEvents];
  }

  public clear(): void {
    this.bufferedEvents.length = 0;
  }
}

export class Telemetry {
  private readonly transport: TelemetryTransport;

  private readonly now: () => string;

  public constructor(options: TelemetryOptions = {}) {
    this.transport = options.transport ?? new MockTelemetryTransport();
    this.now = options.now ?? (() => new Date().toISOString());
  }

  public async track<EventName extends TelemetryEventName>(
    eventName: EventName | string,
    payload: TelemetryEventPayloadMap[EventName] | TelemetryPayload = {},
  ): Promise<ApiResponse<TelemetryTrackResponse>> {
    if (!isTelemetryEventName(eventName)) {
      return errorResponse(
        "REQUEST_INVALID",
        `Unsupported telemetry event: ${eventName || "empty"}`,
      );
    }

    const event: TelemetryRecordedEvent = {
      eventName,
      payload: sanitizeTelemetryPayload(eventName, payload),
      clientTime: this.now(),
    };

    return this.transport.log(event);
  }
}

export const telemetry = new Telemetry();
