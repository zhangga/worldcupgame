import type {
  InventoryDto,
  PlayerAttributeMap,
  PlayerAttributeName,
  PlayerDto,
  PlayerRank,
  PlayerUpgradeResponse,
} from "../../services/api/ApiTypes";

const ATTRIBUTE_LABELS: Record<PlayerAttributeName, string> = {
  attack: "进攻",
  defense: "防守",
  technique: "技术",
  stamina: "体能",
  mentality: "心态",
};

const RANK_LABELS: Record<PlayerRank, string> = {
  training_camp: "训练营",
  reserve: "预备队",
  starter: "主力",
  core: "核心",
  legend: "传奇",
  king: "球王",
};

const ATTRIBUTE_ORDER = Object.keys(ATTRIBUTE_LABELS) as PlayerAttributeName[];
const PLAYER_ATTRIBUTE_MAX = 99;

export const PLAYER_PROMOTION_EVENT = "player_growth_promotion";

export const PLAYER_GROWTH_PROMOTION_FX_PRESET_ID =
  "promotion_rank_burst_v1";

export const PLAYER_GROWTH_ASSET_IDS = {
  attributeIcon: "attribute_training_badge_v1",
  promotionFx: "promotion_rank_burst_v1",
} as const;

export interface ResourceAllocationItemViewModel {
  key: PlayerAttributeName;
  label: string;
  value: number;
  nextValue: number;
  upgradeCost: number;
  canUpgrade: boolean;
  costText: string;
  actionLabel: string;
  iconAssetId: string;
}

export interface ResourceAllocationViewModel {
  hasPlayer: boolean;
  playerId?: string;
  playerName: string;
  trainingPoints: number;
  rank: PlayerRank | "";
  rankLabel: string;
  rankScore: number;
  attributes: ResourceAllocationItemViewModel[];
  emptyText: string;
}

export interface PlayerUpgradeResultViewModel {
  promoted: boolean;
  oldRankLabel: string;
  newRankLabel: string;
  spentTrainingPoints: number;
  changedAttributesText: string;
  promotionEventName?: string;
  promotionFxAssetId?: string;
}

export interface PromotionMomentViewModel {
  visible: boolean;
  headline: string;
  bodyText: string;
  detailText: string;
  fxPresetId?: string;
  durationMs: number;
}

export function toResourceAllocationViewModel(
  player?: PlayerDto,
  inventory?: InventoryDto,
): ResourceAllocationViewModel {
  if (!player) {
    return {
      hasPlayer: false,
      playerName: "",
      trainingPoints: 0,
      rank: "",
      rankLabel: "",
      rankScore: 0,
      attributes: [],
      emptyText: "请先创建球员",
    };
  }

  const trainingPoints = inventory?.balances.training_point ?? 0;

  return {
    hasPlayer: true,
    playerId: player.id,
    playerName: player.name,
    trainingPoints,
    rank: player.rank,
    rankLabel: getRankLabel(player.rank),
    rankScore: player.rankScore,
    attributes: ATTRIBUTE_ORDER.map((attribute) =>
      toResourceAllocationItemViewModel(
        attribute,
        player.attributes,
        trainingPoints,
      ),
    ),
    emptyText: "",
  };
}

export function toPlayerUpgradeResultViewModel(
  response: PlayerUpgradeResponse,
): PlayerUpgradeResultViewModel {
  const changedAttributesText = ATTRIBUTE_ORDER.filter(
    (attribute) =>
      response.oldAttributes[attribute] !== response.newAttributes[attribute],
  )
    .map(
      (attribute) =>
        `${ATTRIBUTE_LABELS[attribute]} ${response.oldAttributes[attribute]} -> ${response.newAttributes[attribute]}`,
    )
    .join(" / ");

  return {
    promoted: response.promoted,
    oldRankLabel: getRankLabel(response.oldRank),
    newRankLabel: getRankLabel(response.newRank),
    spentTrainingPoints: response.spentTrainingPoints,
    changedAttributesText,
    promotionEventName: response.promoted ? PLAYER_PROMOTION_EVENT : undefined,
    promotionFxAssetId: response.promoted
      ? PLAYER_GROWTH_ASSET_IDS.promotionFx
      : undefined,
  };
}

export function toPromotionMomentViewModel(
  result?: PlayerUpgradeResultViewModel,
): PromotionMomentViewModel {
  if (!result?.promoted) {
    return {
      visible: false,
      headline: "",
      bodyText: "",
      detailText: "",
      durationMs: 0,
    };
  }

  return {
    visible: true,
    headline: "段位晋升",
    bodyText: `${result.oldRankLabel} → ${result.newRankLabel}`,
    detailText: `消耗 ${result.spentTrainingPoints} 训练点，训练成果已更新`,
    fxPresetId: PLAYER_GROWTH_PROMOTION_FX_PRESET_ID,
    durationMs: 1800,
  };
}

export function getAttributeUpgradeCost(
  currentValue: number,
  levels = 1,
): number {
  let amount = 0;

  for (let index = 0; index < levels; index += 1) {
    const normalizedValue = Math.max(1, Math.floor(currentValue + index));
    amount += 5 + Math.floor(normalizedValue / 10) * 3;
  }

  return amount;
}

export function getRankLabel(rank: PlayerRank): string {
  return RANK_LABELS[rank] ?? rank;
}

function toResourceAllocationItemViewModel(
  key: PlayerAttributeName,
  attributes: PlayerAttributeMap,
  trainingPoints: number,
): ResourceAllocationItemViewModel {
  const value = attributes[key] ?? 0;
  const upgradeCost = getAttributeUpgradeCost(value);
  const canUpgrade =
    value < PLAYER_ATTRIBUTE_MAX && trainingPoints >= upgradeCost;

  return {
    key,
    label: ATTRIBUTE_LABELS[key],
    value,
    nextValue: Math.min(PLAYER_ATTRIBUTE_MAX, value + 1),
    upgradeCost,
    canUpgrade,
    costText: `消耗 ${upgradeCost} 训练点`,
    actionLabel: canUpgrade ? "升级" : "训练点不足",
    iconAssetId: PLAYER_GROWTH_ASSET_IDS.attributeIcon,
  };
}
