import assert from "node:assert/strict";

const { MockApiClient } = await import("../../../../client/assets/scripts/services/api/MockApiClient.ts");
const {
  getSettlementClaimErrorMessage,
  toSettlementClaimViewModel,
} = await import("../../../../client/assets/scripts/features/settlement/SettlementClaimViewModel.ts");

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

const rewardId = listViewModel.pendingRewards[0].rewardId;
const claimResponse = await api.settlement.claim({ rewardId });
assert.equal(claimResponse.ok, true);
assert.equal(claimResponse.data?.inventory.balances.training_point, 18);

const claimedViewModel = toSettlementClaimViewModel({
  settlements: listResponse.data?.settlements ?? [],
  rewards: claimResponse.data ? [claimResponse.data.reward] : [],
});
assert.equal(claimedViewModel.pendingRewards.length, 0);
assert.equal(claimedViewModel.claimedRewards.length, 1);
assert.equal(claimedViewModel.summaryText, "暂无待领取奖励");

const repeatedClaimResponse = await api.settlement.claim({ rewardId });
assert.equal(repeatedClaimResponse.ok, false);
assert.equal(repeatedClaimResponse.errorCode, "REWARD_ALREADY_CLAIMED");
assert.equal(
  getSettlementClaimErrorMessage(repeatedClaimResponse.errorCode),
  "奖励已领取",
);
