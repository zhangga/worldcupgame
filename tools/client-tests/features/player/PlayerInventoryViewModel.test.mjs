import assert from "node:assert/strict";

const {
  PLAYER_INVENTORY_PLACEHOLDER_ASSET_ID,
  formatPlayerInventoryDisplay,
  toPlayerInventoryViewModel,
} = await import("../../../../client/assets/scripts/features/player/PlayerViewModel.ts");

const player = {
  id: "player_mock_001",
  userId: "user_mock_001",
  name: "小夏",
  templateId: "balanced_rookie",
  appearance: {
    templateId: "balanced_rookie",
    hairId: "hair_short",
    uniformColorId: "uniform_blue",
    countryCode: "CN",
  },
  attributes: {
    attack: 12,
    defense: 10,
    technique: 14,
    stamina: 11,
    mentality: 13,
  },
  rank: "training_camp",
  rankScore: 0,
  totalTrainingPointsSpent: 0,
  createdAt: "2026-05-08T08:00:00.000Z",
  updatedAt: "2026-05-08T08:00:00.000Z",
};

const inventory = {
  id: "inventory_mock_001",
  userId: "user_mock_001",
  balances: {
    equipment_token: 2,
    training_point: 18,
  },
  itemIds: ["boots_basic", "guard_basic", "gloves_basic"],
  createdAt: "2026-05-08T08:00:00.000Z",
  updatedAt: "2026-05-08T08:00:00.000Z",
};

const viewModel = toPlayerInventoryViewModel(player, inventory);

assert.equal(viewModel.hasPlayer, true);
assert.equal(viewModel.hairLabel, "清爽短发");
assert.equal(viewModel.uniformColorLabel, "海湾蓝");
assert.equal(viewModel.uniformColorHex, "#2563eb");
assert.deepEqual(
  viewModel.equipmentItems.map((item) => ({
    id: item.id,
    label: item.label,
    slotLabel: item.slotLabel,
    placeholderAssetId: item.placeholderAssetId,
  })),
  [
    {
      id: "boots_basic",
      label: "基础球鞋",
      slotLabel: "球鞋",
      placeholderAssetId: PLAYER_INVENTORY_PLACEHOLDER_ASSET_ID,
    },
    {
      id: "guard_basic",
      label: "训练护腿板",
      slotLabel: "护具",
      placeholderAssetId: PLAYER_INVENTORY_PLACEHOLDER_ASSET_ID,
    },
    {
      id: "gloves_basic",
      label: "练习手套",
      slotLabel: "手套",
      placeholderAssetId: PLAYER_INVENTORY_PLACEHOLDER_ASSET_ID,
    },
  ],
);
assert.equal(viewModel.equipmentTokenText, "装备券 2");

assert.equal(
  formatPlayerInventoryDisplay(viewModel),
  [
    "外观 清爽短发 / 海湾蓝 #2563eb",
    "装备 球鞋：基础球鞋 [placeholder_equipment_icon] / 护具：训练护腿板 [placeholder_equipment_icon] / 手套：练习手套 [placeholder_equipment_icon]",
    "库存 装备券 2",
  ].join("\n"),
);

const tokenOnlyViewModel = toPlayerInventoryViewModel(player, {
  ...inventory,
  balances: {
    equipment_token: 1,
  },
  itemIds: [],
});

assert.equal(
  formatPlayerInventoryDisplay(tokenOnlyViewModel),
  [
    "外观 清爽短发 / 海湾蓝 #2563eb",
    "装备 暂无装备图标，使用统一占位 [placeholder_equipment_icon]",
    "库存 装备券 1",
  ].join("\n"),
);

const emptyViewModel = toPlayerInventoryViewModel(undefined, undefined);

assert.equal(emptyViewModel.hasPlayer, false);
assert.equal(formatPlayerInventoryDisplay(emptyViewModel), "创建球员后展示外观与装备");
