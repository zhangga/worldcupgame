const {
  VALID_LEVELS,
  VALID_OUTCOMES,
  addPrediction,
  fail,
  findDuplicatePrediction,
  findMatch,
  getAction,
  getPayload,
  getServerNow,
  isLocked,
  listPredictionsForUser,
  makePredictionId,
  ok,
  resolveOpenId,
  toIso,
  userIdFromOpenId,
} = require("../match/mock-store");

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

function submit(event, context) {
  const payload = getPayload(event);
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const validationError = validateL1Request(payload);

  if (validationError) {
    return fail("PREDICTION_INVALID", validationError, context);
  }

  const match = findMatch(payload.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  const now = getServerNow(event);

  if (isLocked(match, now)) {
    return fail("MATCH_LOCKED", "比赛已锁盘", context);
  }

  const userId = userIdFromOpenId(openid);
  const duplicate = findDuplicatePrediction(userId, payload.matchId, payload.level);

  if (duplicate) {
    return fail("PREDICTION_DUPLICATE", "该比赛已提交预测", context);
  }

  const submittedAt = toIso(now);
  const prediction = {
    id: makePredictionId(payload.matchId, userId, payload.level),
    userId,
    playerId: payload.playerId,
    matchId: payload.matchId,
    level: payload.level,
    pick: {
      level: "L1",
      outcome: payload.pick.outcome,
    },
    status: "submitted",
    submittedAt,
    createdAt: submittedAt,
    updatedAt: submittedAt,
  };

  addPrediction(prediction);

  return ok(
    {
      prediction,
      match,
      serverTime: submittedAt,
    },
    context,
  );
}

function listMine(event, context) {
  const payload = getPayload(event);
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const userId = userIdFromOpenId(openid);

  return ok(
    {
      predictions: listPredictionsForUser(userId, payload.matchId),
      nextCursor: undefined,
    },
    context,
  );
}

function getMineForMatch(event, context) {
  const payload = getPayload(event);
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  if (!payload.matchId) {
    return fail("REQUEST_INVALID", "matchId is required", context);
  }

  const match = findMatch(payload.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  return ok(
    {
      match,
      predictions: listPredictionsForUser(
        userIdFromOpenId(openid),
        payload.matchId,
      ),
    },
    context,
  );
}

function validateL1Request(payload) {
  if (!payload.matchId) {
    return "matchId is required";
  }

  if (!payload.playerId) {
    return "playerId is required";
  }

  if (!VALID_LEVELS.has(payload.level)) {
    return "T04 POC only supports level L1";
  }

  if (!payload.pick || payload.pick.level !== "L1") {
    return "pick.level must be L1";
  }

  if (!VALID_OUTCOMES.has(payload.pick.outcome)) {
    return "pick.outcome must be home_win, draw, or away_win";
  }

  return "";
}

exports.main = main;
exports.submit = submit;
exports.listMine = listMine;
exports.getMineForMatch = getMineForMatch;

