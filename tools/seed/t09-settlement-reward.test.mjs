import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adminFunction = require("../../cloudbase/functions/admin/index.js");
const predictionFunction = require("../../cloudbase/functions/prediction/index.js");
const settlementFunction = require("../../cloudbase/functions/settlement/index.js");
const {
  evaluatePredictionSettlement,
} = require("../../packages/shared/src/rules/prediction-settlement.ts");
const { resetMockStore } = require("../../cloudbase/functions/match/mock-store.js");

const mockContext = {
  requestId: "req_t09_settlement_reward",
};

const beforeLock = "2026-04-28T02:00:00.000Z";
const afterLock = "2026-04-28T05:30:00.000Z";
const matchId = "match_mock_001";
const finalResult = {
  outcome: "home_win",
  homeScore: 2,
  awayScore: 1,
  specialEvents: ["red_card", "late_goal"],
};

assert.deepEqual(
  evaluatePredictionSettlement(
    {
      level: "L1",
      outcome: "home_win",
    },
    finalResult,
  ),
  {
    level: "L1",
    correct: true,
    perfect: false,
  },
);

assert.equal(
  evaluatePredictionSettlement(
    {
      level: "L2",
      outcome: "away_win",
      homeScore: 1,
      awayScore: 2,
    },
    finalResult,
  ).correct,
  false,
);

assert.equal(
  evaluatePredictionSettlement(
    {
      level: "L3",
      outcome: "home_win",
      homeScore: 2,
      awayScore: 1,
      specialEvent: "red_card",
    },
    finalResult,
  ).correct,
  true,
);

assert.equal(
  evaluatePredictionSettlement(
    {
      level: "SUPER",
      outcome: "home_win",
      homeScore: 2,
      awayScore: 1,
      specialEvent: "late_goal",
      confidenceTag: "last_10_minutes",
    },
    finalResult,
  ).correct,
  true,
);

resetMockStore();

async function submitPrediction(openid, playerId, level, pick) {
  const response = await predictionFunction.main(
    {
      __mockOpenid: openid,
      __mockNow: beforeLock,
      action: "submit",
      matchId,
      playerId,
      level,
      pick,
    },
    mockContext,
  );

  assert.equal(response.ok, true);
  return response.data.prediction;
}

const l1Hit = await submitPrediction(
  "openid_t09_hit",
  "player_t09_hit",
  "L1",
  {
    level: "L1",
    outcome: "home_win",
  },
);

const l2Miss = await submitPrediction(
  "openid_t09_miss",
  "player_t09_miss",
  "L2",
  {
    level: "L2",
    outcome: "away_win",
    homeScore: 1,
    awayScore: 2,
  },
);

const l3Hit = await submitPrediction(
  "openid_t09_l3",
  "player_t09_l3",
  "L3",
  {
    level: "L3",
    outcome: "home_win",
    homeScore: 2,
    awayScore: 1,
    specialEvent: "red_card",
  },
);

const setResult = await adminFunction.main(
  {
    __mockAdmin: true,
    __mockOpenid: "openid_t09_admin",
    __mockNow: afterLock,
    action: "setMatchResult",
    matchId,
    finalScore: {
      home: 2,
      away: 1,
    },
    outcome: "home_win",
    firstGoalSide: "home",
    specialEvents: [
      {
        type: "red_card",
        side: "away",
        minute: 68,
      },
      {
        type: "late_goal",
        side: "home",
        minute: 86,
      },
    ],
    reviewEvidence: ["T09 mock score after lock"],
    resultSource: "manual_admin",
  },
  mockContext,
);

assert.equal(setResult.ok, true);
assert.equal(new Date(afterLock).getTime() > new Date(setResult.data.match.lockAt).getTime(), true);

const settled = await settlementFunction.main(
  {
    __mockAdmin: true,
    __mockOpenid: "openid_t09_admin",
    __mockNow: afterLock,
    action: "settleMatch",
    matchId,
  },
  mockContext,
);

assert.equal(settled.ok, true);
assert.equal(settled.data.matchId, matchId);
assert.equal(settled.data.settledCount, 3);
assert.equal(settled.data.skippedCount, 0);
assert.equal(settled.data.failedCount, 0);
assert.equal(settled.data.rewardCount, 3);
assert.equal(settled.data.rewards.length, 3);

const l1Settlement = settled.data.settlements.find(
  (settlement) => settlement.predictionId === l1Hit.id,
);
assert.equal(l1Settlement.result.correct, true);
assert.equal(l1Settlement.rewardItems[0].resourceType, "training_point");
assert.equal(l1Settlement.rewardItems[0].amount, 10);

const l2Settlement = settled.data.settlements.find(
  (settlement) => settlement.predictionId === l2Miss.id,
);
assert.equal(l2Settlement.result.correct, false);
assert.equal(l2Settlement.rewardItems[0].resourceType, "training_point");
assert.equal(l2Settlement.rewardItems[0].amount, 2);

const l3Settlement = settled.data.settlements.find(
  (settlement) => settlement.predictionId === l3Hit.id,
);
assert.equal(l3Settlement.result.correct, true);

const repeatedSettle = await settlementFunction.main(
  {
    __mockAdmin: true,
    __mockOpenid: "openid_t09_admin",
    __mockNow: afterLock,
    action: "settleMatch",
    matchId,
  },
  mockContext,
);

assert.equal(repeatedSettle.ok, true);
assert.equal(repeatedSettle.data.settledCount, 0);
assert.equal(repeatedSettle.data.skippedCount, 3);
assert.equal(repeatedSettle.data.rewardCount, 0);
assert.equal(repeatedSettle.data.rewards.length, 0);

const l1Reward = settled.data.rewards.find((reward) => reward.userId === "user_openid_t09_hit");
const claim = await settlementFunction.main(
  {
    __mockOpenid: "openid_t09_hit",
    __mockNow: afterLock,
    action: "claim",
    rewardId: l1Reward.id,
  },
  mockContext,
);

assert.equal(claim.ok, true);
assert.equal(claim.data.reward.status, "claimed");
assert.equal(claim.data.inventory.userId, "user_openid_t09_hit");
assert.equal(claim.data.inventory.balances.training_point, 10);

const repeatedClaim = await settlementFunction.main(
  {
    __mockOpenid: "openid_t09_hit",
    __mockNow: afterLock,
    action: "claim",
    rewardId: l1Reward.id,
  },
  mockContext,
);

assert.equal(repeatedClaim.ok, false);
assert.equal(repeatedClaim.errorCode, "REWARD_ALREADY_CLAIMED");

console.log("T09 settlement reward passed");
