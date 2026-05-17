import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adminFunction = require("./index.js");
const predictionFunction = require("../prediction/index.js");
const settlementFunction = require("../settlement/index.js");
const { memoryState, resetMemoryStore } = require("../_shared/store.js");

const beforeLock = "2026-04-28T02:00:00.000Z";
const afterLock = "2026-04-28T09:00:00.000Z";

function resetOpsState() {
  resetMemoryStore();
  memoryState.adminAuditLogs = [];
  memoryState.adminCompensationRecords = [];
}

function context(requestId) {
  return {
    requestId,
  };
}

function adminEvent(action, extra = {}) {
  return {
    __store: "memory",
    __mockAdmin: true,
    __mockOpenid: "openid_w004_admin",
    __mockNow: afterLock,
    action,
    ...extra,
  };
}

async function submitPrediction({ matchId, openid, playerId, level, pick }) {
  const response = await predictionFunction.main(
    {
      __store: "memory",
      __mockOpenid: openid,
      __mockNow: beforeLock,
      action: "submit",
      matchId,
      playerId,
      level,
      pick,
    },
    context(`req_w004_submit_${openid}_${level}`),
  );

  assert.equal(response.ok, true);
  return response.data.prediction;
}

async function setMatchResult(matchId, reason, requestId = "req_w004_set_result") {
  return adminFunction.main(
    adminEvent("setMatchResult", {
      matchId,
      finalScore: {
        home: 2,
        away: 1,
      },
      outcome: "home_win",
      firstGoalSide: "home",
      specialEvents: ["late_goal"],
      reviewEvidence: ["W0-04 manual score confirmation"],
      resultSource: "manual_admin",
      reason,
    }),
    context(requestId),
  );
}

resetOpsState();

const conflictMatchId = "match_mock_001";
const conflictPredictionA = await submitPrediction({
  matchId: conflictMatchId,
  openid: "openid_w004_conflict_a",
  playerId: "player_w004_conflict_a",
  level: "L1",
  pick: {
    level: "L1",
    outcome: "home_win",
  },
});
const conflictPredictionB = await submitPrediction({
  matchId: conflictMatchId,
  openid: "openid_w004_conflict_b",
  playerId: "player_w004_conflict_b",
  level: "L2",
  pick: {
    level: "L2",
    outcome: "home_win",
    homeScore: 2,
    awayScore: 1,
  },
});

const setResult = await setMatchResult(
  conflictMatchId,
  "主源赛果确认，录入最终比分",
);

assert.equal(setResult.ok, true);
assert.equal(setResult.data.auditLog.operation, "set_match_result");
assert.equal(setResult.data.auditLog.requestId, "req_w004_set_result");
assert.equal(setResult.data.auditLog.operator, "user_openid_w004_admin");
assert.equal(setResult.data.auditLog.reason, "主源赛果确认，录入最终比分");
assert.deepEqual(setResult.data.auditLog.affectedPredictionIds.sort(), [
  conflictPredictionA.id,
  conflictPredictionB.id,
].sort());

const conflict = await adminFunction.main(
  adminEvent("setMatchResult", {
    matchId: conflictMatchId,
    finalScore: {
      home: 1,
      away: 1,
    },
    outcome: "draw",
    firstGoalSide: "home",
    specialEvents: [],
    reviewEvidence: ["backup source returned draw"],
    resultSource: "backup",
    reason: "备源比分与主源不一致，进入人工复核",
  }),
  context("req_w004_conflict"),
);

assert.equal(conflict.ok, false);
assert.equal(conflict.errorCode, "MATCH_RESULT_CONFLICT");

const conflictedMatch = memoryState.matches.find((match) => match.id === conflictMatchId);
assert.equal(conflictedMatch.needsManualReview, true);
assert.equal(conflictedMatch.reviewStatus, "needs_review");
assert.equal(conflictedMatch.manualReview.requestId, "req_w004_conflict");

const conflictAudit = memoryState.adminAuditLogs.find(
  (auditLog) => auditLog.requestId === "req_w004_conflict",
);
assert.equal(conflictAudit.operation, "manual_review");
assert.equal(conflictAudit.matchId, conflictMatchId);
assert.equal(conflictAudit.reason, "备源比分与主源不一致，进入人工复核");
assert.deepEqual(conflictAudit.affectedPredictionIds.sort(), [
  conflictPredictionA.id,
  conflictPredictionB.id,
].sort());

const blockedSettlement = await settlementFunction.main(
  adminEvent("settleMatch", {
    matchId: conflictMatchId,
  }),
  context("req_w004_blocked_settlement"),
);

assert.equal(blockedSettlement.ok, false);
assert.equal(blockedSettlement.errorCode, "MATCH_NEEDS_REVIEW");

const retryMatchId = "match_mock_002";
const settledPredictionA = await submitPrediction({
  matchId: retryMatchId,
  openid: "openid_w004_retry_a",
  playerId: "player_w004_retry_a",
  level: "L1",
  pick: {
    level: "L1",
    outcome: "home_win",
  },
});
const settledPredictionB = await submitPrediction({
  matchId: retryMatchId,
  openid: "openid_w004_retry_b",
  playerId: "player_w004_retry_b",
  level: "L2",
  pick: {
    level: "L2",
    outcome: "home_win",
    homeScore: 2,
    awayScore: 1,
  },
});

const retrySetResult = await setMatchResult(
  retryMatchId,
  "赛果确认后首次录入",
  "req_w004_retry_set_result",
);
assert.equal(retrySetResult.ok, true);

const firstSettlement = await settlementFunction.main(
  adminEvent("settleMatch", {
    matchId: retryMatchId,
  }),
  context("req_w004_first_settlement"),
);
assert.equal(firstSettlement.ok, true);
assert.equal(firstSettlement.data.settledCount, 2);
assert.equal(firstSettlement.data.rewardCount, 2);

const pendingRetryPrediction = {
  id: "prediction_match_mock_002_user_openid_w004_retry_new_L1",
  userId: "user_openid_w004_retry_new",
  playerId: "player_w004_retry_new",
  matchId: retryMatchId,
  level: "L1",
  pick: {
    level: "L1",
    outcome: "home_win",
  },
  status: "submitted",
  submittedAt: beforeLock,
  createdAt: beforeLock,
  updatedAt: beforeLock,
};
memoryState.predictions.push(pendingRetryPrediction);

const rewardsBeforeRetry = memoryState.rewards.length;
const retry = await adminFunction.main(
  adminEvent("retrySettlement", {
    matchId: retryMatchId,
    reason: "修复坏数据后补跑同一 matchId，只处理未结算 prediction",
  }),
  context("req_w004_retry_settlement"),
);

assert.equal(retry.ok, true);
assert.equal(retry.data.settlement.settledCount, 1);
assert.equal(retry.data.settlement.skippedCount, 2);
assert.equal(retry.data.settlement.rewardCount, 1);
assert.equal(memoryState.rewards.length, rewardsBeforeRetry + 1);
assert.equal(
  memoryState.rewards.filter((reward) => reward.sourceId.includes(settledPredictionA.id)).length,
  1,
);
assert.equal(
  memoryState.rewards.filter((reward) => reward.sourceId.includes(settledPredictionB.id)).length,
  1,
);
assert.deepEqual(retry.data.auditLog.affectedPredictionIds, [
  pendingRetryPrediction.id,
]);
assert.equal(retry.data.auditLog.operation, "retry_settlement");
assert.equal(retry.data.auditLog.scope.skippedCount, 2);

const inventoryBeforeCompensation = JSON.stringify(memoryState.inventories);
const rewardsBeforeCompensation = JSON.stringify(memoryState.rewards);
const reissuedReward = retry.data.settlement.rewards[0];
const rewardReissue = await adminFunction.main(
  adminEvent("recordCompensationAction", {
    operation: "reward_reissue",
    matchId: retryMatchId,
    targetId: reissuedReward.id,
    affectedPredictionIds: [pendingRetryPrediction.id],
    affectedRewardIds: [reissuedReward.id],
    affectedUserIds: [pendingRetryPrediction.userId],
    reason: "用户反馈奖励展示异常，仅记录补发审计，待幂等链路处理",
    evidenceIds: ["FEISHU-W0-04-REISSUE-001"],
  }),
  context("req_w004_reward_reissue"),
);

assert.equal(rewardReissue.ok, true);
assert.equal(rewardReissue.data.auditLog.operation, "reward_reissue");
assert.equal(rewardReissue.data.compensationRecord.operation, "reward_reissue");
assert.equal(rewardReissue.data.compensationRecord.status, "recorded");
assert.deepEqual(rewardReissue.data.auditLog.affectedPredictionIds, [
  pendingRetryPrediction.id,
]);
assert.equal(JSON.stringify(memoryState.rewards), rewardsBeforeCompensation);
assert.equal(JSON.stringify(memoryState.inventories), inventoryBeforeCompensation);

const rollback = await adminFunction.main(
  adminEvent("recordCompensationAction", {
    operation: "rollback_settlement",
    matchId: retryMatchId,
    targetId: firstSettlement.data.settlements[0].id,
    affectedPredictionIds: [settledPredictionA.id],
    affectedRewardIds: [firstSettlement.data.rewards[0].id],
    affectedUserIds: [settledPredictionA.userId],
    reason: "运营复盘需要回滚记录，先写审计不直接修改奖励或库存",
    evidenceIds: ["FEISHU-W0-04-ROLLBACK-001"],
  }),
  context("req_w004_rollback"),
);

assert.equal(rollback.ok, true);
assert.equal(rollback.data.auditLog.operation, "rollback_settlement");
assert.equal(rollback.data.compensationRecord.operation, "rollback_settlement");
assert.equal(rollback.data.compensationRecord.requestId, "req_w004_rollback");
assert.equal(JSON.stringify(memoryState.rewards), rewardsBeforeCompensation);
assert.equal(JSON.stringify(memoryState.inventories), inventoryBeforeCompensation);

console.log("W0-04 admin settlement ops passed");
