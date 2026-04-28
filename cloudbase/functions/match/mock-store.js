const fs = require("fs");
const path = require("path");

const DEFAULT_TIMEZONE = "Asia/Shanghai";
const VALID_OUTCOMES = new Set(["home_win", "draw", "away_win"]);
const VALID_LEVELS = new Set(["L1"]);

const seedPath = path.resolve(__dirname, "../../../tools/seed/mock-matches.json");

function loadSeedMatches() {
  const raw = fs.readFileSync(seedPath, "utf8");
  return JSON.parse(raw);
}

const state = {
  matches: loadSeedMatches(),
  predictions: [],
};

function resetMockStore() {
  state.matches = loadSeedMatches();
  state.predictions = [];
}

function getAction(event) {
  return event && (event.action || event.data?.action);
}

function getPayload(event) {
  if (!event) {
    return {};
  }

  if (event.data && typeof event.data === "object") {
    return {
      ...event.data,
      ...event,
    };
  }

  return event;
}

function getServerNow(event) {
  const payload = getPayload(event);
  return new Date(payload.__mockNow || Date.now());
}

function toIso(date) {
  return date.toISOString();
}

function getRequestId(context) {
  return (
    context?.requestId ||
    context?.request_id ||
    `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
}

function ok(data, context) {
  return {
    ok: true,
    data,
    requestId: getRequestId(context),
  };
}

function fail(errorCode, message, context) {
  return {
    ok: false,
    errorCode,
    message,
    requestId: getRequestId(context),
  };
}

function resolveOpenId(event, context) {
  const payload = getPayload(event);
  return (
    context?.OPENID ||
    context?.openid ||
    context?.WX_OPENID ||
    payload.__mockOpenid ||
    ""
  );
}

function userIdFromOpenId(openid) {
  return `user_${openid}`;
}

function makePredictionId(matchId, userId, level) {
  return `prediction_${matchId}_${userId}_${level}`;
}

function getDateKey(date, timezone = DEFAULT_TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function listMatchesByDate(dateKey, timezone = DEFAULT_TIMEZONE) {
  return state.matches
    .filter((match) => getDateKey(new Date(match.kickoffAt), timezone) === dateKey)
    .sort((left, right) => left.kickoffAt.localeCompare(right.kickoffAt));
}

function findMatch(matchId) {
  return state.matches.find((match) => match.id === matchId);
}

function listPredictionsForUser(userId, matchId) {
  return state.predictions.filter(
    (prediction) =>
      prediction.userId === userId &&
      (!matchId || prediction.matchId === matchId),
  );
}

function addPrediction(prediction) {
  state.predictions = [...state.predictions, prediction];
}

function findDuplicatePrediction(userId, matchId, level) {
  return state.predictions.find(
    (prediction) =>
      prediction.userId === userId &&
      prediction.matchId === matchId &&
      prediction.level === level,
  );
}

function isLocked(match, now) {
  return now.getTime() >= new Date(match.lockAt).getTime();
}

module.exports = {
  DEFAULT_TIMEZONE,
  VALID_LEVELS,
  VALID_OUTCOMES,
  addPrediction,
  fail,
  findDuplicatePrediction,
  findMatch,
  getAction,
  getDateKey,
  getPayload,
  getServerNow,
  isLocked,
  listMatchesByDate,
  listPredictionsForUser,
  makePredictionId,
  ok,
  resetMockStore,
  resolveOpenId,
  state,
  toIso,
  userIdFromOpenId,
};

