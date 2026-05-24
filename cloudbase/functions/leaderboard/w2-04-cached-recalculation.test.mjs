import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const leaderboardFunction = require("./index.js");
const {
  createStore,
  memoryState,
  resetMemoryStore,
} = require("../_shared/store.js");

const context = {
  requestId: "req_w204_leaderboard_cache",
};
const now = "2026-05-18T09:00:00.000Z";
const dateKey = "2026-05-18";

function makePlayer(index, overrides = {}) {
  return {
    id: overrides.playerId || `player_w204_${index}`,
    userId: overrides.userId || `user_w204_${index}`,
    name: overrides.name || `夏日榜单${index}`,
    templateId: "balanced_rookie",
    appearance: {
      templateId: "balanced_rookie",
    },
    attributes: {
      attack: 12,
      defense: 12,
      technique: 12,
      stamina: 12,
      mentality: 12,
    },
    rank: overrides.rank || "reserve",
    rankScore: overrides.rankScore ?? 100,
    totalTrainingPointsSpent: 0,
    createdAt: now,
    updatedAt: now,
  };
}

function makePrediction(index, overrides = {}) {
  return {
    id: overrides.id || `prediction_w204_${index}`,
    userId: overrides.userId || `user_w204_${index}`,
    playerId: overrides.playerId || `player_w204_${index}`,
    matchId: "match_w204_cache",
    level: overrides.level || "L1",
    pick: {
      level: overrides.level || "L1",
      outcome: "home_win",
    },
    status: "settled",
    settlementResult: overrides.settlementResult,
    submittedAt: overrides.submittedAt || now,
    createdAt: overrides.submittedAt || now,
    updatedAt: overrides.submittedAt || now,
  };
}

resetMemoryStore();

const store = createStore({ __store: "memory" }, context);
await store.upsertPlayer(
  makePlayer(1, {
    name: "段位榜首",
    rankScore: 1800,
  }),
);
await store.upsertPlayer(
  makePlayer(2, {
    name: "预测榜首",
    rankScore: 200,
  }),
);
await store.createPrediction(
  makePrediction(2, {
    level: "SUPER",
    settlementResult: {
      correct: true,
      perfect: true,
    },
  }),
);

const scheduledRecalculate = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockSystem: true,
    __mockNow: now,
    action: "recalculateDailyAll",
    scope: "world",
    dateKey,
  },
  context,
);

assert.equal(scheduledRecalculate.ok, true);
assert.equal(scheduledRecalculate.data.rankSource, "computed_daily_all");
assert.deepEqual(
  scheduledRecalculate.data.boards.map((board) => board.scoreType).sort(),
  ["predictionScore", "rankScore"],
);
assert.equal(scheduledRecalculate.data.boards[0].dateKey, dateKey);
assert.equal(scheduledRecalculate.data.boards[1].dateKey, dateKey);
assert.equal(memoryState.leaderboards.length, 2);

await store.upsertPlayer(
  makePlayer(3, {
    name: "缓存后新增高分",
    rankScore: 9999,
  }),
);
await store.createPrediction(
  makePrediction(3, {
    level: "SUPER",
    leaderboardScore: 999,
  }),
);

const rankScoreBoard = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_w204_1",
    __mockNow: now,
    action: "getDaily",
    scoreType: "rankScore",
    dateKey,
  },
  context,
);

assert.equal(rankScoreBoard.ok, true);
assert.equal(rankScoreBoard.data.rankSource, "cached_daily");
assert.equal(rankScoreBoard.data.entries[0].displayName, "段位榜首");
assert.equal(
  rankScoreBoard.data.entries.some((entry) => entry.displayName === "缓存后新增高分"),
  false,
);

const predictionScoreBoard = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_w204_2",
    __mockNow: now,
    action: "getDaily",
    scoreType: "predictionScore",
    dateKey,
  },
  context,
);

assert.equal(predictionScoreBoard.ok, true);
assert.equal(predictionScoreBoard.data.rankSource, "cached_daily");
assert.equal(predictionScoreBoard.data.entries[0].displayName, "预测榜首");
assert.equal(
  predictionScoreBoard.data.entries.some(
    (entry) => entry.displayName === "缓存后新增高分",
  ),
  false,
);

const unauthorized = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_w204_ordinary",
    __mockNow: now,
    action: "recalculateDailyAll",
    scope: "world",
    dateKey,
  },
  context,
);

assert.equal(unauthorized.ok, false);
assert.equal(unauthorized.errorCode, "AUTH_REQUIRED");

console.log("W2-04 leaderboard cached recalculation passed");
