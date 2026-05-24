import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const playerFunction = require("./index.js");
const {
  resetMockStore,
  state,
} = require("../match/mock-store.js");

const mockNow = "2026-05-17T09:00:00.000Z";
const mockContext = {
  requestId: "req_w301_player_upgrade_guard",
};
const openid = "openid_w301_player_guard";
const userId = `user_${openid}`;
const playerId = "player_w301_guard";

function seedGuardState({
  attributes = {
    attack: 9,
    defense: 18,
    technique: 17,
    stamina: 17,
    mentality: 18,
  },
  rankScore = 295,
  trainingPoint = 100,
} = {}) {
  resetMockStore();
  state.securityReviewLogs = [];
  state.players = [
    {
      id: playerId,
      userId,
      name: "风控测试员",
      templateId: "balanced_rookie",
      appearance: {
        templateId: "balanced_rookie",
      },
      attributes,
      rank: "training_camp",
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
      itemIds: [],
      createdAt: mockNow,
      updatedAt: mockNow,
    },
  ];
}

async function upgradeAttack() {
  return playerFunction.main(
    {
      __mockOpenid: openid,
      __mockNow: mockNow,
      action: "upgrade",
      playerId,
      attribute: "attack",
    },
    mockContext,
  );
}

seedGuardState({
  attributes: {
    attack: -3,
    defense: 18,
    technique: 17,
    stamina: 17,
    mentality: 18,
  },
});
const invalidAttributeState = await upgradeAttack();

assert.equal(invalidAttributeState.ok, false);
assert.equal(invalidAttributeState.errorCode, "PLAYER_STATE_INVALID");
assert.match(invalidAttributeState.message, /球员属性异常/);
assert.equal(state.players[0].attributes.attack, -3);
assert.equal(state.inventories[0].balances.training_point, 100);
assert.equal(state.securityReviewLogs.length, 1);
assert.equal(state.securityReviewLogs[0].operation, "player_upgrade_guard");
assert.equal(state.securityReviewLogs[0].reason, "attribute_state_invalid");
assert.equal(state.securityReviewLogs[0].requestId, mockContext.requestId);
assert.equal(state.securityReviewLogs[0].userId, userId);
assert.equal(state.securityReviewLogs[0].playerId, playerId);

seedGuardState({
  trainingPoint: -1,
});
const invalidInventoryState = await upgradeAttack();

assert.equal(invalidInventoryState.ok, false);
assert.equal(invalidInventoryState.errorCode, "PLAYER_STATE_INVALID");
assert.match(invalidInventoryState.message, /训练点数据异常/);
assert.equal(state.players[0].attributes.attack, 9);
assert.equal(state.securityReviewLogs.length, 1);
assert.equal(state.securityReviewLogs[0].reason, "inventory_state_invalid");

seedGuardState({
  rankScore: 20001,
});
const invalidRankScoreState = await upgradeAttack();

assert.equal(invalidRankScoreState.ok, false);
assert.equal(invalidRankScoreState.errorCode, "PLAYER_STATE_INVALID");
assert.match(invalidRankScoreState.message, /段位分异常/);
assert.equal(state.players[0].rankScore, 20001);
assert.equal(state.securityReviewLogs.length, 1);
assert.equal(state.securityReviewLogs[0].reason, "rank_score_out_of_range");

seedGuardState({
  rankScore: 19999,
});
const rankScoreWouldOverflow = await upgradeAttack();

assert.equal(rankScoreWouldOverflow.ok, false);
assert.equal(rankScoreWouldOverflow.errorCode, "PLAYER_STATE_INVALID");
assert.match(rankScoreWouldOverflow.message, /段位分异常/);
assert.equal(state.players[0].rankScore, 19999);
assert.equal(state.players[0].attributes.attack, 9);
assert.equal(state.securityReviewLogs.length, 1);
assert.equal(state.securityReviewLogs[0].reason, "rank_score_out_of_range");

console.log("W3-01 player upgrade guards passed");
