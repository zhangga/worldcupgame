const {
  DEFAULT_TIMEZONE,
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
} = require("../match/mock-store");
const {
  STORE_MODE_MEMORY,
  createStore,
  memoryState,
} = require("../_shared/store");

const DEFAULT_TOP_LIMIT = 50;
const COLLECTION_LIMIT = 1000;
const AVATAR_FALLBACK = "avatar_placeholder";
const LEADERBOARD_DEGRADED_EMPTY_TEXT =
  "榜单暂时加载失败，请稍后再试；预测和成长流程不受影响";
const MAX_RANK_SCORE = 20000;
const MAX_DAILY_PREDICTION_SCORE = 1000;
const MAX_REVIEW_ITEMS = 100;
const FORBIDDEN_PUBLIC_TEXT_PATTERN =
  /FIFA|World Cup|世界杯|官方|球星|梅西|C罗|投注|下注|博彩|彩票/i;
const VALID_SCORE_TYPES = new Set(["rankScore", "predictionScore"]);
const DAILY_CACHE_SCORE_TYPES = ["rankScore", "predictionScore"];
const VALID_SCOPES = new Set(["world", "friends", "team"]);
const RANK_LABELS = {
  training_camp: "训练营",
  reserve: "预备队",
  starter: "主力",
  core: "核心",
  legend: "传奇",
  king: "球王",
};
const LEVEL_PARTICIPATION_SCORE = {
  L1: 1,
  L2: 2,
  L3: 3,
  SUPER: 4,
};
const LEVEL_SETTLED_SCORE = {
  L1: 10,
  L2: 20,
  L3: 35,
  SUPER: 60,
};
const LEVEL_ORDER = {
  L1: 1,
  L2: 2,
  L3: 3,
  SUPER: 4,
};

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "getDaily") {
    return getDaily(event, context);
  }

  if (action === "recalculateDaily") {
    return recalculateDaily(event, context);
  }

  if (action === "recalculateDailyAll") {
    return recalculateDailyAll(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported leaderboard action: ${action || "empty"}`,
    context,
  );
}

async function getDaily(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const request = parseLeaderboardRequest(event);

  if (!request.ok) {
    return fail("REQUEST_INVALID", request.message, context);
  }

  if (request.value.scope !== "world") {
    return ok(
      makeUnavailableScopeResponse(request.value, toIso(getServerNow(event))),
      context,
    );
  }

  const store = createStore(event, context);
  const generatedAt = toIso(getServerNow(event));
  let cachedBoard;

  try {
    cachedBoard = await findCachedBoard(store, request.value);
  } catch (error) {
    return ok(
      makeDegradedLeaderboardResponse(request.value, generatedAt),
      context,
    );
  }

  if (cachedBoard) {
    return ok(
      toLeaderboardResponse({
        board: cachedBoard,
        request: request.value,
        userId: userIdFromOpenId(openid),
        rankSource: "cached_daily",
      }),
      context,
    );
  }

  let board;

  try {
    board = await calculateAndSaveBoard(store, request.value, generatedAt);
  } catch (error) {
    return ok(
      makeDegradedLeaderboardResponse(request.value, generatedAt),
      context,
    );
  }

  return ok(
    toLeaderboardResponse({
      board,
      request: request.value,
      userId: userIdFromOpenId(openid),
      rankSource: "computed_live",
    }),
    context,
  );
}

async function recalculateDaily(event, context) {
  if (!isAdminRequest(event, context) && !isSystemRequest(event, context)) {
    return fail("AUTH_REQUIRED", "需要系统任务或管理员重算榜单", context);
  }

  const request = parseLeaderboardRequest(event);

  if (!request.ok) {
    return fail("REQUEST_INVALID", request.message, context);
  }

  if (request.value.scope !== "world") {
    return ok(
      makeUnavailableScopeResponse(
        request.value,
        toIso(getServerNow(event)),
        "mock_unavailable",
      ),
      context,
    );
  }

  const store = createStore(event, context);
  const generatedAt = toIso(getServerNow(event));
  const board = await calculateAndSaveBoard(store, request.value, generatedAt);

  return ok(
    toLeaderboardResponse({
      board,
      request: request.value,
      rankSource: "computed_daily",
    }),
    context,
  );
}

async function recalculateDailyAll(event, context) {
  if (!isAdminRequest(event, context) && !isSystemRequest(event, context)) {
    return fail("AUTH_REQUIRED", "需要系统任务或管理员重算榜单", context);
  }

  const requests = [];

  for (const scoreType of DAILY_CACHE_SCORE_TYPES) {
    const request = parseLeaderboardRequest({
      ...event,
      scoreType,
    });

    if (!request.ok) {
      return fail("REQUEST_INVALID", request.message, context);
    }

    requests.push(request.value);
  }

  const generatedAt = toIso(getServerNow(event));

  if (requests[0].scope !== "world") {
    return ok(
      {
        scope: requests[0].scope,
        dateKey: requests[0].dateKey,
        timezone: requests[0].timezone,
        rankSource: "mock_unavailable",
        boards: requests.map((request) =>
          makeUnavailableScopeResponse(request, generatedAt),
        ),
        updatedAt: generatedAt,
      },
      context,
    );
  }

  const store = createStore(event, context);
  const boards = [];

  for (const request of requests) {
    const board = await calculateAndSaveBoard(store, request, generatedAt);

    boards.push(
      toLeaderboardResponse({
        board,
        request,
        rankSource: "computed_daily",
      }),
    );
  }

  return ok(
    {
      scope: requests[0].scope,
      dateKey: requests[0].dateKey,
      timezone: requests[0].timezone,
      rankSource: "computed_daily_all",
      boards,
      updatedAt: generatedAt,
    },
    context,
  );
}

function parseLeaderboardRequest(event) {
  const payload = getPayload(event);
  const now = getServerNow(event);
  const timezone =
    typeof payload.timezone === "string" && payload.timezone.trim()
      ? payload.timezone.trim()
      : DEFAULT_TIMEZONE;
  const scoreType =
    typeof payload.scoreType === "string" && payload.scoreType.trim()
      ? payload.scoreType.trim()
      : "rankScore";
  const scope = normalizeScope(payload.scope);
  const dateKey =
    typeof payload.dateKey === "string" && payload.dateKey.trim()
      ? payload.dateKey.trim()
      : getDateKey(now, timezone);
  const topLimit = clampTopLimit(payload.topLimit);

  if (!VALID_SCORE_TYPES.has(scoreType)) {
    return validationFailure("scoreType must be rankScore or predictionScore");
  }

  if (!VALID_SCOPES.has(scope)) {
    return validationFailure("scope must be world, friends, or team");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return validationFailure("dateKey must be YYYY-MM-DD");
  }

  return {
    ok: true,
    value: {
      scope,
      scoreType,
      dateKey,
      timezone,
      topLimit,
    },
  };
}

function normalizeScope(scope) {
  const value = typeof scope === "string" ? scope.trim() : "";

  if (value === "friend") {
    return "friends";
  }

  return value || "world";
}

function clampTopLimit(value) {
  const numberValue = Number(value);

  if (!Number.isFinite(numberValue)) {
    return DEFAULT_TOP_LIMIT;
  }

  return Math.max(1, Math.min(DEFAULT_TOP_LIMIT, Math.floor(numberValue)));
}

function validationFailure(message) {
  return {
    ok: false,
    message,
  };
}

async function calculateAndSaveBoard(store, request, generatedAt) {
  const entries =
    request.scoreType === "predictionScore"
      ? await calculatePredictionScoreEntries(store, request)
      : await calculateRankScoreEntries(store);
  const guardResult = filterLeaderboardEntries(entries, request.scoreType);
  const rankedEntries = guardResult.entries.sort(compareLeaderboardEntries).map(
    (entry, index) => ({
      ...entry,
      rank: index + 1,
    }),
  );
  const board = {
    id: makeBoardId(request),
    scope: request.scope,
    scoreType: request.scoreType,
    dateKey: request.dateKey,
    timezone: request.timezone,
    totalCount: rankedEntries.length,
    entries: rankedEntries,
    filteredCount: guardResult.filteredCount,
    reviewItems: guardResult.reviewItems,
    updatedAt: generatedAt,
    createdAt: generatedAt,
  };

  await saveBoard(store, board);
  return board;
}

async function calculateRankScoreEntries(store) {
  const players = await listPlayers(store);

  return players.map((player, index) =>
    toLeaderboardEntry({
      player,
      score: normalizeScore(player.rankScore),
      predictionCount: 0,
      fallbackIndex: index + 1,
    }),
  );
}

async function calculatePredictionScoreEntries(store, request) {
  const [players, predictions] = await Promise.all([
    listPlayers(store),
    listPredictions(store),
  ]);
  const playerById = new Map(players.map((player) => [player.id, player]));
  const aggregate = new Map();

  for (const prediction of predictions) {
    const submittedAt = prediction.submittedAt || prediction.createdAt;

    if (
      !submittedAt ||
      getDateKey(new Date(submittedAt), request.timezone) !== request.dateKey
    ) {
      continue;
    }

    const key = `${prediction.userId}:${prediction.playerId}`;
    const current =
      aggregate.get(key) ||
      createPredictionAggregate(prediction.userId, prediction.playerId);

    current.score += getPredictionScore(prediction);
    current.predictionCount += 1;
    current.bestLevel = pickBestLevel(current.bestLevel, prediction.level);
    current.lastSubmittedAt = submittedAt;
    aggregate.set(key, current);
  }

  const entries = [];

  for (const item of aggregate.values()) {
    const player = playerById.get(item.playerId) || {
      id: item.playerId,
      userId: item.userId,
      name: "",
      rank: "training_camp",
      rankScore: 0,
      updatedAt: item.lastSubmittedAt,
    };

    entries.push(
      toLeaderboardEntry({
        player,
        score: item.score,
        predictionCount: item.predictionCount,
        bestLevel: item.bestLevel,
        lastActivityAt: item.lastSubmittedAt,
        fallbackIndex: entries.length + 1,
      }),
    );
  }

  return entries;
}

function createPredictionAggregate(userId, playerId) {
  return {
    userId,
    playerId,
    score: 0,
    predictionCount: 0,
    bestLevel: "L1",
    lastSubmittedAt: "",
  };
}

function toLeaderboardEntry({
  player,
  score,
  predictionCount,
  bestLevel,
  lastActivityAt,
  fallbackIndex,
}) {
  const profile = resolvePublicProfile(player, fallbackIndex);
  const playerName = resolvePublicPlayerName(player.name, fallbackIndex);

  return {
    rank: 0,
    userId: player.userId,
    playerId: player.id,
    displayName: profile.displayName,
    playerName: playerName.value,
    score,
    rankKey: player.rank || "training_camp",
    rankLabel: RANK_LABELS[player.rank] || "训练营",
    predictionCount,
    bestLevel,
    avatarUrl: profile.avatarUrl,
    avatarFallback: AVATAR_FALLBACK,
    profileMode: profile.profileMode,
    reviewItems: [...new Set([
      ...playerName.reviewItems,
      ...profile.reviewItems,
    ])],
    updatedAt: lastActivityAt || player.updatedAt || player.createdAt || "",
  };
}

function resolvePublicProfile(player, fallbackIndex) {
  const profile = player.profile || player.leaderboardProfile || {};
  const profileAuthorized =
    player.profileAuthorized === true ||
    player.publicProfileAuthorized === true ||
    player.privacy?.profileAuthorized === true ||
    profile.authorized === true;
  const playerName = resolvePublicPlayerName(player.name, fallbackIndex);
  const authorizedNickname = resolvePublicText(
    profile.nickname || player.nickname,
    "",
  );
  const authorizedAvatarUrl = sanitizeAvatarUrl(
    profile.avatarUrl || player.avatarUrl,
  );
  const reviewItems = [];

  if (profileAuthorized && authorizedNickname.reviewRequired) {
    reviewItems.push("profile_text_forbidden");
  }

  const displayName =
    profileAuthorized && authorizedNickname.value
      ? authorizedNickname.value
      : playerName.value;

  return {
    displayName,
    avatarUrl:
      profileAuthorized && !authorizedNickname.reviewRequired
        ? authorizedAvatarUrl
        : undefined,
    profileMode:
      profileAuthorized && !authorizedNickname.reviewRequired
        ? "authorized"
        : "fallback",
    reviewItems: [...new Set(reviewItems)],
  };
}

function resolvePublicPlayerName(value, fallbackIndex) {
  return resolvePublicText(value, `夏日球员${fallbackIndex}`);
}

function resolvePublicText(value, fallback) {
  const text = sanitizeText(value);

  if (!text) {
    return {
      value: fallback,
      reviewRequired: false,
      reviewItems: [],
    };
  }

  if (FORBIDDEN_PUBLIC_TEXT_PATTERN.test(text)) {
    return {
      value: fallback,
      reviewRequired: true,
      reviewItems: ["profile_text_forbidden"],
    };
  }

  return {
    value: text,
    reviewRequired: false,
    reviewItems: [],
  };
}

function sanitizeText(value) {
  return typeof value === "string" ? value.trim().slice(0, 18) : "";
}

function sanitizeAvatarUrl(value) {
  const text = typeof value === "string" ? value.trim() : "";

  if (!/^https?:\/\//.test(text)) {
    return undefined;
  }

  return text;
}

function normalizeScore(value) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? Math.max(0, Math.floor(numberValue)) : 0;
}

function getPredictionScore(prediction) {
  if (
    typeof prediction.leaderboardScore === "number" &&
    Number.isFinite(prediction.leaderboardScore)
  ) {
    return Math.max(0, Math.floor(prediction.leaderboardScore));
  }

  const settlementResult = prediction.settlementResult;

  if (settlementResult) {
    if (!settlementResult.correct) {
      return 2;
    }

    return (
      (LEVEL_SETTLED_SCORE[prediction.level] || 0) +
      (settlementResult.perfect ? 20 : 0)
    );
  }

  return LEVEL_PARTICIPATION_SCORE[prediction.level] || 1;
}

function filterLeaderboardEntries(entries, scoreType) {
  const maxScore =
    scoreType === "predictionScore"
      ? MAX_DAILY_PREDICTION_SCORE
      : MAX_RANK_SCORE;
  const reviewItems = [];
  const filteredEntries = [];

  for (const entry of entries) {
    if (Array.isArray(entry.reviewItems)) {
      for (const reason of entry.reviewItems) {
        if (reviewItems.length >= MAX_REVIEW_ITEMS) {
          break;
        }

        reviewItems.push({
          userId: entry.userId,
          playerId: entry.playerId,
          scoreType,
          score: entry.score,
          reason,
        });
      }
    }

    if (!isLeaderboardScoreAllowed(entry.score, maxScore)) {
      if (reviewItems.length < MAX_REVIEW_ITEMS) {
        reviewItems.push({
          userId: entry.userId,
          playerId: entry.playerId,
          scoreType,
          score: entry.score,
          reason: "score_out_of_range",
        });
      }
      continue;
    }

    filteredEntries.push(entry);
  }

  return {
    entries: filteredEntries,
    filteredCount: entries.length - filteredEntries.length,
    reviewItems,
  };
}

function isLeaderboardScoreAllowed(score, maxScore) {
  return Number.isFinite(score) && score >= 0 && score <= maxScore;
}

function pickBestLevel(left, right) {
  return (LEVEL_ORDER[right] || 0) > (LEVEL_ORDER[left] || 0) ? right : left;
}

function compareLeaderboardEntries(left, right) {
  if (right.score !== left.score) {
    return right.score - left.score;
  }

  if ((right.predictionCount || 0) !== (left.predictionCount || 0)) {
    return (right.predictionCount || 0) - (left.predictionCount || 0);
  }

  if ((left.updatedAt || "") !== (right.updatedAt || "")) {
    return (left.updatedAt || "").localeCompare(right.updatedAt || "");
  }

  return `${left.userId}:${left.playerId}`.localeCompare(
    `${right.userId}:${right.playerId}`,
  );
}

async function findCachedBoard(store, request) {
  const boardId = makeBoardId(request);

  if (store.kind === STORE_MODE_MEMORY) {
    return ensureMemoryLeaderboards().find((board) => board.id === boardId) || null;
  }

  if (typeof store._getOne === "function") {
    return store._getOne("leaderboards", {
      id: boardId,
    });
  }

  return null;
}

async function saveBoard(store, board) {
  if (store.kind === STORE_MODE_MEMORY) {
    const leaderboards = ensureMemoryLeaderboards();
    const existingIndex = leaderboards.findIndex((item) => item.id === board.id);

    if (existingIndex >= 0) {
      leaderboards[existingIndex] = clone(board);
      return board;
    }

    leaderboards.push(clone(board));
    return board;
  }

  if (typeof store._upsertById === "function") {
    return store._upsertById("leaderboards", board);
  }

  return board;
}

async function listPlayers(store) {
  if (store.kind === STORE_MODE_MEMORY) {
    return ensureMemoryArray("players");
  }

  if (typeof store._list === "function") {
    return store._list("players", {}, COLLECTION_LIMIT);
  }

  return [];
}

async function listPredictions(store) {
  if (store.kind === STORE_MODE_MEMORY) {
    return ensureMemoryArray("predictions");
  }

  if (typeof store._list === "function") {
    return store._list("predictions", {}, COLLECTION_LIMIT);
  }

  return [];
}

function ensureMemoryArray(collectionName) {
  if (!Array.isArray(memoryState[collectionName])) {
    memoryState[collectionName] = [];
  }

  return memoryState[collectionName].map(clone);
}

function ensureMemoryLeaderboards() {
  if (!Array.isArray(memoryState.leaderboards)) {
    memoryState.leaderboards = [];
  }

  return memoryState.leaderboards;
}

function makeBoardId(request) {
  return `leaderboard_${request.scope}_${request.scoreType}_${request.dateKey}`;
}

function toLeaderboardResponse({ board, request, userId, rankSource }) {
  const entries = Array.isArray(board.entries) ? board.entries : [];
  const myEntry = userId
    ? entries.find((entry) => entry.userId === userId)
    : undefined;

  return {
    boardId: board.id || makeBoardId(request),
    scope: board.scope || request.scope,
    scoreType: board.scoreType || request.scoreType,
    dateKey: board.dateKey || request.dateKey,
    timezone: board.timezone || request.timezone,
    entries: entries.slice(0, request.topLimit).map(toPublicLeaderboardEntry),
    myEntry: myEntry ? toPublicLeaderboardEntry(myEntry) : undefined,
    totalCount: board.totalCount ?? entries.length,
    filteredCount: board.filteredCount || 0,
    reviewItems: Array.isArray(board.reviewItems) ? board.reviewItems : [],
    rankSource,
    emptyText: getEmptyText(request.scope),
    updatedAt: board.updatedAt,
    nextCursor: undefined,
  };
}

function makeUnavailableScopeResponse(
  request,
  updatedAt,
  rankSource = "mock_unavailable",
) {
  return {
    boardId: makeBoardId(request),
    scope: request.scope,
    scoreType: request.scoreType,
    dateKey: request.dateKey,
    timezone: request.timezone,
    entries: [],
    myEntry: undefined,
    totalCount: 0,
    filteredCount: 0,
    reviewItems: [],
    rankSource,
    emptyText: getEmptyText(request.scope),
    updatedAt,
    nextCursor: undefined,
  };
}

function makeDegradedLeaderboardResponse(request, updatedAt) {
  return {
    boardId: makeBoardId(request),
    scope: request.scope,
    scoreType: request.scoreType,
    dateKey: request.dateKey,
    timezone: request.timezone,
    entries: [],
    myEntry: undefined,
    totalCount: 0,
    filteredCount: 0,
    reviewItems: [],
    rankSource: "degraded_unavailable",
    degraded: true,
    degradedReason: "leaderboard_unavailable",
    emptyText: LEADERBOARD_DEGRADED_EMPTY_TEXT,
    updatedAt,
    nextCursor: undefined,
  };
}

function toPublicLeaderboardEntry(entry) {
  const nextEntry = clone(entry);
  delete nextEntry.reviewItems;
  return nextEntry;
}

function getEmptyText(scope) {
  if (scope === "friends") {
    return "好友榜即将开启，先看全服每日榜";
  }

  if (scope === "team") {
    return "战队榜暂未开放，先看全服每日榜";
  }

  return "今日榜单还在热身，完成预测或升级后再来看";
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

module.exports = {
  main,
  _internals: {
    calculatePredictionScoreEntries,
    calculateRankScoreEntries,
    filterLeaderboardEntries,
    getPredictionScore,
    makeBoardId,
    makeDegradedLeaderboardResponse,
    parseLeaderboardRequest,
    resolvePublicProfile,
    resolvePublicText,
  },
};
