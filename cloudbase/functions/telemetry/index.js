const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  ok,
  resolveOpenId,
  toIso,
  userIdFromOpenId,
} = require("../match/mock-store");

const TELEMETRY_EVENT_NAMES = [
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
];

const ALLOWED_EVENT_NAMES = new Set(TELEMETRY_EVENT_NAMES);

const ALLOWED_PAYLOAD_FIELDS = {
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

const telemetryEvents = [];

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "log") {
    return log(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported telemetry action: ${action || "empty"}`,
    context,
  );
}

function log(event, context) {
  const payload = getPayload(event);
  const validation = validateLogInput(payload);

  if (!validation.ok) {
    return fail("REQUEST_INVALID", validation.message, context);
  }

  const input = validation.value;
  const recordedAt = toIso(getServerNow(event));
  const userId = resolveTelemetryUserId(event, context, input.payload);
  const telemetryEvent = recordTelemetryEvent(input.eventName, input.payload, {
    clientTime: readOptionalString(payload.clientTime),
    recordedAt,
    userId,
  });

  return ok(
    {
      accepted: true,
      event: telemetryEvent,
    },
    context,
  );
}

function recordTelemetryEvent(eventName, payload = {}, options = {}) {
  if (!ALLOWED_EVENT_NAMES.has(eventName)) {
    return null;
  }

  const recordedAt = options.recordedAt || new Date().toISOString();
  const telemetryEvent = {
    id: makeTelemetryEventId(eventName, recordedAt),
    eventName,
    userId: options.userId,
    payload: sanitizeTelemetryPayload(eventName, payload),
    clientTime: options.clientTime,
    recordedAt,
  };

  telemetryEvents.push(telemetryEvent);
  return telemetryEvent;
}

function validateLogInput(payload) {
  if (
    !payload.eventName ||
    typeof payload.eventName !== "string" ||
    !ALLOWED_EVENT_NAMES.has(payload.eventName)
  ) {
    return validationFailure("eventName is required and must be supported");
  }

  if (
    payload.payload !== undefined &&
    (!payload.payload ||
      typeof payload.payload !== "object" ||
      Array.isArray(payload.payload))
  ) {
    return validationFailure("payload must be an object when provided");
  }

  return {
    ok: true,
    value: {
      eventName: payload.eventName,
      payload: payload.payload || {},
    },
  };
}

function resolveTelemetryUserId(event, context, payload) {
  if (isInternalUserId(payload.userId)) {
    return payload.userId;
  }

  const openid = resolveOpenId(event, context);

  if (!openid) {
    return undefined;
  }

  return userIdFromOpenId(openid);
}

function sanitizeTelemetryPayload(eventName, payload) {
  const allowedFields = new Set(ALLOWED_PAYLOAD_FIELDS[eventName] || []);

  return Object.keys(payload).reduce((next, key) => {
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

function sanitizeValue(value) {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  if (value && typeof value === "object") {
    return Object.keys(value).reduce((next, key) => {
      if (isSensitiveField(key)) {
        return next;
      }

      next[key] = sanitizeValue(value[key]);
      return next;
    }, {});
  }

  return value;
}

function isSensitiveField(fieldName) {
  return SENSITIVE_FIELD_NAMES.has(normalizeFieldName(fieldName));
}

function normalizeFieldName(fieldName) {
  return String(fieldName).toLowerCase().replace(/[_-]/g, "");
}

function isInternalUserId(value) {
  return typeof value === "string" && value.indexOf("user_") === 0;
}

function readOptionalString(value) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function makeTelemetryEventId(eventName, recordedAt) {
  const stamp = recordedAt.replace(/[^0-9]/g, "");
  return `telemetry_${eventName}_${stamp}_${telemetryEvents.length + 1}`;
}

function validationFailure(message) {
  return {
    ok: false,
    message,
  };
}

function getTelemetryEvents() {
  return telemetryEvents.map((event) => ({
    ...event,
    payload: {
      ...event.payload,
    },
  }));
}

function resetTelemetryEvents() {
  telemetryEvents.length = 0;
}

exports.main = main;
exports.log = log;
exports.getTelemetryEvents = getTelemetryEvents;
exports.recordTelemetryEvent = recordTelemetryEvent;
exports.resetTelemetryEvents = resetTelemetryEvents;
exports.sanitizeTelemetryPayload = sanitizeTelemetryPayload;
