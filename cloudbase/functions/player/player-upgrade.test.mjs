import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const playerFunction = require("./index.js");
const {
  resetMockStore,
  state,
} = require("../match/mock-store.js");

const mockContext = {
  requestId: "req_t10_player_growth",
};
const mockNow = "2026-05-08T08:00:00.000Z";
const openid = "openid_t10_upgrade";
const userId = "user_openid_t10_upgrade";
const playerId = "player_t10_upgrade";

function seedPlayerGrowthState({
  trainingPoint = 5,
  rankScore = 295,
  rank = "training_camp",
} = {}) {
  resetMockStore();

  state.players = [
    {
      id: playerId,
      userId,
      name: "成长测试员",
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
      rank,
      rankScore,
      totalTrainingPointsSpent: 0,
      createdAt: mockNow,
      updatedAt: mockNow,
    },
  ];

  state.inventories = [
    {
      id: `inventory_${userId}`,
      userId,
      balances: {
        training_point: trainingPoint,
        coin: 0,
        rank_score: 0,
        equipment_token: 0,
      },
      items: [],
      createdAt: mockNow,
      updatedAt: mockNow,
    },
  ];

  return {
    player: state.players[0],
    inventory: state.inventories[0],
  };
}

seedPlayerGrowthState();
const invalidAttribute = await playerFunction.main(
  {
    __mockOpenid: openid,
    __mockNow: mockNow,
    action: "upgrade",
    playerId,
    attribute: "speed",
  },
  mockContext,
);

assert.equal(invalidAttribute.ok, false);
assert.equal(invalidAttribute.errorCode, "ATTRIBUTE_INVALID");

const insufficientSeed = seedPlayerGrowthState({
  trainingPoint: 4,
});
const insufficient = await playerFunction.main(
  {
    __mockOpenid: openid,
    __mockNow: mockNow,
    action: "upgrade",
    playerId,
    attribute: "attack",
  },
  mockContext,
);

assert.equal(insufficient.ok, false);
assert.equal(insufficient.errorCode, "INSUFFICIENT_RESOURCE");
assert.equal(insufficientSeed.inventory.balances.training_point, 4);
assert.equal(insufficientSeed.player.attributes.attack, 9);

seedPlayerGrowthState();
const upgraded = await playerFunction.main(
  {
    __mockOpenid: openid,
    __mockNow: mockNow,
    action: "upgrade",
    playerId,
    attribute: "attack",
  },
  mockContext,
);

assert.equal(upgraded.ok, true);
assert.equal(upgraded.data.spentTrainingPoints, 5);
assert.equal(upgraded.data.oldAttributes.attack, 9);
assert.equal(upgraded.data.newAttributes.attack, 10);
assert.equal(upgraded.data.inventory.balances.training_point, 0);
assert.equal(upgraded.data.oldRank, "training_camp");
assert.equal(upgraded.data.newRank, "reserve");
assert.equal(upgraded.data.oldRankScore, 295);
assert.equal(upgraded.data.newRankScore, 300);
assert.equal(upgraded.data.player.rank, "reserve");
assert.equal(upgraded.data.player.totalTrainingPointsSpent, 5);

console.log("T10 player growth passed");
