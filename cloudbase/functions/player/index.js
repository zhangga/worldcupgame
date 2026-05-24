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
const { ensureInventoryBalances } = require("../_shared/inventory");
const {
  PLAYER_ATTRIBUTE_MAX,
  PLAYER_ATTRIBUTE_NAMES,
} = require("../../../packages/shared/src/constants/attributes.ts");
const {
  PLAYER_RANK_DEFINITIONS,
} = require("../../../packages/shared/src/constants/ranks.ts");

const ATTRIBUTE_NAMES = new Set(PLAYER_ATTRIBUTE_NAMES);
const PLAYER_RANK_SCORE_MAX = 20000;
const PLAYER_GUARD_OPERATION = "player_upgrade_guard";
const PLAYER_GUARD_ERROR_CODES = new Set(["PLAYER_STATE_INVALID"]);

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "upgrade") {
    return upgrade(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported player action: ${action || "empty"}`,
    context,
  );
}

async function upgrade(event, context) {
  const payload = getPayload(event);
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const validation = validateUpgradeInput(payload);

  if (!validation.ok) {
    return fail(validation.errorCode, validation.message, context);
  }

  const input = validation.value;
  const store = createStore(event, context);
  const userId = userIdFromOpenId(openid);
  const upgradedAt = toIso(getServerNow(event));
  const upgradeResult = await store.upgradePlayer({
    userId,
    playerId: input.playerId,
    applyUpgrade: ({ player, inventory }) =>
      buildUpgradeResult({
        player,
        inventory,
        input,
        upgradedAt,
      }),
  });

  if (!upgradeResult.ok) {
    await recordPlayerGuardIfNeeded(store, {
      upgradeResult,
      context,
      userId,
      playerId: input.playerId,
      createdAt: upgradedAt,
    });

    return fail(upgradeResult.errorCode, upgradeResult.message, context);
  }

  return ok(
    upgradeResult.data,
    context,
  );
}

function buildUpgradeResult({ player, inventory, input, upgradedAt }) {
  if (!player) {
    return validationFailure("PLAYER_NOT_FOUND", "球员不存在");
  }

  if (!inventory) {
    return validationFailure("INVENTORY_NOT_FOUND", "库存不存在");
  }

  ensureInventoryBalances(inventory);

  const playerStateValidation = validatePersistedPlayerState(player);

  if (!playerStateValidation.ok) {
    return validationFailure(
      "PLAYER_STATE_INVALID",
      playerStateValidation.message,
      playerStateValidation.reason,
    );
  }

  const inventoryStateValidation = validatePersistedInventoryState(inventory);

  if (!inventoryStateValidation.ok) {
    return validationFailure(
      "PLAYER_STATE_INVALID",
      inventoryStateValidation.message,
      inventoryStateValidation.reason,
    );
  }

  const currentValue = player.attributes[input.attribute];
  const nextValue = currentValue + input.levels;

  if (nextValue > PLAYER_ATTRIBUTE_MAX) {
    return validationFailure("ATTRIBUTE_INVALID", "属性已达到上限");
  }

  const cost = getAttributeUpgradeCost(currentValue, input.levels);
  const availableTrainingPoints =
    inventory.balances[cost.resourceType] || 0;

  if (availableTrainingPoints < cost.amount) {
    return validationFailure("INSUFFICIENT_RESOURCE", "训练点不足");
  }

  const oldAttributes = {
    ...player.attributes,
  };
  const oldRank = player.rank;
  const oldRankScore = player.rankScore || 0;
  const newAttributes = {
    ...player.attributes,
    [input.attribute]: nextValue,
  };
  const newRankScore = oldRankScore + cost.amount;

  if (!isSafeIntegerInRange(newRankScore, 0, PLAYER_RANK_SCORE_MAX)) {
    return validationFailure(
      "PLAYER_STATE_INVALID",
      "段位分异常，请联系管理员",
      "rank_score_out_of_range",
    );
  }

  const newRank = getRankByProgress(
    newRankScore,
    calculateOverallAttributes(newAttributes),
  );

  inventory.balances[cost.resourceType] =
    availableTrainingPoints - cost.amount;
  inventory.updatedAt = upgradedAt;

  player.attributes = newAttributes;
  player.rankScore = newRankScore;
  player.rank = newRank;
  player.totalTrainingPointsSpent =
    (player.totalTrainingPointsSpent || 0) + cost.amount;
  player.updatedAt = upgradedAt;

  return {
    ok: true,
    player,
    inventory,
    data: {
      player,
      inventory,
      oldRank,
      newRank,
      oldRankScore,
      newRankScore,
      oldAttributes,
      newAttributes,
      spentTrainingPoints: cost.amount,
      promoted: oldRank !== newRank,
    },
  };
}

function validateUpgradeInput(payload) {
  if (!payload.playerId || typeof payload.playerId !== "string") {
    return validationFailure(
      "REQUEST_INVALID",
      "playerId is required",
    );
  }

  if (!ATTRIBUTE_NAMES.has(payload.attribute)) {
    return validationFailure(
      "ATTRIBUTE_INVALID",
      "attribute is invalid",
    );
  }

  const levels = payload.levels ?? 1;

  if (
    typeof levels !== "number" ||
    !Number.isInteger(levels) ||
    levels < 1 ||
    levels > PLAYER_ATTRIBUTE_MAX
  ) {
    return validationFailure(
      "ATTRIBUTE_INVALID",
      `levels must be 1-${PLAYER_ATTRIBUTE_MAX}`,
    );
  }

  return {
    ok: true,
    value: {
      playerId: payload.playerId.trim(),
      attribute: payload.attribute,
      levels,
    },
  };
}

function getAttributeUpgradeCost(currentValue, levels) {
  const normalizedLevels = Math.max(1, Math.floor(levels));
  let amount = 0;

  for (let index = 0; index < normalizedLevels; index += 1) {
    const normalizedValue = Math.max(1, Math.floor(currentValue + index));
    amount += 5 + Math.floor(normalizedValue / 10) * 3;
  }

  return {
    resourceType: "training_point",
    amount,
  };
}

function calculateOverallAttributes(attributes) {
  return PLAYER_ATTRIBUTE_NAMES.reduce(
    (total, attributeName) => total + (attributes[attributeName] || 0),
    0,
  );
}

function getRankByProgress(rankScore, overallAttributes) {
  let resolvedRank = "training_camp";

  for (const definition of PLAYER_RANK_DEFINITIONS) {
    if (
      rankScore >= definition.minRankScore &&
      overallAttributes >= definition.minOverallAttributes
    ) {
      resolvedRank = definition.rank;
    }
  }

  return resolvedRank;
}

function validatePersistedPlayerState(player) {
  if (!player.attributes || typeof player.attributes !== "object") {
    return guardFailure("attribute_state_invalid", "球员属性异常，请联系管理员");
  }

  for (const attributeName of PLAYER_ATTRIBUTE_NAMES) {
    const value = player.attributes[attributeName];

    if (!isSafeIntegerInRange(value, 1, PLAYER_ATTRIBUTE_MAX)) {
      return guardFailure("attribute_state_invalid", "球员属性异常，请联系管理员");
    }
  }

  const rankScore = player.rankScore ?? 0;

  if (!isSafeIntegerInRange(rankScore, 0, PLAYER_RANK_SCORE_MAX)) {
    return guardFailure("rank_score_out_of_range", "段位分异常，请联系管理员");
  }

  const totalTrainingPointsSpent = player.totalTrainingPointsSpent ?? 0;

  if (!isSafeIntegerInRange(totalTrainingPointsSpent, 0, PLAYER_RANK_SCORE_MAX)) {
    return guardFailure("training_spent_out_of_range", "训练记录异常，请联系管理员");
  }

  return {
    ok: true,
  };
}

function validatePersistedInventoryState(inventory) {
  const trainingPoints = inventory.balances?.training_point;

  if (!isSafeIntegerInRange(trainingPoints, 0, Number.MAX_SAFE_INTEGER)) {
    return guardFailure("inventory_state_invalid", "训练点数据异常，请联系管理员");
  }

  return {
    ok: true,
  };
}

function isSafeIntegerInRange(value, min, max) {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

function guardFailure(reason, message) {
  return {
    ok: false,
    reason,
    message,
  };
}

async function recordPlayerGuardIfNeeded(
  store,
  { upgradeResult, context, userId, playerId, createdAt },
) {
  if (!PLAYER_GUARD_ERROR_CODES.has(upgradeResult.errorCode)) {
    return;
  }

  const log = {
    id: makeSecurityReviewLogId({
      requestId: context?.requestId || context?.request_id || "request",
      userId,
      playerId,
      reason: upgradeResult.guardReason || "player_state_invalid",
      createdAt,
    }),
    operation: PLAYER_GUARD_OPERATION,
    requestId: context?.requestId || context?.request_id || "",
    userId,
    playerId,
    errorCode: upgradeResult.errorCode,
    reason: upgradeResult.guardReason || "player_state_invalid",
    status: "blocked",
    createdAt,
    updatedAt: createdAt,
  };

  if (store.kind === STORE_MODE_MEMORY) {
    const logs = ensureMemorySecurityReviewLogs();
    const existingIndex = logs.findIndex((item) => item.id === log.id);

    if (existingIndex >= 0) {
      logs[existingIndex] = log;
      return;
    }

    logs.push(log);
    return;
  }

  if (typeof store._upsertById === "function") {
    await store._upsertById("securityReviewLogs", log);
  }
}

function ensureMemorySecurityReviewLogs() {
  if (!Array.isArray(memoryState.securityReviewLogs)) {
    memoryState.securityReviewLogs = [];
  }

  return memoryState.securityReviewLogs;
}

function makeSecurityReviewLogId({ requestId, userId, playerId, reason, createdAt }) {
  return [
    "security_review",
    safeIdPart(requestId),
    safeIdPart(userId),
    safeIdPart(playerId),
    safeIdPart(reason),
    Date.parse(createdAt) || Date.now(),
  ].join("_");
}

function safeIdPart(value) {
  return String(value || "")
    .replace(/[^A-Za-z0-9_-]/g, "_")
    .slice(0, 80);
}

function validationFailure(errorCode, message, guardReason) {
  return {
    ok: false,
    errorCode,
    message,
    ...(guardReason ? { guardReason } : {}),
  };
}

exports.main = main;
exports.upgrade = upgrade;
