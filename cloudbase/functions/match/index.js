const {
  DEFAULT_TIMEZONE,
  fail,
  findMatch,
  getAction,
  getDateKey,
  getPayload,
  getServerNow,
  isLocked,
  listMatchesByDate,
  listPredictionsForUser,
  ok,
  resolveOpenId,
  toIso,
  userIdFromOpenId,
} = require("./mock-store");

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "getToday") {
    return getToday(event, context);
  }

  if (action === "listByDate") {
    return listByDate(event, context);
  }

  if (action === "getDetail") {
    return getDetail(event, context);
  }

  return fail("REQUEST_INVALID", `Unsupported match action: ${action || "empty"}`, context);
}

function getToday(event, context) {
  const payload = getPayload(event);
  const timezone = payload.timezone || DEFAULT_TIMEZONE;
  const now = getServerNow(event);
  const today = getDateKey(now, timezone);

  return ok(
    {
      matches: listMatchesByDate(today, timezone),
      serverTime: toIso(now),
    },
    context,
  );
}

function listByDate(event, context) {
  const payload = getPayload(event);
  const timezone = payload.timezone || DEFAULT_TIMEZONE;

  if (!payload.date || !/^\d{4}-\d{2}-\d{2}$/.test(payload.date)) {
    return fail("REQUEST_INVALID", "date must be YYYY-MM-DD", context);
  }

  return ok(
    {
      matches: listMatchesByDate(payload.date, timezone),
      serverTime: toIso(getServerNow(event)),
    },
    context,
  );
}

function getDetail(event, context) {
  const payload = getPayload(event);

  if (!payload.matchId) {
    return fail("REQUEST_INVALID", "matchId is required", context);
  }

  const match = findMatch(payload.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  const openid = resolveOpenId(event, context);
  const userId = openid ? userIdFromOpenId(openid) : "";
  const now = getServerNow(event);

  return ok(
    {
      match,
      myPredictions: userId ? listPredictionsForUser(userId, match.id) : [],
      serverTime: toIso(now),
      canSubmitPrediction: !isLocked(match, now),
    },
    context,
  );
}

exports.main = main;
exports.getToday = getToday;
exports.listByDate = listByDate;
exports.getDetail = getDetail;

