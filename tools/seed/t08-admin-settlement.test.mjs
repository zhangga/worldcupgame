import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adminFunction = require("../../cloudbase/functions/admin/index.js");
const matchFunction = require("../../cloudbase/functions/match/index.js");
const predictionFunction = require("../../cloudbase/functions/prediction/index.js");
const settlementFunction = require("../../cloudbase/functions/settlement/index.js");
const { resetMockStore } = require("../../cloudbase/functions/match/mock-store.js");

const mockContext = {
  requestId: "req_t08_admin_settlement",
};

const baseEvent = {
  __mockOpenid: "openid_t08_user",
  __mockNow: "2026-04-28T02:00:00.000Z",
};

resetMockStore();

const submit = await predictionFunction.main(
  {
    ...baseEvent,
    action: "submit",
    matchId: "match_mock_001",
    playerId: "player_t08_user",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
  },
  mockContext,
);

assert.equal(submit.ok, true);

const nonAdmin = await adminFunction.main(
  {
    ...baseEvent,
    action: "setMatchResult",
    matchId: "match_mock_001",
    finalScore: {
      home: 2,
      away: 1,
    },
    outcome: "home_win",
    firstGoalSide: "home",
    specialEvents: [],
    reviewEvidence: ["ordinary client should not write this"],
    resultSource: "manual_admin",
  },
  mockContext,
);

assert.equal(nonAdmin.ok, false);
assert.equal(nonAdmin.errorCode, "AUTH_REQUIRED");

const setResult = await adminFunction.main(
  {
    ...baseEvent,
    __mockAdmin: true,
    __mockOpenid: "openid_t08_admin",
    action: "setMatchResult",
    matchId: "match_mock_001",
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
      {
        type: "penalty_awarded",
        side: "home",
        minute: 31,
        outcome: "scored",
      },
    ],
    reviewEvidence: [
      {
        type: "manual_note",
        value: "Mock admin confirmed final score and event timeline.",
      },
    ],
    resultSource: "manual_admin",
  },
  mockContext,
);

assert.equal(setResult.ok, true);
assert.equal(setResult.data.idempotent, false);
assert.equal(setResult.data.match.status, "finished");
assert.deepEqual(setResult.data.match.score, {
  home: 2,
  away: 1,
  outcome: "home_win",
});
assert.equal(setResult.data.match.result.firstGoalSide, "home");
assert.equal(setResult.data.match.result.specialEvents.length, 3);

const detailAfterResult = await matchFunction.main(
  {
    ...baseEvent,
    action: "getDetail",
    matchId: "match_mock_001",
  },
  mockContext,
);

assert.equal(detailAfterResult.ok, true);
assert.equal(detailAfterResult.data.match.status, "finished");
assert.deepEqual(detailAfterResult.data.match.score, {
  home: 2,
  away: 1,
  outcome: "home_win",
});

const repeatedSameResult = await adminFunction.main(
  {
    ...baseEvent,
    __mockAdmin: true,
    __mockOpenid: "openid_t08_admin",
    action: "setMatchResult",
    matchId: "match_mock_001",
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
      {
        type: "penalty_awarded",
        side: "home",
        minute: 31,
        outcome: "scored",
      },
    ],
    reviewEvidence: [
      {
        type: "manual_note",
        value: "Mock admin confirmed final score and event timeline.",
      },
    ],
    resultSource: "manual_admin",
  },
  mockContext,
);

assert.equal(repeatedSameResult.ok, true);
assert.equal(repeatedSameResult.data.idempotent, true);

const conflictingResult = await adminFunction.main(
  {
    ...baseEvent,
    __mockAdmin: true,
    __mockOpenid: "openid_t08_admin",
    action: "setMatchResult",
    matchId: "match_mock_001",
    finalScore: {
      home: 1,
      away: 1,
    },
    outcome: "draw",
    firstGoalSide: "home",
    specialEvents: [],
    reviewEvidence: ["conflicting score"],
    resultSource: "manual_admin",
  },
  mockContext,
);

assert.equal(conflictingResult.ok, false);
assert.equal(conflictingResult.errorCode, "MATCH_RESULT_CONFLICT");

const forbiddenMvp = await adminFunction.main(
  {
    ...baseEvent,
    __mockAdmin: true,
    __mockOpenid: "openid_t08_admin",
    action: "setMatchResult",
    matchId: "match_mock_002",
    finalScore: {
      home: 1,
      away: 0,
    },
    outcome: "home_win",
    firstGoalSide: "home",
    specialEvents: [
      {
        type: "mvp",
        playerName: "not allowed",
      },
    ],
    reviewEvidence: [],
    resultSource: "manual_admin",
  },
  mockContext,
);

assert.equal(forbiddenMvp.ok, false);
assert.equal(forbiddenMvp.errorCode, "REQUEST_INVALID");

const blockedSettlement = await settlementFunction.main(
  {
    ...baseEvent,
    __mockAdmin: true,
    __mockOpenid: "openid_t08_admin",
    action: "settleMatch",
    matchId: "match_mock_001",
  },
  mockContext,
);

assert.equal(blockedSettlement.ok, false);
assert.equal(blockedSettlement.errorCode, "MATCH_NEEDS_REVIEW");

const settlementSubmit = await predictionFunction.main(
  {
    ...baseEvent,
    action: "submit",
    matchId: "match_mock_003",
    playerId: "player_t08_settlement_user",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
  },
  mockContext,
);

assert.equal(settlementSubmit.ok, true);

const setSettlementResult = await adminFunction.main(
  {
    ...baseEvent,
    __mockAdmin: true,
    __mockOpenid: "openid_t08_admin",
    action: "setMatchResult",
    matchId: "match_mock_003",
    finalScore: {
      home: 2,
      away: 1,
    },
    outcome: "home_win",
    firstGoalSide: "home",
    specialEvents: [],
    reviewEvidence: ["T08 settlement happy path"],
    resultSource: "manual_admin",
    reason: "T08 settlement happy path",
  },
  mockContext,
);

assert.equal(setSettlementResult.ok, true);

const settlement = await settlementFunction.main(
  {
    ...baseEvent,
    __mockAdmin: true,
    __mockOpenid: "openid_t08_admin",
    action: "settleMatch",
    matchId: "match_mock_003",
  },
  mockContext,
);

assert.equal(settlement.ok, true);
assert.equal(settlement.data.matchId, "match_mock_003");
assert.equal(settlement.data.settledCount, 1);
assert.equal(settlement.data.pendingCount, 0);
assert.equal(settlement.data.pendingPredictions.length, 0);
assert.equal(settlement.data.settlements[0].predictionId, settlementSubmit.data.prediction.id);
assert.equal(settlement.data.rewardCount, 1);
assert.equal(settlement.data.idempotent, false);

const repeatedSettlement = await settlementFunction.main(
  {
    ...baseEvent,
    __mockAdmin: true,
    __mockOpenid: "openid_t08_admin",
    action: "enqueue",
    matchId: "match_mock_003",
  },
  mockContext,
);

assert.equal(repeatedSettlement.ok, true);
assert.equal(repeatedSettlement.data.idempotent, true);
assert.equal(repeatedSettlement.data.skippedCount, 1);
assert.equal(repeatedSettlement.data.pendingCount, 0);

console.log("T08 admin settlement stub passed");
