const {
  VALID_OUTCOMES,
  fail,
  getAction,
  getPayload,
  getServerNow,
  isAdminRequest,
  ok,
  resolveOpenId,
  toIso,
  userIdFromOpenId,
  state,
} = require("../match/mock-store");
const { createStore } = require("../_shared/store");

const VALID_FIRST_GOAL_SIDES = new Set(["home", "away", "none"]);
const VALID_RESULT_EVENT_TYPES = new Set([
  "clean_sheet",
  "red_card",
  "late_goal",
  "penalty_awarded",
]);
const VALID_COMPENSATION_OPERATIONS = new Set([
  "manual_review",
  "retry_settlement",
  "rollback_settlement",
  "reward_reissue",
]);
const SCORE_MIN = 0;
const SCORE_MAX = 20;

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "setMatchResult") {
    return setMatchResult(event, context);
  }

  if (action === "recordCompensationAction") {
    return recordCompensationAction(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported admin action: ${action || "empty"}`,
    context,
  );
}

async function recordCompensationAction(event, context) {
  if (!isAdminRequest(event, context)) {
    return fail("AUTH_REQUIRED", "需要管理员权限", context);
  }

  const payload = getPayload(event);
  const validation = validateCompensationActionInput(payload);

  if (!validation.ok) {
    return fail("REQUEST_INVALID", validation.message, context);
  }

  const recordedAt = toIso(getServerNow(event));
  const openid = resolveOpenId(event, context);
  const auditLog = {
    id: makeAuditLogId({
      operation: validation.value.operation,
      matchId: validation.value.matchId,
      targetId: validation.value.targetId,
      requestId: getContextRequestId(context),
    }),
    operation: validation.value.operation,
    matchId: validation.value.matchId,
    targetId: validation.value.targetId,
    reason: validation.value.reason,
    evidenceIds: validation.value.evidenceIds,
    operator: openid ? userIdFromOpenId(openid) : "admin_local",
    requestId: getContextRequestId(context),
    status: "recorded",
    createdAt: recordedAt,
    updatedAt: recordedAt,
  };
  const savedAuditLog = await saveAuditLog(createStore(event, context), auditLog);

  return ok(
    {
      auditLog: savedAuditLog,
    },
    context,
  );
}

async function setMatchResult(event, context) {
  if (!isAdminRequest(event, context)) {
    return fail("AUTH_REQUIRED", "需要管理员权限", context);
  }

  const payload = getPayload(event);
  const validation = validateSetMatchResultInput(payload);

  if (!validation.ok) {
    return fail("REQUEST_INVALID", validation.message, context);
  }

  const input = validation.value;
  const store = createStore(event, context);
  const match = await store.findMatch(input.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  if (match.resultInput) {
    if (stableStringify(match.resultInput) === stableStringify(input.resultInput)) {
      return ok(
        {
          match,
          result: match.result,
          idempotent: true,
        },
        context,
      );
    }

    return fail(
      "MATCH_RESULT_CONFLICT",
      "比赛已录入不同结果，需要人工确认后覆盖",
      context,
    );
  }

  const recordedAt = toIso(getServerNow(event));
  const openid = resolveOpenId(event, context);
  const recordedBy = openid ? userIdFromOpenId(openid) : "admin_local";

  const patch = {
    score: input.resultInput.finalScore,
    resultInput: input.resultInput,
    result: {
      ...input.resultInput,
      recordedAt,
      recordedBy,
      status: "confirmed",
    },
    resultSource: input.resultInput.resultSource,
    status: "finished",
    updatedAt: recordedAt,
    source: {
      ...match.source,
      provider: "manual",
      lastSyncedAt: recordedAt,
    },
  };
  const updatedMatch = await store.updateMatch(match.id, patch);

  return ok(
    {
      match: updatedMatch,
      result: updatedMatch.result,
      idempotent: false,
    },
    context,
  );
}

function validateSetMatchResultInput(payload) {
  if (
    !payload.matchId ||
    typeof payload.matchId !== "string" ||
    payload.matchId.trim().length === 0
  ) {
    return validationFailure("matchId is required");
  }

  if (hasDisabledMvpFields(payload)) {
    return validationFailure("MVP/POTM result fields are disabled for v1.0");
  }

  const score = readFinalScore(payload.finalScore);

  if (!score.ok) {
    return score;
  }

  if (!VALID_OUTCOMES.has(payload.outcome)) {
    return validationFailure("outcome must be home_win, draw, or away_win");
  }

  if (getOutcomeFromScore(score.value.home, score.value.away) !== payload.outcome) {
    return validationFailure("outcome must match finalScore");
  }

  const firstGoalSide = payload.firstGoalSide || "none";

  if (!VALID_FIRST_GOAL_SIDES.has(firstGoalSide)) {
    return validationFailure("firstGoalSide must be home, away, or none");
  }

  const specialEvents = readSpecialEvents(payload.specialEvents || []);

  if (!specialEvents.ok) {
    return specialEvents;
  }

  const reviewEvidence = normalizeReviewEvidence(payload.reviewEvidence || []);

  if (!reviewEvidence.ok) {
    return reviewEvidence;
  }

  if (
    !payload.resultSource ||
    typeof payload.resultSource !== "string" ||
    payload.resultSource.trim().length === 0
  ) {
    return validationFailure("resultSource is required");
  }

  return validationSuccess({
    matchId: payload.matchId.trim(),
    resultInput: {
      finalScore: {
        home: score.value.home,
        away: score.value.away,
        outcome: payload.outcome,
      },
      firstGoalSide,
      specialEvents: specialEvents.value,
      reviewEvidence: reviewEvidence.value,
      resultSource: payload.resultSource.trim(),
    },
  });
}

function validateCompensationActionInput(payload) {
  if (!VALID_COMPENSATION_OPERATIONS.has(payload.operation)) {
    return validationFailure(
      "operation must be manual_review, retry_settlement, rollback_settlement, or reward_reissue",
    );
  }

  if (
    !payload.matchId ||
    typeof payload.matchId !== "string" ||
    payload.matchId.trim().length === 0
  ) {
    return validationFailure("matchId is required");
  }

  if (
    typeof payload.reason !== "string" ||
    payload.reason.trim().length < 4
  ) {
    return validationFailure("reason is required");
  }

  return validationSuccess({
    operation: payload.operation,
    matchId: payload.matchId.trim(),
    targetId:
      typeof payload.targetId === "string" && payload.targetId.trim()
        ? payload.targetId.trim()
        : undefined,
    reason: payload.reason.trim().slice(0, 240),
    evidenceIds: normalizeEvidenceIds(payload.evidenceIds || []),
  });
}

function readFinalScore(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return validationFailure("finalScore must be an object");
  }

  if (!isValidScore(value.home) || !isValidScore(value.away)) {
    return validationFailure(`finalScore home/away must be ${SCORE_MIN}-${SCORE_MAX}`);
  }

  return validationSuccess({
    home: value.home,
    away: value.away,
  });
}

function readSpecialEvents(value) {
  if (!Array.isArray(value)) {
    return validationFailure("specialEvents must be an array");
  }

  const normalized = [];

  for (const item of value) {
    const event = normalizeSpecialEvent(item);

    if (!event.ok) {
      return event;
    }

    normalized.push(event.value);
  }

  return validationSuccess(normalized);
}

function normalizeSpecialEvent(item) {
  if (typeof item === "string") {
    if (!VALID_RESULT_EVENT_TYPES.has(item)) {
      return validationFailure(`${item} is not a supported result event`);
    }

    return validationSuccess({
      type: item,
    });
  }

  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return validationFailure("specialEvents items must be strings or objects");
  }

  if (!VALID_RESULT_EVENT_TYPES.has(item.type)) {
    return validationFailure(`${item.type || "empty"} is not a supported result event`);
  }

  const normalized = {
    type: item.type,
  };

  if (typeof item.side === "string") {
    normalized.side = item.side;
  }

  if (typeof item.minute === "number" && Number.isInteger(item.minute)) {
    normalized.minute = item.minute;
  }

  if (typeof item.outcome === "string") {
    normalized.outcome = item.outcome;
  }

  if (typeof item.evidence === "string") {
    normalized.evidence = item.evidence;
  }

  return validationSuccess(normalized);
}

function normalizeReviewEvidence(value) {
  if (typeof value === "string") {
    return validationSuccess([value]);
  }

  if (!Array.isArray(value)) {
    return validationFailure("reviewEvidence must be a string or array");
  }

  return validationSuccess(value);
}

function normalizeEvidenceIds(value) {
  const list = Array.isArray(value) ? value : [value];

  return list
    .filter((item) => typeof item === "string" && item.trim())
    .map((item) => item.trim().slice(0, 80));
}

function hasDisabledMvpFields(payload) {
  return (
    payload.mvp !== undefined ||
    payload.potm !== undefined ||
    payload.mvpPlayer !== undefined ||
    payload.potmPlayer !== undefined
  );
}

function isValidScore(value) {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= SCORE_MIN &&
    value <= SCORE_MAX
  );
}

function getOutcomeFromScore(homeScore, awayScore) {
  if (homeScore > awayScore) {
    return "home_win";
  }

  if (awayScore > homeScore) {
    return "away_win";
  }

  return "draw";
}

function stableStringify(value) {
  return JSON.stringify(value);
}

async function saveAuditLog(store, auditLog) {
  if (store.kind === "memory") {
    const auditLogs = ensureAdminAuditLogs();
    auditLogs.push(clone(auditLog));
    return clone(auditLog);
  }

  if (typeof store._upsertById === "function") {
    return store._upsertById("adminAuditLogs", auditLog);
  }

  return auditLog;
}

function ensureAdminAuditLogs() {
  if (!Array.isArray(state.adminAuditLogs)) {
    state.adminAuditLogs = [];
  }

  return state.adminAuditLogs;
}

function makeAuditLogId({ operation, matchId, targetId, requestId }) {
  return `admin_audit_${hashString(
    `${operation}:${matchId}:${targetId || ""}:${requestId}`,
  ).toString(36)}`;
}

function getContextRequestId(context) {
  return context?.requestId || context?.request_id || "req_admin_local";
}

function hashString(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

function validationSuccess(value) {
  return {
    ok: true,
    value,
  };
}

function validationFailure(message) {
  return {
    ok: false,
    message,
  };
}

exports.main = main;
exports.recordCompensationAction = recordCompensationAction;
exports.setMatchResult = setMatchResult;
