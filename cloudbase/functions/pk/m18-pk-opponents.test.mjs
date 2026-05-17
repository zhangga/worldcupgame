import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pkFunction = require("./index.js");
const { createStore, resetMemoryStore } = require("../_shared/store.js");

const mockContext = {
  requestId: "req_m18_pk_opponents",
};
const now = "2026-05-17T08:00:00.000Z";
const sourceGroupKey = "mock_group_alpha";

function makePlayer({ id, userId, name, rankScore }) {
  return {
    id,
    userId,
    name,
    templateId: "balanced_rookie",
    appearance: {
      templateId: "balanced_rookie",
    },
    attributes: {
      attack: 16 + rankScore / 100,
      defense: 14,
      technique: 15,
      stamina: 14,
      mentality: 13,
    },
    rank: rankScore >= 900 ? "starter" : "reserve",
    rankScore,
    totalTrainingPointsSpent: 0,
    createdAt: now,
    updatedAt: now,
  };
}

resetMemoryStore();

const store = createStore({ __store: "memory" }, mockContext);
await store.upsertPlayer(makePlayer({
  id: "player_m18_self",
  userId: "user_openid_m18_self",
  name: "我的前锋",
  rankScore: 800,
}));
await store.upsertPlayer(makePlayer({
  id: "player_m18_group_top",
  userId: "user_m18_group_top",
  name: "群内强敌",
  rankScore: 1200,
}));
await store.upsertPlayer(makePlayer({
  id: "player_m18_world_top",
  userId: "user_m18_world_top",
  name: "全服高手",
  rankScore: 1400,
}));
await store.createPrediction({
  id: "prediction_m18_group_top",
  userId: "user_m18_group_top",
  playerId: "player_m18_group_top",
  matchId: "match_mock_001",
  level: "SUPER",
  pick: {
    level: "SUPER",
    outcome: "home_win",
    homeScore: 2,
    awayScore: 1,
    specialEvent: "late_goal",
  },
  status: "submitted",
  sourceGroupKey,
  submittedAt: now,
  createdAt: now,
  updatedAt: now,
});

const unauthenticated = await pkFunction.main(
  {
    __store: "memory",
    __mockNow: now,
    action: "listOpponentCandidates",
    playerId: "player_m18_self",
  },
  mockContext,
);

assert.equal(unauthenticated.ok, false);
assert.equal(unauthenticated.errorCode, "AUTH_REQUIRED");

const candidates = await pkFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_self",
    __mockNow: now,
    action: "listOpponentCandidates",
    playerId: "player_m18_self",
    sourceGroupKey,
    limit: 5,
  },
  mockContext,
);

assert.equal(candidates.ok, true);
assert.equal(candidates.data.playerId, "player_m18_self");
assert.equal(candidates.data.candidates.length, 2);
assert.equal(candidates.data.candidates.some((entry) => entry.playerId === "player_m18_self"), false);
assert.equal(candidates.data.candidates[0].playerId, "player_m18_group_top");
assert.equal(candidates.data.candidates[0].source, "group");
assert.equal(candidates.data.candidates[1].playerId, "player_m18_world_top");
assert.equal(candidates.data.candidates[1].source, "leaderboard");
assert.equal(candidates.data.candidates[0].rankLabel.length > 0, true);
assert.equal(candidates.data.fallbackText.includes("好友链"), true);

console.log("M18 PK opponent candidates passed");
