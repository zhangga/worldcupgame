const {
  DEFAULT_ENABLED_SPECIAL_EVENTS,
  PREDICTION_SCORE_MAX,
  PREDICTION_SCORE_MIN,
  VALID_LEVELS,
  VALID_OUTCOMES,
  VALID_SPECIAL_EVENTS,
  canSubmitPredictionForMatch,
  fail,
  getAction,
  getPayload,
  getServerNow,
  makePredictionId,
  ok,
  resolveOpenId,
  toIso,
  userIdFromOpenId,
  state,
} = require("../match/mock-store");
const { createStore } = require("../_shared/store");

const PREDICTION_GUARD_OPERATION = "prediction_submit_guard";

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "submit") {
    return submit(event, context);
  }

  if (action === "listMine") {
    return listMine(event, context);
  }

  if (action === "getMineForMatch") {
    return getMineForMatch(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported prediction action: ${action || "empty"}`,
    context,
  );
}

async function submit(event, context) {
  const payload = getPayload(event);
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const validation = validateSubmitPredictionRequest(payload);

  if (!validation.ok) {
    return fail("PREDICTION_INVALID", validation.message, context);
  }

  const input = validation.value;
  const store = createStore(event, context);
  const match = await store.findMatch(input.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  const now = getServerNow(event);

  if (!canSubmitPredictionForMatch(match, now)) {
    if (match.status !== "scheduled") {
      await recordPredictionGuard(store, {
        context,
        userId: userIdFromOpenId(openid),
        match,
        reason: "match_status_not_predictable",
        createdAt: toIso(now),
      });
    }

    return fail("MATCH_LOCKED", "比赛已锁盘", context);
  }

  const userId = userIdFromOpenId(openid);

  if (store.strictPlayerOwnership) {
    const player = await store.findPlayer(userId, input.playerId);

    if (!player) {
      return fail("PLAYER_NOT_FOUND", "球员不存在", context);
    }
  }

  const duplicate = await store.findDuplicatePrediction(
    userId,
    input.matchId,
    input.level,
  );

  if (duplicate) {
    return fail("PREDICTION_DUPLICATE", "该比赛已提交预测", context);
  }

  const submittedAt = toIso(now);
  const prediction = {
    id: makePredictionId(input.matchId, userId, input.level),
    userId,
    playerId: input.playerId,
    matchId: input.matchId,
    level: input.level,
    pick: input.pick,
    ...(input.sourceGroupKey ? { sourceGroupKey: input.sourceGroupKey } : {}),
    status: "submitted",
    submittedAt,
    createdAt: submittedAt,
    updatedAt: submittedAt,
  };

  const createResult = await store.createPrediction(prediction);

  if (!createResult.ok) {
    return fail(
      createResult.errorCode || "PREDICTION_DUPLICATE",
      "该比赛已提交预测",
      context,
    );
  }

  return ok(
    {
      prediction,
      match,
      serverTime: submittedAt,
    },
    context,
  );
}

async function listMine(event, context) {
  const payload = getPayload(event);
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const userId = userIdFromOpenId(openid);

  return ok(
    {
      predictions: await createStore(event, context).listPredictionsForUser(
        userId,
        payload.matchId,
        payload.status,
      ),
      nextCursor: undefined,
    },
    context,
  );
}

async function getMineForMatch(event, context) {
  const payload = getPayload(event);
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  if (!payload.matchId) {
    return fail("REQUEST_INVALID", "matchId is required", context);
  }

  const store = createStore(event, context);
  const match = await store.findMatch(payload.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  return ok(
    {
      match,
      predictions: await store.listPredictionsForUser(
        userIdFromOpenId(openid),
        payload.matchId,
      ),
    },
    context,
  );
}

function validateSubmitPredictionRequest(payload) {
  if (!payload.matchId) {
    return validationFailure("matchId is required");
  }

  if (!payload.playerId) {
    return validationFailure("playerId is required");
  }

  if (!VALID_LEVELS.has(payload.level)) {
    return validationFailure("level must be L1, L2, L3, or SUPER");
  }

  const level = payload.level;
  const pick = payload.pick;
  const sourceGroupKey = readSourceGroupKey(
    payload.sourceGroupKey || payload.groupKey,
  );

  if (!sourceGroupKey.ok) {
    return sourceGroupKey;
  }

  if (!isRecord(pick)) {
    return validationFailure("pick must be an object");
  }

  if (pick.level !== level) {
    return validationFailure("pick.level must match level");
  }

  if (!VALID_OUTCOMES.has(pick.outcome)) {
    return validationFailure("pick.outcome must be home_win, draw, or away_win");
  }

  if (level === "L1") {
    return validationSuccess({
      matchId: payload.matchId,
      playerId: payload.playerId,
      level,
      ...(sourceGroupKey.value
        ? { sourceGroupKey: sourceGroupKey.value }
        : {}),
      pick: {
        level,
        outcome: pick.outcome,
      },
    });
  }

  const homeScore = readScore(pick.homeScore, "pick.homeScore");

  if (!homeScore.ok) {
    return homeScore;
  }

  const awayScore = readScore(pick.awayScore, "pick.awayScore");

  if (!awayScore.ok) {
    return awayScore;
  }

  const outcomeFromScore = getOutcomeFromScore(
    homeScore.value,
    awayScore.value,
  );

  if (outcomeFromScore !== pick.outcome) {
    return validationFailure("pick.outcome must match homeScore and awayScore");
  }

  if (level === "L2") {
    return validationSuccess({
      matchId: payload.matchId,
      playerId: payload.playerId,
      level,
      ...(sourceGroupKey.value
        ? { sourceGroupKey: sourceGroupKey.value }
        : {}),
      pick: {
        level,
        outcome: pick.outcome,
        homeScore: homeScore.value,
        awayScore: awayScore.value,
      },
    });
  }

  const specialEvent = readSpecialEvent(pick.specialEvent);

  if (!specialEvent.ok) {
    return specialEvent;
  }

  const normalizedPick = {
    level,
    outcome: pick.outcome,
    homeScore: homeScore.value,
    awayScore: awayScore.value,
    specialEvent: specialEvent.value,
  };

  if (
    level === "SUPER" &&
    typeof pick.confidenceTag === "string" &&
    pick.confidenceTag.trim().length > 0
  ) {
    normalizedPick.confidenceTag = pick.confidenceTag.trim();
  }

  return validationSuccess({
    matchId: payload.matchId,
    playerId: payload.playerId,
    level,
    ...(sourceGroupKey.value
      ? { sourceGroupKey: sourceGroupKey.value }
      : {}),
    pick: normalizedPick,
  });
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readScore(value, fieldName) {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < PREDICTION_SCORE_MIN ||
    value > PREDICTION_SCORE_MAX
  ) {
    return validationFailure(
      `${fieldName} must be ${PREDICTION_SCORE_MIN}-${PREDICTION_SCORE_MAX}`,
    );
  }

  return validationSuccess(value);
}

function readSpecialEvent(value) {
  if (!VALID_SPECIAL_EVENTS.has(value)) {
    return validationFailure("pick.specialEvent is invalid");
  }

  if (!DEFAULT_ENABLED_SPECIAL_EVENTS.has(value)) {
    return validationFailure(`${value} is disabled by feature flag`);
  }

  return validationSuccess(value);
}

function readSourceGroupKey(value) {
  if (value === undefined || value === null || value === "") {
    return validationSuccess(undefined);
  }

  if (typeof value !== "string") {
    return validationFailure("sourceGroupKey must be a string");
  }

  const normalized = value.trim();

  if (!/^[A-Za-z0-9_-]{3,64}$/.test(normalized)) {
    return validationFailure("sourceGroupKey is invalid");
  }

  return validationSuccess(normalized);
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

async function recordPredictionGuard(
  store,
  { context, userId, match, reason, createdAt },
) {
  const log = {
    id: makePredictionGuardLogId({
      requestId: context?.requestId || context?.request_id || "request",
      userId,
      matchId: match.id,
      reason,
      createdAt,
    }),
    operation: PREDICTION_GUARD_OPERATION,
    requestId: context?.requestId || context?.request_id || "",
    userId,
    matchId: match.id,
    matchStatus: match.status,
    errorCode: "MATCH_LOCKED",
    reason,
    status: "blocked",
    createdAt,
    updatedAt: createdAt,
  };

  if (store.kind === "memory") {
    const logs = ensureMemorySecurityReviewLogs();
    const existingIndex = logs.findIndex((item) => item.id === log.id);

    if (existingIndex >= 0) {
      logs[existingIndex] = log;
      return;
    }

    logs.push(log);
    return;
  }

  if (typeof store._upsertById === "function") {
    await store._upsertById("securityReviewLogs", log);
  }
}

function ensureMemorySecurityReviewLogs() {
  if (!Array.isArray(state.securityReviewLogs)) {
    state.securityReviewLogs = [];
  }

  return state.securityReviewLogs;
}

function makePredictionGuardLogId({
  requestId,
  userId,
  matchId,
  reason,
  createdAt,
}) {
  return [
    "security_review",
    safeIdPart(requestId),
    safeIdPart(userId),
    safeIdPart(matchId),
    safeIdPart(reason),
    Date.parse(createdAt) || Date.now(),
  ].join("_");
}

function safeIdPart(value) {
  return String(value || "")
    .replace(/[^A-Za-z0-9_-]/g, "_")
    .slice(0, 80);
}

exports.main = main;
exports.submit = submit;
exports.listMine = listMine;
exports.getMineForMatch = getMineForMatch;
