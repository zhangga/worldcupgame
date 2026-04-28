import type {
  PlayerAttributeName,
  PlayerDto,
  PlayerRank,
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

