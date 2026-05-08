const {
  addSettlementJob,
  fail,
  findMatch,
  findSettlementJob,
  getAction,
  getPayload,
  getServerNow,
  isAdminRequest,
  isSystemRequest,
  listPredictionsForMatch,
  makeSettlementJobId,
  ok,
  resolveOpenId,
  state,
  toIso,
  userIdFromOpenId,
} = require("../match/mock-store");
const {
  evaluatePredictionSettlement,
} = require("../../../packages/shared/src/rules/prediction-settlement.ts");
const {
  calculatePredictionRewards,
} = require("../../../packages/shared/src/rules/rewards.ts");

const RESOURCE_TYPES = [
  "training_point",
  "coin",
  "rank_score",
  "equipment_token",
];

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "settleMatch" || action === "enqueue") {
    return settleMatch(event, context);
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

function settleMatch(event, context) {
  if (!isAdminRequest(event, context) && !isSystemRequest(event, context)) {
    return fail("AUTH_REQUIRED", "需要管理员或系统权限", context);
  }

  const payload = getPayload(event);

  if (!payload.matchId) {
    return fail("REQUEST_INVALID", "matchId is required", context);
  }

  const match = findMatch(payload.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  if (!match.score || !["finished", "settled"].includes(match.status)) {
    return fail("SETTLEMENT_NOT_READY", "比赛结果尚未录入", context);
  }

  const store = ensureSettlementState();
  const predictions = listPredictionsForMatch(match.id);
  const settledAt = toIso(getServerNow(event));
  const job = getOrCreateSettlementJob(match, predictions, settledAt);
  const settlements = [];
  const rewards = [];
  let skippedCount = 0;
  let failedCount = 0;

  for (const prediction of predictions) {
    const idempotencyKey = makeSettlementIdempotencyKey(match.id, prediction.id);
    const existingSettlement = store.settlements.find(
      (settlement) => settlement.idempotencyKey === idempotencyKey,
    );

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

      prediction.status = "settled";
      prediction.settlementResult = {
        ...result,
        settledAt,
      };
      prediction.updatedAt = settledAt;

      store.settlements.push(settlement);
      store.rewards.push(reward);
      settlements.push(settlement);
      rewards.push(reward);
    } catch (error) {
      failedCount += 1;
    }
  }

  if (failedCount === 0) {
    match.status = "settled";
    match.updatedAt = settledAt;
  }

  return ok(
    {
      matchId: match.id,
      job,
      settledCount: settlements.length,
      skippedCount,
      failedCount,
      rewardCount: rewards.length,
      settlements,
      rewards,
      pendingCount: predictions.filter(
        (prediction) => prediction.status === "submitted",
      ).length,
      pendingPredictions: predictions
        .filter((prediction) => prediction.status === "submitted")
        .map(toPredictionSummary),
      idempotent: settlements.length === 0 && skippedCount > 0,
    },
    context,
  );
}

function claim(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);

  if (!payload.rewardId) {
    return fail("REQUEST_INVALID", "rewardId is required", context);
  }

  const userId = userIdFromOpenId(openid);
  const store = ensureSettlementState();
  const reward = store.rewards.find((item) => item.id === payload.rewardId);

  if (!reward || reward.userId !== userId) {
    return fail("SETTLEMENT_NOT_READY", "奖励不存在或尚不可领取", context);
  }

  if (reward.status === "claimed") {
    return fail("REWARD_ALREADY_CLAIMED", "奖励已领取", context);
  }

  if (reward.status !== "pending") {
    return fail("SETTLEMENT_NOT_READY", "奖励尚不可领取", context);
  }

  const claimedAt = toIso(getServerNow(event));
  const inventory = getOrCreateInventory(userId, claimedAt);

  applyRewardItems(inventory, reward.items, claimedAt);
  reward.status = "claimed";
  reward.claimedAt = claimedAt;
  reward.updatedAt = claimedAt;
  inventory.updatedAt = claimedAt;

  return ok(
    {
      reward,
      inventory,
    },
    context,
  );
}

function ensureSettlementState() {
  if (!Array.isArray(state.settlements)) {
    state.settlements = [];
  }

  if (!Array.isArray(state.rewards)) {
    state.rewards = [];
  }

  if (!Array.isArray(state.inventories)) {
    state.inventories = [];
  }

  return state;
}

function getOrCreateSettlementJob(match, predictions, queuedAt) {
  const existingJob = findSettlementJob(match.id);

  if (existingJob) {
    return existingJob;
  }

  const job = {
    id: makeSettlementJobId(match.id),
    matchId: match.id,
    status: "queued",
    predictionIds: predictions.map((prediction) => prediction.id),
    createdAt: queuedAt,
    updatedAt: queuedAt,
  };

  addSettlementJob(job);
  return job;
}

function getOrCreateInventory(userId, nowIso) {
  const store = ensureSettlementState();
  const existing = store.inventories.find(
    (inventory) => inventory.userId === userId,
  );

  if (existing) {
    return existing;
  }

  const inventory = {
    id: `inventory_${userId}`,
    userId,
    balances: Object.fromEntries(
      RESOURCE_TYPES.map((resourceType) => [resourceType, 0]),
    ),
    items: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.inventories.push(inventory);
  return inventory;
}

function applyRewardItems(inventory, rewardItems, acquiredAt) {
  for (const item of rewardItems) {
    if (item.kind === "resource") {
      inventory.balances[item.resourceType] =
        (inventory.balances[item.resourceType] || 0) + item.amount;
      continue;
    }

    const existingItem = inventory.items.find(
      (inventoryItem) =>
        inventoryItem.itemType === item.itemType &&
        inventoryItem.itemId === item.itemId,
    );

    if (existingItem) {
      existingItem.quantity += item.amount;
      continue;
    }

    inventory.items.push({
      id: `inventory_item_${inventory.userId}_${item.itemType}_${item.itemId}`,
      itemType: item.itemType,
      itemId: item.itemId,
      quantity: item.amount,
      acquiredAt,
      equipped: false,
    });
  }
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
exports.settleMatch = settleMatch;
exports.claim = claim;
