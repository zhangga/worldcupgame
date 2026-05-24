import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const leaderboardFunction = require("./index.js");
const {
  createStore,
  resetMemoryStore,
} = require("../_shared/store.js");

const context = {
  requestId: "req_w3_leaderboard_guard",
};
const now = "2026-05-17T10:00:00.000Z";

function makePlayer(index, overrides = {}) {
  return {
    id: overrides.playerId || `player_w3_guard_${index}`,
    userId: overrides.userId || `user_w3_guard_${index}`,
    name: overrides.name || `守门员${index}`,
    templateId: "balanced_rookie",
    appearance: {
      templateId: "balanced_rookie",
    },
    attributes: {
      attack: 10,
      defense: 10,
      technique: 10,
      stamina: 10,
      mentality: 10,
    },
    rank: overrides.rank || "reserve",
    rankScore: overrides.rankScore ?? 100,
    totalTrainingPointsSpent: overrides.totalTrainingPointsSpent ?? 0,
    createdAt: now,
    updatedAt: now,
  };
}

function makePrediction(index, overrides = {}) {
  return {
    id: overrides.id || `prediction_w3_guard_${index}`,
    userId: overrides.userId || `user_w3_guard_${index}`,
    playerId: overrides.playerId || `player_w3_guard_${index}`,
    matchId: "match_w3_guard",
    level: overrides.level || "L1",
    pick: {
      level: overrides.level || "L1",
      outcome: "home_win",
    },
    status: "settled",
    leaderboardScore: overrides.leaderboardScore,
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
    name: "正常核心",
    rankScore: 1800,
  }),
);
await store.upsertPlayer(
  makePlayer(2, {
    name: "异常榜首",
    rankScore: 999999,
  }),
);

const rankBoard = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockSystem: true,
    __mockNow: now,
    action: "recalculateDaily",
    scoreType: "rankScore",
  },
  context,
);

assert.equal(rankBoard.ok, true);
assert.equal(rankBoard.data.entries.length, 1);
assert.equal(rankBoard.data.entries[0].displayName, "正常核心");
assert.equal(rankBoard.data.filteredCount, 1);
assert.deepEqual(rankBoard.data.reviewItems, [
  {
    userId: "user_w3_guard_2",
    playerId: "player_w3_guard_2",
    scoreType: "rankScore",
    score: 999999,
    reason: "score_out_of_range",
  },
]);

resetMemoryStore();

const predictionStore = createStore({ __store: "memory" }, context);
await predictionStore.upsertPlayer(
  makePlayer(3, {
    userId: "user_w3_guard_normal",
    playerId: "player_w3_guard_normal",
    name: "正常预测官",
    rankScore: 100,
  }),
);
await predictionStore.upsertPlayer(
  makePlayer(4, {
    userId: "user_w3_guard_prediction_abnormal",
    playerId: "player_w3_guard_prediction_abnormal",
    name: "异常预测官",
    rankScore: 100,
  }),
);
await predictionStore.createPrediction(
  makePrediction(3, {
    userId: "user_w3_guard_normal",
    playerId: "player_w3_guard_normal",
    level: "SUPER",
    settlementResult: {
      correct: true,
      perfect: true,
    },
  }),
);
await predictionStore.createPrediction(
  makePrediction(4, {
    userId: "user_w3_guard_prediction_abnormal",
    playerId: "player_w3_guard_prediction_abnormal",
    leaderboardScore: 50000,
  }),
);

const predictionBoard = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockSystem: true,
    __mockNow: now,
    action: "recalculateDaily",
    scoreType: "predictionScore",
  },
  context,
);

assert.equal(predictionBoard.ok, true);
assert.equal(predictionBoard.data.entries.length, 1);
assert.equal(predictionBoard.data.entries[0].displayName, "正常预测官");
assert.equal(predictionBoard.data.entries[0].score, 80);
assert.equal(predictionBoard.data.filteredCount, 1);
assert.deepEqual(predictionBoard.data.reviewItems, [
  {
    userId: "user_w3_guard_prediction_abnormal",
    playerId: "player_w3_guard_prediction_abnormal",
    scoreType: "predictionScore",
    score: 50000,
    reason: "score_out_of_range",
  },
]);

resetMemoryStore();

const contentStore = createStore({ __store: "memory" }, context);
await contentStore.upsertPlayer(
  makePlayer(5, {
    userId: "user_w3_guard_forbidden_profile",
    playerId: "player_w3_guard_forbidden_profile",
    name: "FIFA投注王",
    rankScore: 1900,
    profileAuthorized: true,
    profile: {
      nickname: "World Cup官方预测官",
      avatarUrl: "https://example.com/private-avatar.png",
    },
  }),
);
await contentStore.upsertPlayer(
  makePlayer(6, {
    userId: "user_w3_guard_safe_profile",
    playerId: "player_w3_guard_safe_profile",
    name: "夏日队长",
    rankScore: 1800,
  }),
);

const contentSafeBoard = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockSystem: true,
    __mockNow: now,
    action: "recalculateDaily",
    scoreType: "rankScore",
  },
  context,
);

assert.equal(contentSafeBoard.ok, true);
assert.equal(contentSafeBoard.data.entries.length, 2);
assert.equal(contentSafeBoard.data.entries[0].displayName, "夏日球员1");
assert.equal(contentSafeBoard.data.entries[0].playerName, "夏日球员1");
assert.equal(contentSafeBoard.data.entries[0].avatarUrl, undefined);
assert.equal(
  /FIFA|World Cup|官方|投注|下注|博彩|彩票/i.test(
    JSON.stringify(contentSafeBoard.data.entries),
  ),
  false,
);
assert.equal(contentSafeBoard.data.filteredCount, 0);
assert.deepEqual(contentSafeBoard.data.reviewItems, [
  {
    userId: "user_w3_guard_forbidden_profile",
    playerId: "player_w3_guard_forbidden_profile",
    scoreType: "rankScore",
    score: 1900,
    reason: "profile_text_forbidden",
  },
]);

console.log("W3 leaderboard guards passed");
