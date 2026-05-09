import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adminFunction = require("./admin/index.js");
const predictionFunction = require("./prediction/index.js");
const settlementFunction = require("./settlement/index.js");
const playerFunction = require("./player/index.js");
const {
  createStore,
  resetMemoryStore,
  memoryState,
} = require("./_shared/store.js");

const mockContext = {
  requestId: "req_m05_store_boundary",
};
const matchId = "match_m05_store_boundary";
const openid = "openid_m05_store";
const userId = "user_openid_m05_store";
const playerId = "player_m05_store";
const beforeLock = "2026-05-10T01:00:00.000Z";
const afterLock = "2026-05-10T05:00:00.000Z";

resetMemoryStore();

const store = createStore({ __store: "memory" }, mockContext);
assert.equal(store.kind, "memory");

await store.upsertMatch({
  id: matchId,
  stage: "group",
  roundName: "M05 smoke",
  homeTeam: {
    id: "home_m05",
    name: "夏日红队",
    shortName: "RED",
  },
  awayTeam: {
    id: "away_m05",
    name: "海风蓝队",
    shortName: "BLU",
  },
  kickoffAt: "2026-05-10T02:30:00.000Z",
  lockAt: "2026-05-10T02:15:00.000Z",
  status: "scheduled",
  source: {
    provider: "mock",
    sourceMatchId: matchId,
  },
  createdAt: beforeLock,
  updatedAt: beforeLock,
});

await store.upsertPlayer({
  id: playerId,
  userId,
  name: "M05 持久化测试员",
  templateId: "balanced_rookie",
  appearance: {
    templateId: "balanced_rookie",
  },
  attributes: {
    attack: 9,
    defense: 18,
    technique: 17,
    stamina: 17,
    mentality: 18,
  },
  rank: "training_camp",
  rankScore: 295,
  totalTrainingPointsSpent: 0,
  createdAt: beforeLock,
  updatedAt: beforeLock,
});

await store.upsertInventory({
  id: `inventory_${userId}`,
  userId,
  balances: {
    training_point: 0,
    coin: 0,
    rank_score: 0,
    equipment_token: 0,
  },
  items: [],
  createdAt: beforeLock,
  updatedAt: beforeLock,
});

const submit = await predictionFunction.main(
  {
    __store: "memory",
    __mockOpenid: openid,
    __mockNow: beforeLock,
    action: "submit",
    matchId,
    playerId,
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
  },
  mockContext,
);

assert.equal(submit.ok, true);
assert.equal(submit.data.prediction.matchId, matchId);
assert.equal(memoryState.predictions.length, 1);

const setResult = await adminFunction.main(
  {
    __store: "memory",
    __mockAdmin: true,
    __mockOpenid: "openid_m05_admin",
    __mockNow: afterLock,
    action: "setMatchResult",
    matchId,
    finalScore: {
      home: 2,
      away: 1,
    },
    outcome: "home_win",
    firstGoalSide: "home",
    specialEvents: ["red_card"],
    reviewEvidence: ["M05 store-boundary test"],
    resultSource: "manual_admin",
  },
  mockContext,
);

assert.equal(setResult.ok, true);

const settled = await settlementFunction.main(
  {
    __store: "memory",
    __mockAdmin: true,
    __mockOpenid: "openid_m05_admin",
    __mockNow: afterLock,
    action: "settleMatch",
    matchId,
  },
  mockContext,
);

assert.equal(settled.ok, true);
assert.equal(settled.data.settledCount, 1);
assert.equal(settled.data.rewardCount, 1);

const mine = await settlementFunction.main(
  {
    __store: "memory",
    __mockOpenid: openid,
    __mockNow: afterLock,
    action: "listMine",
  },
  mockContext,
);

assert.equal(mine.ok, true);
assert.equal(mine.data.settlements.length, 1);
assert.equal(mine.data.rewards.length, 1);
assert.equal(mine.data.rewards[0].status, "pending");

memoryState.settlements.push({
  id: "settlement_other_match",
  matchId: "match_m05_other",
  predictionId: "prediction_other_match",
  userId,
  playerId,
  status: "settled",
  result: {
    level: "L1",
    correct: true,
    perfect: false,
  },
  rewardItems: [
    {
      resourceType: "training_point",
      amount: 1,
    },
  ],
  idempotencyKey: "settlement:match_m05_other:prediction_other_match",
  settledAt: afterLock,
  createdAt: afterLock,
  updatedAt: afterLock,
});
memoryState.rewards.push({
  id: "reward_other_match",
  userId,
  sourceType: "prediction_settlement",
  sourceId: "settlement_other_match",
  items: [
    {
      resourceType: "training_point",
      amount: 1,
    },
  ],
  status: "pending",
  createdAt: afterLock,
  updatedAt: afterLock,
});

const filteredMine = await settlementFunction.main(
  {
    __store: "memory",
    __mockOpenid: openid,
    __mockNow: afterLock,
    action: "listMine",
    matchId,
  },
  mockContext,
);

assert.equal(filteredMine.ok, true);
assert.equal(filteredMine.data.settlements.length, 1);
assert.equal(filteredMine.data.rewards.length, 1);
assert.equal(filteredMine.data.rewards[0].sourceId, settled.data.settlements[0].id);

const claim = await settlementFunction.main(
  {
    __store: "memory",
    __mockOpenid: openid,
    __mockNow: afterLock,
    action: "claim",
    rewardId: settled.data.rewards[0].id,
  },
  mockContext,
);

assert.equal(claim.ok, true);
assert.equal(claim.data.inventory.balances.training_point, 10);

const upgraded = await playerFunction.main(
  {
    __store: "memory",
    __mockOpenid: openid,
    __mockNow: afterLock,
    action: "upgrade",
    playerId,
    attribute: "attack",
  },
  mockContext,
);

assert.equal(upgraded.ok, true);
assert.equal(upgraded.data.inventory.balances.training_point, 5);
assert.equal(upgraded.data.player.attributes.attack, 10);
assert.equal(upgraded.data.player.rank, "reserve");

console.log("M05 store boundary passed");
