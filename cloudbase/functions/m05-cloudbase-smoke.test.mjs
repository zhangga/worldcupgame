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
  STORE_MODE_CLOUDBASE,
  STORE_MODE_MEMORY,
} = require("./_shared/store.js");

const storeMode =
  process.env.M05_STORE_MODE ||
  process.env.CLOUDBASE_STORE ||
  STORE_MODE_MEMORY;
const context = {
  requestId: `req_m05_${storeMode}_smoke`,
};
const matchId = "match_m05_cloudbase_smoke";
const openid = "openid_m05_cloudbase_smoke";
const userId = `user_${openid}`;
const playerId = "player_m05_cloudbase_smoke";
const beforeLock = "2026-05-12T01:00:00.000Z";
const afterLock = "2026-05-12T05:00:00.000Z";

if (![STORE_MODE_MEMORY, STORE_MODE_CLOUDBASE].includes(storeMode)) {
  throw new Error(`Unsupported M05_STORE_MODE: ${storeMode}`);
}

if (storeMode === STORE_MODE_MEMORY) {
  resetMemoryStore();
}

const store = createStore(
  {
    __store: storeMode,
  },
  context,
);

await store.deleteSmokeData({
  matchId,
  userId,
  playerId,
});

await store.upsertMatch({
  id: matchId,
  stage: "group",
  roundName: "M05 CloudBase smoke",
  homeTeam: {
    id: "m05_home",
    name: "夏日红队",
    shortName: "RED",
  },
  awayTeam: {
    id: "m05_away",
    name: "海风蓝队",
    shortName: "BLU",
  },
  kickoffAt: "2026-05-12T02:30:00.000Z",
  lockAt: "2026-05-12T02:15:00.000Z",
  status: "scheduled",
  source: {
    provider: storeMode,
    sourceMatchId: matchId,
  },
  createdAt: beforeLock,
  updatedAt: beforeLock,
});

await store.upsertPlayer({
  id: playerId,
  userId,
  name: "M05 Smoke",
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

const eventBase = {
  __store: storeMode,
  __mockOpenid: openid,
};

const submit = await predictionFunction.main(
  {
    ...eventBase,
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
  context,
);

assert.equal(submit.ok, true);

const duplicate = await predictionFunction.main(
  {
    ...eventBase,
    __mockNow: beforeLock,
    action: "submit",
    matchId,
    playerId,
    level: "L1",
    pick: {
      level: "L1",
      outcome: "away_win",
    },
  },
  context,
);

assert.equal(duplicate.ok, false);
assert.equal(duplicate.errorCode, "PREDICTION_DUPLICATE");

const result = await adminFunction.main(
  {
    ...eventBase,
    __mockAdmin: true,
    __mockOpenid: "openid_m05_smoke_admin",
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
    reviewEvidence: ["M05 CloudBase smoke result"],
    resultSource: "manual_admin",
  },
  context,
);

assert.equal(result.ok, true);

const settlement = await settlementFunction.main(
  {
    ...eventBase,
    __mockAdmin: true,
    __mockOpenid: "openid_m05_smoke_admin",
    __mockNow: afterLock,
    action: "settleMatch",
    matchId,
  },
  context,
);

assert.equal(settlement.ok, true);
assert.equal(settlement.data.settledCount, 1);
assert.equal(settlement.data.rewardCount, 1);

const mine = await settlementFunction.main(
  {
    ...eventBase,
    __mockNow: afterLock,
    action: "listMine",
  },
  context,
);

assert.equal(mine.ok, true);
assert.equal(mine.data.settlements.length, 1);
assert.equal(mine.data.rewards.length, 1);

const repeatedSettlement = await settlementFunction.main(
  {
    ...eventBase,
    __mockAdmin: true,
    __mockOpenid: "openid_m05_smoke_admin",
    __mockNow: afterLock,
    action: "settleMatch",
    matchId,
  },
  context,
);

assert.equal(repeatedSettlement.ok, true);
assert.equal(repeatedSettlement.data.settledCount, 0);
assert.equal(repeatedSettlement.data.skippedCount, 1);

const claim = await settlementFunction.main(
  {
    ...eventBase,
    __mockNow: afterLock,
    action: "claim",
    rewardId: settlement.data.rewards[0].id,
  },
  context,
);

assert.equal(claim.ok, true);
assert.equal(claim.data.inventory.balances.training_point, 10);

const upgrade = await playerFunction.main(
  {
    ...eventBase,
    __mockNow: afterLock,
    action: "upgrade",
    playerId,
    attribute: "attack",
  },
  context,
);

assert.equal(upgrade.ok, true);
assert.equal(upgrade.data.inventory.balances.training_point, 5);
assert.equal(upgrade.data.player.rank, "reserve");

console.log(`M05 ${storeMode} smoke passed`);
