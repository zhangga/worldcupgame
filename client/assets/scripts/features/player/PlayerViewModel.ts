import type {
  InventoryDto,
  PlayerAttributeName,
  PlayerDto,
  PlayerRank,
} from "../../services/api/ApiTypes";
import {
  getEquipmentOption,
  getHairOption,
  getUniformColorOption,
} from "../onboarding/OnboardingOptions";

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

const EQUIPMENT_SLOT_LABELS: Record<string, string> = {
  boots: "球鞋",
  guard: "护具",
  gloves: "手套",
};

export const DEFAULT_EQUIPMENT_ICON_ASSET_ID = "equipment_general_icon_v1";

const EQUIPMENT_ICON_ASSET_IDS: Record<string, string> = {
  boots_basic: "equipment_boots_basic_icon_v1",
  guard_basic: "equipment_guard_basic_icon_v1",
  gloves_basic: "equipment_gloves_basic_icon_v1",
};

export interface PlayerAttributeViewModel {
  key: PlayerAttributeName;
  label: string;
  value: number;
}

export interface PlayerProfileViewModel {
  name: string;
  rankLabel: string;
  templateId: string;
  uniformColorId: string;
  hairId: string;
  countryCode: string;
  attributes: PlayerAttributeViewModel[];
}

export interface PlayerEquipmentItemViewModel {
  id: string;
  label: string;
  slotLabel: string;
  iconAssetId: string;
}

export interface PlayerInventoryViewModel {
  hasPlayer: boolean;
  hairLabel: string;
  uniformColorLabel: string;
  uniformColorHex: string;
  equipmentItems: PlayerEquipmentItemViewModel[];
  equipmentTokenText: string;
  emptyText: string;
}

export function toPlayerProfileViewModel(
  player: PlayerDto,
): PlayerProfileViewModel {
  return {
    name: player.name,
    rankLabel: RANK_LABELS[player.rank] ?? player.rank,
    templateId: player.templateId,
    uniformColorId: player.appearance.uniformColorId ?? "",
    hairId: player.appearance.hairId ?? "",
    countryCode: player.appearance.countryCode ?? "",
    attributes: (Object.keys(ATTRIBUTE_LABELS) as PlayerAttributeName[]).map(
      (key) => ({
        key,
        label: ATTRIBUTE_LABELS[key],
        value: player.attributes[key],
      }),
    ),
  };
}

export function formatPlayerProfile(player: PlayerDto): string {
  const viewModel = toPlayerProfileViewModel(player);
  const attributes = viewModel.attributes
    .map((attribute) => `${attribute.label}${attribute.value}`)
    .join(" / ");

  return `${viewModel.name} · ${viewModel.rankLabel}\n${attributes}`;
}

export function toPlayerInventoryViewModel(
  player?: PlayerDto,
  inventory?: InventoryDto,
): PlayerInventoryViewModel {
  if (!player) {
    return {
      hasPlayer: false,
      hairLabel: "",
      uniformColorLabel: "",
      uniformColorHex: "",
      equipmentItems: [],
      equipmentTokenText: "",
      emptyText: "创建球员后展示外观与装备",
    };
  }

  const hairId = player.appearance.hairId ?? "";
  const uniformColorId = player.appearance.uniformColorId ?? "";
  const uniformColor = getUniformColorOption(uniformColorId);
  const equipmentToken = inventory?.balances.equipment_token ?? 0;

  return {
    hasPlayer: true,
    hairLabel: getHairOption(hairId)?.label ?? "默认发型",
    uniformColorLabel:
      uniformColor?.label ?? "默认队服色",
    uniformColorHex: uniformColor?.hex ?? "#64748b",
    equipmentItems: toEquipmentItems(inventory?.itemIds ?? []),
    equipmentTokenText:
      equipmentToken > 0 ? `装备券 ${equipmentToken}` : "暂无装备券",
    emptyText: "",
  };
}

export function formatPlayerInventoryDisplay(
  viewModel: PlayerInventoryViewModel,
): string {
  if (!viewModel.hasPlayer) {
    return viewModel.emptyText;
  }

  const equipmentText =
    viewModel.equipmentItems.length > 0
      ? viewModel.equipmentItems
          .map(
            (item) =>
              `${item.slotLabel}：${item.label}`,
          )
          .join(" / ")
      : "暂无已装装备";

  return [
    `外观 ${viewModel.hairLabel} / ${viewModel.uniformColorLabel} ${viewModel.uniformColorHex}`,
    `装备 ${equipmentText}`,
    `库存 ${viewModel.equipmentTokenText}`,
  ].join("\n");
}

function toEquipmentItems(
  itemIds: readonly string[],
): PlayerEquipmentItemViewModel[] {
  return itemIds.map((itemId) => {
    const option = getEquipmentOption(itemId);

    return {
      id: itemId,
      label: option?.label ?? itemId,
      slotLabel: option ? EQUIPMENT_SLOT_LABELS[option.slot] : "装备",
      iconAssetId:
        EQUIPMENT_ICON_ASSET_IDS[itemId] ?? DEFAULT_EQUIPMENT_ICON_ASSET_ID,
    };
  });
}
