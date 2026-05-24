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
    __mockOpenid: "openid_w303_admin",
    __mockNow: afterLock,
    action,
    ...extra,
  };
}

resetMemoryStore();
memoryState.adminAuditLogs = [];

const validSubmit = await predictionFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_w303_valid",
    __mockNow: beforeLock,
    action: "submit",
    matchId,
    playerId: "player_w303_valid",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
  },
  context("req_w303_valid_submit"),
);

assert.equal(validSubmit.ok, true);

const brokenPrediction = {
  id: "prediction_w303_broken",
  userId: "user_openid_w303_broken",
  playerId: "player_w303_broken",
  matchId,
  level: "L1",
  pick: null,
  status: "submitted",
  submittedAt: beforeLock,
  createdAt: beforeLock,
  updatedAt: beforeLock,
};

memoryState.predictions.push(brokenPrediction);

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
    reviewEvidence: ["W3-03 partial failure fixture"],
    resultSource: "manual_admin",
    reason: "W3-03 部分失败演练赛果录入",
  }),
  context("req_w303_set_result"),
);

assert.equal(setResult.ok, true);

const partialSettlement = await settlementFunction.main(
  adminEvent("settleMatch", {
    matchId,
  }),
  context("req_w303_partial_settlement"),
);

assert.equal(partialSettlement.ok, true);
assert.equal(partialSettlement.data.settledCount, 1);
assert.equal(partialSettlement.data.failedCount, 1);
assert.equal(partialSettlement.data.pendingCount, 1);
assert.equal(partialSettlement.data.degraded, true);
assert.equal(partialSettlement.data.degradedReason, "settlement_partial_failure");
assert.equal(partialSettlement.data.retryAction, "admin.retrySettlement");
assert.match(partialSettlement.data.userMessage, /部分奖励结算暂未完成/);
assert.deepEqual(partialSettlement.data.pendingPredictions.map((item) => item.id), [
  brokenPrediction.id,
]);

const matchAfterPartial = memoryState.matches.find((match) => match.id === matchId);
assert.equal(matchAfterPartial.status, "finished");

brokenPrediction.pick = {
  level: "L1",
  outcome: "home_win",
};
brokenPrediction.updatedAt = afterLock;

const retry = await adminFunction.main(
  adminEvent("retrySettlement", {
    matchId,
    reason: "修复坏 prediction 后补跑未结算用户",
  }),
  context("req_w303_retry"),
);

assert.equal(retry.ok, true);
assert.equal(retry.data.settlement.settledCount, 1);
assert.equal(retry.data.settlement.skippedCount, 1);
assert.equal(retry.data.settlement.failedCount, 0);
assert.equal(retry.data.auditLog.operation, "retry_settlement");
assert.deepEqual(retry.data.auditLog.affectedPredictionIds, [brokenPrediction.id]);

const matchAfterRetry = memoryState.matches.find((match) => match.id === matchId);
assert.equal(matchAfterRetry.status, "settled");

console.log("W3-03 settlement partial failure fallback passed");
