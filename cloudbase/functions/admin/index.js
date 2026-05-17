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
const settlementFunction = require("../settlement/index.js");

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

  if (action === "retrySettlement") {
    return retrySettlement(event, context);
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

  const store = createStore(event, context);
  const affectedPredictionIds = await resolveAffectedPredictionIds(
    store,
    validation.value.matchId,
    validation.value.affectedPredictionIds,
  );
  const common = makeAuditContext(event, context);
  const auditLog = makeAdminAuditLog({
    ...common,
    operation: validation.value.operation,
    matchId: validation.value.matchId,
    targetId: validation.value.targetId,
    reason: validation.value.reason,
    evidenceIds: validation.value.evidenceIds,
    affectedPredictionIds,
    affectedRewardIds: validation.value.affectedRewardIds,
    affectedUserIds: validation.value.affectedUserIds,
    status: "recorded",
    scope: validation.value.scope,
  });
  const savedAuditLog = await saveAuditLog(store, auditLog);
  const compensationRecord = shouldWriteCompensationRecord(validation.value.operation)
    ? await saveCompensationRecord(
        store,
        makeCompensationRecord({
          ...common,
          auditLog: savedAuditLog,
          operation: validation.value.operation,
          matchId: validation.value.matchId,
          targetId: validation.value.targetId,
          reason: validation.value.reason,
          evidenceIds: validation.value.evidenceIds,
          affectedPredictionIds,
          affectedRewardIds: validation.value.affectedRewardIds,
          affectedUserIds: validation.value.affectedUserIds,
          status: "recorded",
          scope: validation.value.scope,
        }),
      )
    : undefined;

  return ok(
    {
      auditLog: savedAuditLog,
      ...(compensationRecord ? { compensationRecord } : {}),
    },
    context,
  );
}

async function retrySettlement(event, context) {
  if (!isAdminRequest(event, context)) {
    return fail("AUTH_REQUIRED", "需要管理员权限", context);
  }

  const payload = getPayload(event);
  const validation = validateRetrySettlementInput(payload);

  if (!validation.ok) {
    return fail("REQUEST_INVALID", validation.message, context);
  }

  const store = createStore(event, context);
  const beforeAffectedPredictionIds = await resolveAffectedPredictionIds(
    store,
    validation.value.matchId,
    validation.value.affectedPredictionIds,
  );
  const settlementResponse = await settlementFunction.main(
    {
      ...event,
      action: "settleMatch",
      matchId: validation.value.matchId,
    },
    context,
  );
  const scope = makeSettlementRetryScope(settlementResponse, beforeAffectedPredictionIds);
  const common = makeAuditContext(event, context);
  const auditLog = await saveAuditLog(
    store,
    makeAdminAuditLog({
      ...common,
      operation: "retry_settlement",
      matchId: validation.value.matchId,
      reason: validation.value.reason,
      evidenceIds: validation.value.evidenceIds,
      affectedPredictionIds: scope.settledPredictionIds,
      affectedRewardIds: scope.rewardIds,
      affectedUserIds: scope.userIds,
      status: settlementResponse.ok ? "completed" : "failed",
      scope,
    }),
  );

  if (!settlementResponse.ok) {
    return fail(settlementResponse.errorCode, settlementResponse.message, context);
  }

  return ok(
    {
      settlement: settlementResponse.data,
      auditLog,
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

  const affectedPredictionIds = await resolveAffectedPredictionIds(
    store,
    input.matchId,
    [],
  );
  const common = makeAuditContext(event, context);
  const resultReason = input.reason || "录入比赛最终结果";

  if (match.resultInput) {
    if (stableStringify(match.resultInput) === stableStringify(input.resultInput)) {
      const auditLog = await saveAuditLog(
        store,
        makeAdminAuditLog({
          ...common,
          operation: "set_match_result",
          matchId: input.matchId,
          reason: resultReason,
          affectedPredictionIds,
          status: "idempotent",
          scope: {
            resultSource: input.resultInput.resultSource,
          },
        }),
      );

      return ok(
        {
          match,
          result: match.result,
          idempotent: true,
          auditLog,
        },
        context,
      );
    }

    const conflictReason = input.reason || "比赛结果冲突，进入人工复核";
    const auditLog = await saveAuditLog(
      store,
      makeAdminAuditLog({
        ...common,
        operation: "manual_review",
        matchId: input.matchId,
        reason: conflictReason,
        affectedPredictionIds,
        status: "needs_review",
        scope: {
          existingResultInput: match.resultInput,
          incomingResultInput: input.resultInput,
        },
      }),
    );

    await markMatchNeedsReview(store, match, {
      requestId: common.requestId,
      operator: common.operator,
      reason: conflictReason,
      affectedPredictionIds,
      existingResultInput: match.resultInput,
      incomingResultInput: input.resultInput,
      reviewedAt: common.nowIso,
      auditLogId: auditLog.id,
    });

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
  const auditLog = await saveAuditLog(
    store,
    makeAdminAuditLog({
      ...common,
      operation: "set_match_result",
      matchId: input.matchId,
      reason: resultReason,
      affectedPredictionIds,
      status: "recorded",
      scope: {
        resultSource: input.resultInput.resultSource,
      },
    }),
  );

  return ok(
    {
      match: updatedMatch,
      result: updatedMatch.result,
      idempotent: false,
      auditLog,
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
    reason: normalizeReason(payload.reason),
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

function validateRetrySettlementInput(payload) {
  if (
    !payload.matchId ||
    typeof payload.matchId !== "string" ||
    payload.matchId.trim().length === 0
  ) {
    return validationFailure("matchId is required");
  }

  const reason = normalizeReason(payload.reason);

  if (!reason) {
    return validationFailure("reason is required");
  }

  return validationSuccess({
    matchId: payload.matchId.trim(),
    reason,
    evidenceIds: normalizeEvidenceIds(payload.evidenceIds || []),
    affectedPredictionIds: normalizeIdList(payload.affectedPredictionIds || []),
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
    affectedPredictionIds: normalizeIdList(payload.affectedPredictionIds || []),
    affectedRewardIds: normalizeIdList(payload.affectedRewardIds || []),
    affectedUserIds: normalizeIdList(payload.affectedUserIds || []),
    scope:
      payload.scope && typeof payload.scope === "object" && !Array.isArray(payload.scope)
        ? clone(payload.scope)
        : {},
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
  return normalizeIdList(value, 80);
}

function normalizeIdList(value, maxLength = 120) {
  const list = Array.isArray(value) ? value : [value];
  const seen = new Set();
  const normalized = [];

  for (const item of list) {
    if (typeof item !== "string" || !item.trim()) {
      continue;
    }

    const nextItem = item.trim().slice(0, maxLength);

    if (seen.has(nextItem)) {
      continue;
    }

    seen.add(nextItem);
    normalized.push(nextItem);
  }

  return normalized;
}

function normalizeReason(value, fallback = "") {
  if (typeof value === "string" && value.trim()) {
    return value.trim().slice(0, 240);
  }

  return fallback;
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

function makeAuditContext(event, context) {
  const nowIso = toIso(getServerNow(event));
  const openid = resolveOpenId(event, context);

  return {
    nowIso,
    operator: openid ? userIdFromOpenId(openid) : "admin_local",
    requestId: getContextRequestId(context),
  };
}

function makeAdminAuditLog({
  operation,
  matchId,
  targetId,
  reason,
  evidenceIds = [],
  operator,
  requestId,
  status,
  affectedPredictionIds = [],
  affectedRewardIds = [],
  affectedUserIds = [],
  scope = {},
  nowIso,
}) {
  return {
    id: makeAuditLogId({
      operation,
      matchId,
      targetId,
      requestId,
    }),
    operation,
    matchId,
    ...(targetId ? { targetId } : {}),
    reason,
    evidenceIds,
    operator,
    requestId,
    affectedPredictionIds,
    affectedRewardIds,
    affectedUserIds,
    scope,
    status,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function makeCompensationRecord({
  auditLog,
  operation,
  matchId,
  targetId,
  reason,
  evidenceIds,
  operator,
  requestId,
  status,
  affectedPredictionIds,
  affectedRewardIds,
  affectedUserIds,
  scope,
  nowIso,
}) {
  return {
    id: makeCompensationRecordId({
      operation,
      matchId,
      targetId,
      requestId,
    }),
    auditLogId: auditLog.id,
    operation,
    matchId,
    ...(targetId ? { targetId } : {}),
    reason,
    evidenceIds,
    operator,
    requestId,
    affectedPredictionIds,
    affectedRewardIds,
    affectedUserIds,
    scope,
    status,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

async function resolveAffectedPredictionIds(store, matchId, explicitIds = []) {
  if (explicitIds.length > 0) {
    return explicitIds;
  }

  if (typeof store.listPredictionsForMatch !== "function") {
    return [];
  }

  const predictions = await store.listPredictionsForMatch(matchId);
  return normalizeIdList(predictions.map((prediction) => prediction.id));
}

async function markMatchNeedsReview(
  store,
  match,
  {
    requestId,
    operator,
    reason,
    affectedPredictionIds,
    existingResultInput,
    incomingResultInput,
    reviewedAt,
    auditLogId,
  },
) {
  await store.updateMatch(match.id, {
    needsManualReview: true,
    reviewStatus: "needs_review",
    manualReview: {
      status: "needs_review",
      requestId,
      operator,
      reason,
      matchId: match.id,
      affectedPredictionIds,
      existingResultInput,
      incomingResultInput,
      auditLogId,
      createdAt: reviewedAt,
      updatedAt: reviewedAt,
    },
    updatedAt: reviewedAt,
  });
}

function makeSettlementRetryScope(settlementResponse, fallbackPredictionIds) {
  if (!settlementResponse.ok) {
    return {
      settledPredictionIds: [],
      pendingPredictionIds: fallbackPredictionIds,
      skippedCount: 0,
      failedCount: 0,
      rewardIds: [],
      userIds: [],
      errorCode: settlementResponse.errorCode,
    };
  }

  const settlement = settlementResponse.data;
  const settledPredictionIds = normalizeIdList(
    (settlement.settlements || []).map((item) => item.predictionId),
  );
  const pendingPredictionIds = normalizeIdList(
    (settlement.pendingPredictions || []).map((item) => item.id),
  );
  const rewardIds = normalizeIdList((settlement.rewards || []).map((item) => item.id));
  const userIds = normalizeIdList((settlement.rewards || []).map((item) => item.userId));

  return {
    settledPredictionIds,
    pendingPredictionIds,
    skippedCount: settlement.skippedCount || 0,
    failedCount: settlement.failedCount || 0,
    rewardIds,
    userIds,
  };
}

function shouldWriteCompensationRecord(operation) {
  return operation === "rollback_settlement" || operation === "reward_reissue";
}

async function saveAuditLog(store, auditLog) {
  if (store.kind === "memory") {
    const auditLogs = ensureAdminAuditLogs();
    const existingIndex = auditLogs.findIndex((item) => item.id === auditLog.id);

    if (existingIndex >= 0) {
      auditLogs[existingIndex] = clone(auditLog);
      return clone(auditLog);
    }

    auditLogs.push(clone(auditLog));
    return clone(auditLog);
  }

  if (typeof store._upsertById === "function") {
    return store._upsertById("adminAuditLogs", auditLog);
  }

  return auditLog;
}

async function saveCompensationRecord(store, compensationRecord) {
  if (store.kind === "memory") {
    const compensationRecords = ensureAdminCompensationRecords();
    const existingIndex = compensationRecords.findIndex(
      (item) => item.id === compensationRecord.id,
    );

    if (existingIndex >= 0) {
      compensationRecords[existingIndex] = clone(compensationRecord);
      return clone(compensationRecord);
    }

    compensationRecords.push(clone(compensationRecord));
    return clone(compensationRecord);
  }

  if (typeof store._upsertById === "function") {
    return store._upsertById("adminCompensationRecords", compensationRecord);
  }

  return compensationRecord;
}

function ensureAdminAuditLogs() {
  if (!Array.isArray(state.adminAuditLogs)) {
    state.adminAuditLogs = [];
  }

  return state.adminAuditLogs;
}

function ensureAdminCompensationRecords() {
  if (!Array.isArray(state.adminCompensationRecords)) {
    state.adminCompensationRecords = [];
  }

  return state.adminCompensationRecords;
}

function makeAuditLogId({ operation, matchId, targetId, requestId }) {
  return `admin_audit_${hashString(
    `${operation}:${matchId}:${targetId || ""}:${requestId}`,
  ).toString(36)}`;
}

function makeCompensationRecordId({ operation, matchId, targetId, requestId }) {
  return `admin_compensation_${hashString(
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
exports.retrySettlement = retrySettlement;
exports.setMatchResult = setMatchResult;
