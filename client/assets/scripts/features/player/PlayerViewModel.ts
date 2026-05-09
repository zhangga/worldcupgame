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

export const PLAYER_INVENTORY_PLACEHOLDER_ASSET_ID =
  "placeholder_equipment_icon";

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
  placeholderAssetId: string;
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
    hairLabel: getHairOption(hairId)?.label ?? (hairId || "默认发型占位"),
    uniformColorLabel:
      uniformColor?.label ?? (uniformColorId || "默认队服色占位"),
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
              `${item.slotLabel}：${item.label} [${item.placeholderAssetId}]`,
          )
          .join(" / ")
      : `暂无装备图标，使用统一占位 [${PLAYER_INVENTORY_PLACEHOLDER_ASSET_ID}]`;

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
      placeholderAssetId: PLAYER_INVENTORY_PLACEHOLDER_ASSET_ID,
    };
  });
}
