import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adminFunction = require("../admin/index.js");
const predictionFunction = require("../prediction/index.js");
const settlementFunction = require("./index.js");
const { memoryState, resetMemoryStore } = require("../_shared/store.js");

const beforeLock = "2026-04-28T02:00:00.000Z";
const afterLock = "2026-04-28T09:00:00.000Z";
const matchId = "match_mock_001";

function context(requestId) {
  return {
    requestId,
  };
}

function adminEvent(action, extra = {}) {
  return {
    __store: "memory",
    __mockAdmin: true,
    __mockOpenid: "openid_w303_delay_admin",
    __mockNow: afterLock,
    action,
    ...extra,
  };
}

resetMemoryStore();

const prediction = await predictionFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_w303_delay_user",
    __mockNow: beforeLock,
    action: "submit",
    matchId,
    playerId: "player_w303_delay_user",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
  },
  context("req_w303_delay_submit"),
);

assert.equal(prediction.ok, true);

const delayedSettlement = await settlementFunction.main(
  adminEvent("settleMatch", {
    matchId,
  }),
  context("req_w303_delay_settlement"),
);

assert.equal(delayedSettlement.ok, false);
assert.equal(delayedSettlement.errorCode, "SETTLEMENT_NOT_READY");
assert.equal(delayedSettlement.requestId, "req_w303_delay_settlement");
assert.equal(delayedSettlement.message, "结算中，赛果确认后发放奖励");
assert.equal(memoryState.settlements.length, 0);
assert.equal(memoryState.rewards.length, 0);
assert.equal(memoryState.predictions[0].status, "submitted");

const setResult = await adminFunction.main(
  adminEvent("setMatchResult", {
    matchId,
    finalScore: {
      home: 2,
      away: 1,
    },
    outcome: "home_win",
    firstGoalSide: "home",
    specialEvents: ["late_goal"],
    reviewEvidence: ["W3-03 data source delay recovered by manual result"],
    resultSource: "manual_admin",
    reason: "主源延迟后由人工确认赛果",
  }),
  context("req_w303_delay_set_result"),
);

assert.equal(setResult.ok, true);

const recoveredSettlement = await settlementFunction.main(
  adminEvent("settleMatch", {
    matchId,
  }),
  context("req_w303_delay_recovered_settlement"),
);

assert.equal(recoveredSettlement.ok, true);
assert.equal(recoveredSettlement.data.settledCount, 1);
assert.equal(recoveredSettlement.data.rewardCount, 1);
assert.equal(recoveredSettlement.data.failedCount, 0);
assert.equal(memoryState.rewards.length, 1);

console.log("W3-03 settlement data source delay fallback passed");
