const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  ok,
  resolveOpenId,
  toIso,
  userIdFromOpenId,
} = require("../match/mock-store");
const {
  STORE_MODE_MEMORY,
  createStore,
  memoryState,
} = require("../_shared/store");

const AD_SCENE_SETTLEMENT_DOUBLE_REWARD = "settlement_double_reward";
const GRANTABLE_REWARD_STATUSES = new Set(["pending", "claimed"]);
const GRANTABLE_REWARD_SOURCE = "prediction_settlement";
const COLLECTION_WATCHES = "adRewardWatches";
const COLLECTION_GRANTS = "adRewardGrants";

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "verifyReward") {
    return verifyReward(event, context);
  }

  if (action === "grantReward") {
    return grantReward(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported ad action: ${action || "empty"}`,
    context,
  );
}

async function verifyReward(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);
  const input = validateAdRewardInput(payload);

  if (!input.ok) {
    return fail("REQUEST_INVALID", input.message, context);
  }

  const userId = userIdFromOpenId(openid);
  let reward = null;
  let existingGrant = null;
  let watch = null;
  const store = createStore(event, context);
  const nowIso = toIso(getServerNow(event));

  try {
    reward = await store.findReward(input.rewardId);
    const eligibility = validateRewardEligibility(reward, userId);

    if (!eligibility.ok) {
      return fail(eligibility.errorCode, eligibility.message, context);
    }

    existingGrant = await findGrant(store, userId, input.rewardId, input.adScene);

    if (existingGrant) {
      return ok(
        {
          eligible: false,
          rewardId: input.rewardId,
          adScene: input.adScene,
          grantStatus: "already_granted",
          grant: existingGrant,
          grantPreview: buildGrantPreview(reward),
          verifiedAt: nowIso,
        },
        context,
      );
    }

    watch = makeWatchRecord({
      userId,
      rewardId: input.rewardId,
      adScene: input.adScene,
      nowIso,
    });

    await saveWatch(store, watch);
  } catch (error) {
    return fail("INTERNAL_ERROR", "广告奖励暂时不可用，请稍后再试", context);
  }

  return ok(
    {
      eligible: true,
      rewardId: input.rewardId,
      adScene: input.adScene,
      watchId: watch.id,
      grantPreview: buildGrantPreview(reward),
      verifiedAt: nowIso,
    },
    context,
  );
}

async function grantReward(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);
  const input = validateAdRewardInput(payload);

  if (!input.ok) {
    return fail("REQUEST_INVALID", input.message, context);
  }

  if (!payload.watchId || typeof payload.watchId !== "string") {
    return fail("REQUEST_INVALID", "watchId is required", context);
  }

  const userId = userIdFromOpenId(openid);
  const store = createStore(event, context);
  let result = null;

  try {
    result = await runGrantTransaction(store, {
      userId,
      rewardId: input.rewardId,
      adScene: input.adScene,
      watchId: payload.watchId.trim(),
      grantedAt: toIso(getServerNow(event)),
    });
  } catch (error) {
    return fail(
      "INTERNAL_ERROR",
      "广告奖励暂时发放失败，请稍后重试",
      context,
    );
  }

  if (!result.ok) {
    return fail(result.errorCode, result.message, context);
  }

  return ok(result.data, context);
}

function validateAdRewardInput(payload) {
  if (!payload.rewardId || typeof payload.rewardId !== "string") {
    return validationFailure("rewardId is required");
  }

  const adScene =
    typeof payload.adScene === "string" && payload.adScene.trim()
      ? payload.adScene.trim()
      : AD_SCENE_SETTLEMENT_DOUBLE_REWARD;

  if (adScene !== AD_SCENE_SETTLEMENT_DOUBLE_REWARD) {
    return validationFailure("adScene must be settlement_double_reward");
  }

  return {
    ok: true,
    rewardId: payload.rewardId.trim(),
    adScene,
  };
}

function validationFailure(message) {
  return {
    ok: false,
    message,
  };
}

async function runGrantTransaction(store, input) {
  const operation = (transactionStore) =>
    grantRewardInStore(transactionStore, input);

  if (typeof store._withTransaction === "function") {
    return store._withTransaction(operation);
  }

  return operation(store);
}

async function grantRewardInStore(store, input) {
  const existingGrant = await findGrant(
    store,
    input.userId,
    input.rewardId,
    input.adScene,
  );

  if (existingGrant) {
    return success({
      grantStatus: "already_granted",
      grant: existingGrant,
      inventory: await store.findInventory(input.userId),
    });
  }

  const watch = await findWatch(store, input.watchId);

  if (
    !watch ||
    watch.userId !== input.userId ||
    watch.rewardId !== input.rewardId ||
    watch.adScene !== input.adScene ||
    watch.status !== "ready"
  ) {
    return failure("REQUEST_INVALID", "广告验证记录不存在或已失效");
  }

  const reward = await store.findReward(input.rewardId);
  const eligibility = validateRewardEligibility(reward, input.userId);

  if (!eligibility.ok) {
    return failure(eligibility.errorCode, eligibility.message);
  }

  const inventory = await store.findInventory(input.userId);

  if (!inventory) {
    return failure("INVENTORY_NOT_FOUND", "库存不存在");
  }

  const grantItems = getGrantableRewardItems(reward);

  if (grantItems.length === 0) {
    return failure("SETTLEMENT_NOT_READY", "奖励没有可翻倍资源");
  }

  const grant = {
    id: makeGrantId(input.userId, input.rewardId, input.adScene),
    idempotencyKey: makeIdempotencyKey(
      input.userId,
      input.rewardId,
      input.adScene,
    ),
    userId: input.userId,
    rewardId: input.rewardId,
    rewardSourceId: reward.sourceId,
    adScene: input.adScene,
    watchId: input.watchId,
    items: grantItems,
    status: "granted",
    createdAt: input.grantedAt,
    updatedAt: input.grantedAt,
  };
  const nextInventory = applyResourceItems(inventory, grantItems, input.grantedAt);

  await saveGrant(store, grant);
  await store.upsertInventory(nextInventory);
  await markWatchCompleted(store, input.watchId, input.grantedAt);

  return success({
    grantStatus: "granted",
    grant,
    inventory: nextInventory,
  });
}

function validateRewardEligibility(reward, userId) {
  if (!reward || reward.userId !== userId) {
    return failure("SETTLEMENT_NOT_READY", "奖励不存在或尚不可领取");
  }

  if (reward.sourceType !== GRANTABLE_REWARD_SOURCE) {
    return failure("REQUEST_INVALID", "仅结算奖励支持激励视频翻倍");
  }

  if (!GRANTABLE_REWARD_STATUSES.has(reward.status)) {
    return failure("SETTLEMENT_NOT_READY", "奖励状态不可翻倍");
  }

  if (getGrantableRewardItems(reward).length === 0) {
    return failure("SETTLEMENT_NOT_READY", "奖励没有可翻倍资源");
  }

  return success();
}

function getGrantableRewardItems(reward) {
  return (reward?.items || [])
    .filter(
      (item) =>
        typeof item.resourceType === "string" &&
        Number.isFinite(Number(item.amount)) &&
        Number(item.amount) > 0,
    )
    .map((item) => ({
      resourceType: item.resourceType,
      amount: Math.floor(Number(item.amount)),
    }));
}

function buildGrantPreview(reward) {
  const items = getGrantableRewardItems(reward);

  return {
    items,
    rewardText: items.map(formatRewardItem).join(" / "),
  };
}

function formatRewardItem(item) {
  const label =
    item.resourceType === "training_point"
      ? "训练点"
      : item.resourceType === "coin"
        ? "金币"
        : item.resourceType === "rank_score"
          ? "段位分"
          : item.resourceType;

  return `${label} +${item.amount}`;
}

function applyResourceItems(inventory, items, updatedAt) {
  const nextInventory = clone(inventory);

  if (!nextInventory.balances || typeof nextInventory.balances !== "object") {
    nextInventory.balances = {};
  }

  for (const item of items) {
    nextInventory.balances[item.resourceType] =
      (nextInventory.balances[item.resourceType] || 0) + item.amount;
  }

  if (!Array.isArray(nextInventory.itemIds)) {
    nextInventory.itemIds = [];
  }

  nextInventory.updatedAt = updatedAt;
  return nextInventory;
}

async function findGrant(store, userId, rewardId, adScene) {
  const idempotencyKey = makeIdempotencyKey(userId, rewardId, adScene);

  if (store.kind === STORE_MODE_MEMORY) {
    return (
      ensureMemoryCollection(COLLECTION_GRANTS).find(
        (grant) => grant.idempotencyKey === idempotencyKey,
      ) || null
    );
  }

  if (typeof store._getOne === "function") {
    return store._getOne(COLLECTION_GRANTS, {
      idempotencyKey,
    });
  }

  return null;
}

async function saveGrant(store, grant) {
  if (store.kind === STORE_MODE_MEMORY) {
    ensureMemoryCollection(COLLECTION_GRANTS).push(clone(grant));
    return grant;
  }

  if (typeof store._add === "function") {
    return store._add(COLLECTION_GRANTS, grant);
  }

  return grant;
}

async function findWatch(store, watchId) {
  if (store.kind === STORE_MODE_MEMORY) {
    return (
      ensureMemoryCollection(COLLECTION_WATCHES).find(
        (watch) => watch.id === watchId,
      ) || null
    );
  }

  if (typeof store._getOne === "function") {
    return store._getOne(COLLECTION_WATCHES, {
      id: watchId,
    });
  }

  return null;
}

async function saveWatch(store, watch) {
  if (store.kind === STORE_MODE_MEMORY) {
    ensureMemoryCollection(COLLECTION_WATCHES).push(clone(watch));
    return watch;
  }

  if (typeof store._add === "function") {
    return store._add(COLLECTION_WATCHES, watch);
  }

  return watch;
}

async function markWatchCompleted(store, watchId, completedAt) {
  if (store.kind === STORE_MODE_MEMORY) {
    const watch = ensureMemoryCollection(COLLECTION_WATCHES).find(
      (item) => item.id === watchId,
    );

    if (watch) {
      watch.status = "completed";
      watch.completedAt = completedAt;
      watch.updatedAt = completedAt;
    }

    return watch || null;
  }

  if (typeof store._updateWhere === "function") {
    await store._updateWhere(
      COLLECTION_WATCHES,
      {
        id: watchId,
      },
      {
        status: "completed",
        completedAt,
        updatedAt: completedAt,
      },
    );
  }

  return null;
}

function makeWatchRecord({ userId, rewardId, adScene, nowIso }) {
  return {
    id: makeWatchId(userId, rewardId, adScene, nowIso),
    userId,
    rewardId,
    adScene,
    status: "ready",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function makeWatchId(userId, rewardId, adScene, nowIso) {
  const sequence = ensureMemoryCollection(COLLECTION_WATCHES).length + 1;

  return [
    "ad_watch",
    safeIdPart(userId),
    safeIdPart(rewardId),
    safeIdPart(adScene),
    Date.parse(nowIso) || Date.now(),
    sequence,
  ].join("_");
}

function makeGrantId(userId, rewardId, adScene) {
  return `ad_grant_${safeIdPart(userId)}_${safeIdPart(rewardId)}_${safeIdPart(adScene)}`;
}

function makeIdempotencyKey(userId, rewardId, adScene) {
  return `ad:${userId}:${rewardId}:${adScene}`;
}

function safeIdPart(value) {
  return String(value || "")
    .replace(/[^A-Za-z0-9_-]/g, "_")
    .slice(0, 80);
}

function ensureMemoryCollection(collectionName) {
  if (!Array.isArray(memoryState[collectionName])) {
    memoryState[collectionName] = [];
  }

  return memoryState[collectionName];
}

function success(data) {
  return {
    ok: true,
    data,
  };
}

function failure(errorCode, message) {
  return {
    ok: false,
    errorCode,
    message,
  };
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

module.exports = {
  main,
  _internals: {
    AD_SCENE_SETTLEMENT_DOUBLE_REWARD,
    applyResourceItems,
    buildGrantPreview,
    getGrantableRewardItems,
    makeIdempotencyKey,
    validateRewardEligibility,
  },
};
