import assert from "node:assert/strict";

const {
  PLAYER_GROWTH_PROMOTION_FX_PRESET_ID,
  toPlayerUpgradeResultViewModel,
  toResourceAllocationViewModel,
  toPromotionMomentViewModel,
} = await import("../../../../client/assets/scripts/features/player/ResourceAllocationViewModel.ts");

const baseUpgradeResponse = {
  player: {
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
      attack: 15,
      defense: 10,
      technique: 14,
      stamina: 11,
      mentality: 13,
    },
    rank: "training_camp",
    rankScore: 8,
    totalTrainingPointsSpent: 8,
    createdAt: "2026-05-08T08:00:00.000Z",
    updatedAt: "2026-05-08T08:00:00.000Z",
  },
  inventory: {
    id: "inventory_mock_001",
    userId: "user_mock_001",
    balances: {
      training_point: 10,
      equipment_token: 1,
    },
    itemIds: ["boots_basic"],
    createdAt: "2026-05-08T08:00:00.000Z",
    updatedAt: "2026-05-08T08:00:00.000Z",
  },
  oldRank: "training_camp",
  newRank: "training_camp",
  oldRankScore: 0,
  newRankScore: 8,
  oldAttributes: {
    attack: 14,
    defense: 10,
    technique: 14,
    stamina: 11,
    mentality: 13,
  },
  newAttributes: {
    attack: 15,
    defense: 10,
    technique: 14,
    stamina: 11,
    mentality: 13,
  },
  spentTrainingPoints: 8,
  promoted: false,
};

const normalResult = toPlayerUpgradeResultViewModel(baseUpgradeResponse);
const hiddenMoment = toPromotionMomentViewModel(normalResult);
const allocationViewModel = toResourceAllocationViewModel(
  baseUpgradeResponse.player,
  baseUpgradeResponse.inventory,
);

assert.equal(allocationViewModel.attributes.length, 5);
allocationViewModel.attributes.forEach((attribute) => {
  assert.equal("iconAssetId" in attribute, true);
  assert.equal("placeholderIconId" in attribute, false);
  assert.doesNotMatch(
    attribute.iconAssetId,
    /placeholder|debug|占位|调试/i,
    "Resource allocation icon assets should use production asset ids.",
  );
});
assert.doesNotMatch(
  JSON.stringify(allocationViewModel),
  /placeholder|debug|占位|调试/i,
  "Resource allocation view model should not expose internal placeholder language.",
);

assert.equal(hiddenMoment.visible, false);
assert.equal(hiddenMoment.headline, "");
assert.equal(hiddenMoment.bodyText, "");

const promotedResult = toPlayerUpgradeResultViewModel({
  ...baseUpgradeResponse,
  oldRank: "training_camp",
  newRank: "reserve",
  oldRankScore: 292,
  newRankScore: 300,
  promoted: true,
  player: {
    ...baseUpgradeResponse.player,
    rank: "reserve",
    rankScore: 300,
  },
});
const promotionMoment = toPromotionMomentViewModel(promotedResult);

assert.equal("promotionFxAssetId" in promotedResult, true);
assert.equal("promotionFxPlaceholderId" in promotedResult, false);
assert.doesNotMatch(
  JSON.stringify(promotedResult),
  /placeholder|debug|占位|调试/i,
  "Promotion result view model should not expose internal placeholder language.",
);
assert.equal(promotionMoment.visible, true);
assert.equal(promotionMoment.headline, "段位晋升");
assert.equal(promotionMoment.bodyText, "训练营 → 预备队");
assert.equal(promotionMoment.detailText, "消耗 8 训练点，训练成果已更新");
assert.equal(promotionMoment.fxPresetId, PLAYER_GROWTH_PROMOTION_FX_PRESET_ID);
assert.equal(promotionMoment.durationMs, 1800);
assert.equal(
  [
    promotionMoment.headline,
    promotionMoment.bodyText,
    promotionMoment.detailText,
    promotionMoment.fxPresetId,
  ].some((value) => value.includes("placeholder") || value.includes("debug")),
  false,
);

console.log("ResourceAllocationViewModel promotion moment passed");
