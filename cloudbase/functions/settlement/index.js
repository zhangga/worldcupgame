const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  isAdminRequest,
  isSystemRequest,
  ok,
  resolveOpenId,
  toIso,
  userIdFromOpenId,
} = require("../match/mock-store");
const { createStore } = require("../_shared/store");
const {
  evaluatePredictionSettlement,
} = require("../../../packages/shared/src/rules/prediction-settlement.ts");
const {
  calculatePredictionRewards,
} = require("../../../packages/shared/src/rules/rewards.ts");
const { recordTelemetryEvent } = require("../telemetry/index.js");

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "settleMatch" || action === "enqueue") {
    return settleMatch(event, context);
  }

  if (action === "listMine") {
    return listMine(event, context);
  }

  if (action === "claim") {
    return claim(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported settlement action: ${action || "empty"}`,
    context,
  );
}

async function listMine(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);
  const userId = userIdFromOpenId(openid);
  const store = createStore(event, context);
  const filters = {
    matchId: payload.matchId,
    status: payload.status,
  };
  const settlements = await store.listSettlementsForUser(userId, filters);
  const rewards = await store.listRewardsForUser(userId, {
    status: payload.rewardStatus || payload.status,
  });

  return ok(
    {
      settlements,
      rewards: filterRewardsForSettlements(rewards, settlements, filters),
      nextCursor: undefined,
    },
    context,
  );
}

async function settleMatch(event, context) {
  if (!isAdminRequest(event, context) && !isSystemRequest(event, context)) {
    return fail("AUTH_REQUIRED", "需要管理员或系统权限", context);
  }

  const payload = getPayload(event);

  if (!payload.matchId) {
    return fail("REQUEST_INVALID", "matchId is required", context);
  }

  const store = createStore(event, context);
  const match = await store.findMatch(payload.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  if (match.needsManualReview || match.reviewStatus === "needs_review") {
    return fail("MATCH_NEEDS_REVIEW", "比赛结果待人工复核", context);
  }

  if (!match.score || !["finished", "settled"].includes(match.status)) {
    return fail("SETTLEMENT_NOT_READY", "结算中，赛果确认后发放奖励", context);
  }

  const predictions = await store.listPredictionsForMatch(match.id);
  const settledAt = toIso(getServerNow(event));
  const job = await store.getOrCreateSettlementJob(match, predictions, settledAt);
  const settlements = [];
  const rewards = [];
  const settledPredictionIds = new Set();
  let skippedCount = 0;
  let failedCount = 0;

  for (const prediction of predictions) {
    const idempotencyKey = makeSettlementIdempotencyKey(match.id, prediction.id);
    const existingSettlement =
      await store.findSettlementByIdempotencyKey(idempotencyKey);

    if (existingSettlement || prediction.status !== "submitted") {
      skippedCount += 1;
      continue;
    }

    try {
      const result = evaluatePredictionSettlement(
        prediction.pick,
        makeMatchResultInput(match),
      );
      const rewardItems = calculatePredictionRewards({
        level: prediction.level,
        correct: result.correct,
        perfect: result.perfect,
      });
      const settlement = {
        id: makeSettlementId(match.id, prediction.id),
        matchId: match.id,
        predictionId: prediction.id,
        userId: prediction.userId,
        playerId: prediction.playerId,
        status: "settled",
        result,
        rewardItems,
        idempotencyKey,
        settledAt,
        createdAt: settledAt,
        updatedAt: settledAt,
      };
      const reward = {
        id: makeRewardId(settlement.id),
        userId: prediction.userId,
        sourceType: "prediction_settlement",
        sourceId: settlement.id,
        items: rewardItems,
        status: "pending",
        createdAt: settledAt,
        updatedAt: settledAt,
      };

      const createResult = await store.createSettlementAndReward({
        settlement,
        reward,
        prediction,
        settledAt,
      });

      if (!createResult.ok) {
        skippedCount += 1;
        continue;
      }

      settlements.push(settlement);
      rewards.push(reward);
      settledPredictionIds.add(prediction.id);
    } catch (error) {
      failedCount += 1;
    }
  }

  const pendingPredictions = predictions.filter(
    (prediction) =>
      prediction.status === "submitted" && !settledPredictionIds.has(prediction.id),
  );

  if (failedCount === 0) {
    await store.updateMatch(match.id, {
      status: "settled",
      updatedAt: settledAt,
    });
  }

  const responseData = {
    matchId: match.id,
    job,
    settledCount: settlements.length,
    skippedCount,
    failedCount,
    rewardCount: rewards.length,
    settlements,
    rewards,
    pendingCount: pendingPredictions.length,
    pendingPredictions: pendingPredictions.map(toPredictionSummary),
    idempotent: settlements.length === 0 && skippedCount > 0,
    ...(failedCount > 0 ? getPartialFailureFallback() : {}),
  };

  recordTelemetryEvent(
    "settlement_triggered",
    {
      matchId: responseData.matchId,
      settledCount: responseData.settledCount,
      skippedCount: responseData.skippedCount,
      failedCount: responseData.failedCount,
      rewardCount: responseData.rewardCount,
      idempotent: responseData.idempotent,
      requestId: context.requestId,
    },
    {
      recordedAt: settledAt,
    },
  );

  return ok(responseData, context);
}

function getPartialFailureFallback() {
  return {
    degraded: true,
    degradedReason: "settlement_partial_failure",
    retryAction: "admin.retrySettlement",
    userMessage: "部分奖励结算暂未完成，已保留待重试；已结算奖励不受影响",
    operatorMessage:
      "请修复 pendingPredictions 对应数据后，通过 admin.retrySettlement 补跑未结算用户",
  };
}

async function claim(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);

  if (!payload.rewardId) {
    return fail("REQUEST_INVALID", "rewardId is required", context);
  }

  const userId = userIdFromOpenId(openid);
  const claimedAt = toIso(getServerNow(event));
  const claimResult = await createStore(event, context).claimReward({
    rewardId: payload.rewardId,
    userId,
    claimedAt,
  });

  if (!claimResult.ok) {
    return fail(claimResult.errorCode, claimResult.message, context);
  }

  return ok(
    {
      reward: claimResult.reward,
      inventory: claimResult.inventory,
    },
    context,
  );
}

function makeMatchResultInput(match) {
  return {
    outcome: match.score.outcome,
    homeScore: match.score.home,
    awayScore: match.score.away,
    specialEvents: match.result?.specialEvents || [],
  };
}

function toPredictionSummary(prediction) {
  return {
    id: prediction.id,
    userId: prediction.userId,
    playerId: prediction.playerId,
    matchId: prediction.matchId,
    level: prediction.level,
    status: prediction.status,
    submittedAt: prediction.submittedAt,
  };
}

function filterRewardsForSettlements(rewards, settlements, filters) {
  if (!filters.matchId && !filters.status) {
    return rewards;
  }

  const settlementIds = new Set(
    settlements.map((settlement) => settlement.id),
  );

  return rewards.filter((reward) => settlementIds.has(reward.sourceId));
}

function makeSettlementId(matchId, predictionId) {
  return `settlement_${matchId}_${predictionId}`;
}

function makeRewardId(settlementId) {
  return `reward_${settlementId}`;
}

function makeSettlementIdempotencyKey(matchId, predictionId) {
  return `settlement:${matchId}:${predictionId}`;
}

exports.main = main;
exports.listMine = listMine;
exports.settleMatch = settleMatch;
exports.claim = claim;
