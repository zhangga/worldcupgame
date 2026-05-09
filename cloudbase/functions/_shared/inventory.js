const RESOURCE_TYPES = [
  "training_point",
  "coin",
  "rank_score",
  "equipment_token",
];

function makeInventoryId(userId) {
  return `inventory_${userId}`;
}

function createEmptyInventory(userId, nowIso) {
  return {
    id: makeInventoryId(userId),
    userId,
    balances: Object.fromEntries(
      RESOURCE_TYPES.map((resourceType) => [resourceType, 0]),
    ),
    items: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function ensureInventoryBalances(inventory) {
  if (!inventory.balances || typeof inventory.balances !== "object") {
    inventory.balances = {};
  }

  for (const resourceType of RESOURCE_TYPES) {
    if (typeof inventory.balances[resourceType] !== "number") {
      inventory.balances[resourceType] = 0;
    }
  }

  return inventory;
}

function applyRewardItems(inventory, rewardItems, acquiredAt) {
  ensureInventoryBalances(inventory);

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

  return inventory;
}

module.exports = {
  RESOURCE_TYPES,
  applyRewardItems,
  createEmptyInventory,
  ensureInventoryBalances,
  makeInventoryId,
};
