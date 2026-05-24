const {
  DEFAULT_TIMEZONE,
  canSubmitPredictionForMatch,
  fail,
  getAction,
  getDateKey,
  getPayload,
  getServerNow,
  isAdminRequest,
  isSystemRequest,
  ok,
  resolveOpenId,
  toIso,
  userIdFromOpenId,
} = require("./mock-store");
const { createStore } = require("../_shared/store");
const {
  API_FOOTBALL_PROVIDER,
  FOOTBALL_DATA_PROVIDER,
  mapSourceFixture,
} = require("./fixture-adapter");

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

  if (action === "syncFixtures") {
    return syncFixtures(event, context);
  }

  return fail("REQUEST_INVALID", `Unsupported match action: ${action || "empty"}`, context);
}

async function getToday(event, context) {
  const payload = getPayload(event);
  const timezone = payload.timezone || DEFAULT_TIMEZONE;
  const now = getServerNow(event);
  const today = getDateKey(now, timezone);
  const store = createStore(event, context);

  return ok(
    {
      matches: await store.listMatchesByDate(today, timezone),
      serverTime: toIso(now),
    },
    context,
  );
}

async function listByDate(event, context) {
  const payload = getPayload(event);
  const timezone = payload.timezone || DEFAULT_TIMEZONE;

  if (!payload.date || !/^\d{4}-\d{2}-\d{2}$/.test(payload.date)) {
    return fail("REQUEST_INVALID", "date must be YYYY-MM-DD", context);
  }

  return ok(
    {
      matches: await createStore(event, context).listMatchesByDate(
        payload.date,
        timezone,
      ),
      serverTime: toIso(getServerNow(event)),
    },
    context,
  );
}

async function getDetail(event, context) {
  const payload = getPayload(event);

  if (!payload.matchId) {
    return fail("REQUEST_INVALID", "matchId is required", context);
  }

  const store = createStore(event, context);
  const match = await store.findMatch(payload.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  const openid = resolveOpenId(event, context);
  const userId = openid ? userIdFromOpenId(openid) : "";
  const now = getServerNow(event);

  return ok(
    {
      match,
      myPredictions: userId
        ? await store.listPredictionsForUser(userId, match.id)
        : [],
      serverTime: toIso(now),
      canSubmitPrediction: canSubmitPredictionForMatch(match, now),
    },
    context,
  );
}

async function syncFixtures(event, context) {
  if (!isAdminRequest(event, context) && !isSystemRequest(event, context)) {
    return fail("AUTH_REQUIRED", "需要管理员或系统权限", context);
  }

  const payload = getPayload(event);
  const provider = payload.provider;

  if (![API_FOOTBALL_PROVIDER, FOOTBALL_DATA_PROVIDER].includes(provider)) {
    return fail("REQUEST_INVALID", "provider must be api_football or football_data_org", context);
  }

  if (!Array.isArray(payload.fixtures)) {
    return fail("REQUEST_INVALID", "fixtures must be an array", context);
  }

  const store = createStore(event, context);
  const syncedAt = toIso(getServerNow(event));
  const matches = [];
  const failures = [];

  for (const fixture of payload.fixtures) {
    const mapped = mapSourceFixture({
      provider,
      fixture,
      syncedAt,
    });

    if (!mapped.ok) {
      failures.push({
        message: mapped.message,
      });
      continue;
    }

    matches.push(await store.upsertMatch(mapped.value));
  }

  return ok(
    {
      provider,
      importedCount: matches.length,
      failedCount: failures.length,
      needsReviewCount: matches.filter((match) => match.needsManualReview).length,
      matches,
      failures,
    },
    context,
  );
}

exports.main = main;
exports.getToday = getToday;
exports.listByDate = listByDate;
exports.getDetail = getDetail;
exports.syncFixtures = syncFixtures;
