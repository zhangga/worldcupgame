const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  ok,
  resolveOpenId,
  state,
  toIso,
  userIdFromOpenId,
} = require("../match/mock-store");
const {
  PLAYER_ATTRIBUTE_MAX,
  PLAYER_ATTRIBUTE_NAMES,
} = require("../../../packages/shared/src/constants/attributes.ts");
const {
  PLAYER_RANK_DEFINITIONS,
} = require("../../../packages/shared/src/constants/ranks.ts");

const ATTRIBUTE_NAMES = new Set(PLAYER_ATTRIBUTE_NAMES);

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

function upgrade(event, context) {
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
  const userId = userIdFromOpenId(openid);
  const player = findPlayer(userId, input.playerId);

  if (!player) {
    return fail("PLAYER_NOT_FOUND", "球员不存在", context);
  }

  const inventory = findInventory(userId);

  if (!inventory) {
    return fail("INVENTORY_NOT_FOUND", "库存不存在", context);
  }

  ensureInventoryBalances(inventory);

  const currentValue = player.attributes[input.attribute] || 0;
  const nextValue = currentValue + input.levels;

  if (nextValue > PLAYER_ATTRIBUTE_MAX) {
    return fail("ATTRIBUTE_INVALID", "属性已达到上限", context);
  }

  const cost = getAttributeUpgradeCost(currentValue, input.levels);
  const availableTrainingPoints =
    inventory.balances[cost.resourceType] || 0;

  if (availableTrainingPoints < cost.amount) {
    return fail("INSUFFICIENT_RESOURCE", "训练点不足", context);
  }

  const upgradedAt = toIso(getServerNow(event));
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

  return ok(
    {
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
    context,
  );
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

function findPlayer(userId, playerId) {
  return ensurePlayerState().players.find(
    (player) => player.id === playerId && player.userId === userId,
  );
}

function findInventory(userId) {
  return ensurePlayerState().inventories.find(
    (inventory) => inventory.userId === userId,
  );
}

function ensurePlayerState() {
  if (!Array.isArray(state.players)) {
    state.players = [];
  }

  if (!Array.isArray(state.inventories)) {
    state.inventories = [];
  }

  return state;
}

function ensureInventoryBalances(inventory) {
  if (!inventory.balances || typeof inventory.balances !== "object") {
    inventory.balances = {};
  }

  if (typeof inventory.balances.training_point !== "number") {
    inventory.balances.training_point = 0;
  }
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

function validationFailure(errorCode, message) {
  return {
    ok: false,
    errorCode,
    message,
  };
}

exports.main = main;
exports.upgrade = upgrade;
