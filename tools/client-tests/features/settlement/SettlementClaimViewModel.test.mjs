import assert from "node:assert/strict";

const { MockApiClient } = await import("../../../../client/assets/scripts/services/api/MockApiClient.ts");
const {
  toSettlementClaimFailureViewModel,
  getSettlementClaimErrorMessage,
  toSettlementClaimViewModel,
} = await import("../../../../client/assets/scripts/features/settlement/SettlementClaimViewModel.ts");
const {
  toSettlementResourceAllocationViewModel,
} = await import("../../../../client/assets/scripts/features/settlement/SettlementResourceAllocationViewModel.ts");

const api = new MockApiClient();

await api.auth.login({
  profile: {
    nickname: "测试用户",
  },
});
await api.player.create({
  name: "测试前锋",
  templateId: "balanced_rookie",
});

const listResponse = await api.settlement.listMine({});
assert.equal(listResponse.ok, true);
assert.equal(listResponse.data?.rewards.length, 1);

const listViewModel = toSettlementClaimViewModel(listResponse.data);
assert.equal(listViewModel.pendingRewards.length, 1);
assert.equal(listViewModel.pendingRewards[0].rewardText, "训练点 +18");
assert.equal(listViewModel.hasPendingRewards, true);
assert.deepEqual(listViewModel.nextAction, {
  kind: "claim_reward",
  ctaText: "领取赛果奖励",
  guidanceText: "先领取奖励，再把训练点投入主角成长",
});

const rewardId = listViewModel.pendingRewards[0].rewardId;
const claimResponse = await api.settlement.claim({ rewardId });
assert.equal(claimResponse.ok, true);
assert.equal(claimResponse.data?.inventory.balances.training_point, 18);

const resourceAllocationEntry = toSettlementResourceAllocationViewModel(
  claimResponse.data,
);
assert.equal(resourceAllocationEntry.trainingPoints, 18);
assert.equal(resourceAllocationEntry.hasTrainingPoints, true);
assert.equal(resourceAllocationEntry.allocationEntryLabel, "可分配训练点 18");
assert.equal("iconAssetId" in resourceAllocationEntry, true);
assert.equal("placeholderAssetId" in resourceAllocationEntry, false);
assert.doesNotMatch(
  JSON.stringify(resourceAllocationEntry),
  /placeholder|占位|阶段 0B|debug|调试/i,
  "Settlement resource allocation entry should not expose placeholder language.",
);

const claimedViewModel = toSettlementClaimViewModel({
  settlements: listResponse.data?.settlements ?? [],
  rewards: claimResponse.data ? [claimResponse.data.reward] : [],
});
assert.equal(claimedViewModel.pendingRewards.length, 0);
assert.equal(claimedViewModel.claimedRewards.length, 1);
assert.equal(claimedViewModel.summaryText, "暂无待领取奖励");
assert.deepEqual(claimedViewModel.nextAction, {
  kind: "allocate_training",
  ctaText: "去分配训练点",
  guidanceText: "训练点已入账，升级属性冲段位",
});

const emptyViewModel = toSettlementClaimViewModel({
  settlements: [],
  rewards: [],
});
assert.deepEqual(emptyViewModel.nextAction, {
  kind: "wait_settlement",
  ctaText: "等待赛后结算",
  guidanceText: "完成预测后，赛果确认会自动发放奖励",
});

const repeatedClaimResponse = await api.settlement.claim({ rewardId });
assert.equal(repeatedClaimResponse.ok, false);
assert.equal(repeatedClaimResponse.errorCode, "REWARD_ALREADY_CLAIMED");
assert.equal(
  getSettlementClaimErrorMessage(repeatedClaimResponse.errorCode),
  "奖励已领取",
);

assert.deepEqual(
  toSettlementClaimFailureViewModel(repeatedClaimResponse.errorCode),
  {
    message: "奖励已领取",
    shouldRefreshRewards: true,
  },
);

assert.deepEqual(
  toSettlementClaimFailureViewModel("SETTLEMENT_NOT_READY"),
  {
    message: "奖励尚不可领取",
    shouldRefreshRewards: false,
  },
);
