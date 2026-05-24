import type {
  InventoryResourceType,
  RewardDto,
  RewardItemDto,
  SettlementDto,
  SettlementListMineResponse,
  SharedErrorCode,
} from "../../services/api/ApiTypes";

const RESOURCE_LABELS: Record<InventoryResourceType, string> = {
  training_point: "训练点",
  coin: "金币",
  rank_score: "段位分",
  equipment_token: "装备券",
};

export interface SettlementRewardItemViewModel {
  resourceType: InventoryResourceType;
  label: string;
  amount: number;
  text: string;
}

export interface SettlementRewardViewModel {
  rewardId: string;
  settlementId: string;
  status: RewardDto["status"];
  rewardText: string;
  actionLabel: string;
  items: SettlementRewardItemViewModel[];
  settledAtText: string;
}

export interface SettlementClaimViewModel {
  hasPendingRewards: boolean;
  pendingRewards: SettlementRewardViewModel[];
  claimedRewards: SettlementRewardViewModel[];
  summaryText: string;
  emptyText: string;
  nextAction: SettlementClaimNextActionViewModel;
}

export interface SettlementClaimNextActionViewModel {
  kind: "claim_reward" | "allocate_training" | "wait_settlement";
  ctaText: string;
  guidanceText: string;
}

export interface SettlementClaimFailureViewModel {
  message: string;
  shouldRefreshRewards: boolean;
}

export function toSettlementClaimViewModel(
  input?: SettlementListMineResponse,
): SettlementClaimViewModel {
  const settlements = input?.settlements ?? [];
  const rewards = input?.rewards ?? [];
  const rewardViewModels = rewards.map((reward) =>
    toSettlementRewardViewModel(
      reward,
      settlements.find((settlement) => settlement.id === reward.sourceId),
    ),
  );
  const pendingRewards = rewardViewModels.filter(
    (reward) => reward.status === "pending",
  );
  const claimedRewards = rewardViewModels.filter(
    (reward) => reward.status === "claimed",
  );

  return {
    hasPendingRewards: pendingRewards.length > 0,
    pendingRewards,
    claimedRewards,
    summaryText:
      pendingRewards.length > 0
        ? `待领取奖励 ${pendingRewards.length} 条`
        : "暂无待领取奖励",
    emptyText: "暂无赛后奖励",
    nextAction: toSettlementClaimNextActionViewModel(
      pendingRewards,
      claimedRewards,
    ),
  };
}

export function toSettlementRewardViewModel(
  reward: RewardDto,
  settlement?: SettlementDto,
): SettlementRewardViewModel {
  const items = reward.items.map(toRewardItemViewModel);

  return {
    rewardId: reward.id,
    settlementId: reward.sourceId,
    status: reward.status,
    rewardText: items.map((item) => item.text).join(" / "),
    actionLabel: reward.status === "pending" ? "领取" : "已领取",
    items,
    settledAtText: formatDateTime(settlement?.settledAt ?? reward.createdAt),
  };
}

export function getSettlementClaimErrorMessage(
  errorCode?: SharedErrorCode,
  fallbackMessage?: string,
): string {
  if (errorCode === "REWARD_ALREADY_CLAIMED") {
    return "奖励已领取";
  }

  if (errorCode === "SETTLEMENT_NOT_READY") {
    return "奖励尚不可领取";
  }

  if (errorCode === "INVENTORY_NOT_FOUND") {
    return "库存不存在";
  }

  if (errorCode === "AUTH_REQUIRED") {
    return "请先登录";
  }

  return fallbackMessage || "领取失败";
}

export function toSettlementClaimFailureViewModel(
  errorCode?: SharedErrorCode,
  fallbackMessage?: string,
): SettlementClaimFailureViewModel {
  return {
    message: getSettlementClaimErrorMessage(errorCode, fallbackMessage),
    shouldRefreshRewards: errorCode === "REWARD_ALREADY_CLAIMED",
  };
}

function toSettlementClaimNextActionViewModel(
  pendingRewards: readonly SettlementRewardViewModel[],
  claimedRewards: readonly SettlementRewardViewModel[],
): SettlementClaimNextActionViewModel {
  if (pendingRewards.length > 0) {
    return {
      kind: "claim_reward",
      ctaText: "领取赛果奖励",
      guidanceText: "先领取奖励，再把训练点投入主角成长",
    };
  }

  if (claimedRewards.length > 0) {
    return {
      kind: "allocate_training",
      ctaText: "去分配训练点",
      guidanceText: "训练点已入账，升级属性冲段位",
    };
  }

  return {
    kind: "wait_settlement",
    ctaText: "等待赛后结算",
    guidanceText: "完成预测后，赛果确认会自动发放奖励",
  };
}

function toRewardItemViewModel(
  item: RewardItemDto,
): SettlementRewardItemViewModel {
  const label = RESOURCE_LABELS[item.resourceType] ?? item.resourceType;

  return {
    resourceType: item.resourceType,
    label,
    amount: item.amount,
    text: `${label} +${item.amount}`,
  };
}

function formatDateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());

  return `${month}/${day} ${hours}:${minutes}`;
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}
