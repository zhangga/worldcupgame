import type { PlayerTemplate, PlayerTemplateId } from "../types/index.js";

export const PLAYER_TEMPLATES = [
  {
    id: "balanced_rookie",
    label: "均衡新星",
    description: "五项属性均衡，适合作为默认模板。",
    defaultAppearance: {
      templateId: "balanced_rookie",
      uniformColorId: "blue",
    },
    initialAttributes: {
      attack: 12,
      defense: 12,
      technique: 12,
      stamina: 12,
      mentality: 12,
    },
  },
  {
    id: "sharp_striker",
    label: "锋线尖刀",
    description: "进攻和技术更高，防守偏低。",
    defaultAppearance: {
      templateId: "sharp_striker",
      uniformColorId: "red",
    },
    initialAttributes: {
      attack: 16,
      defense: 9,
      technique: 14,
      stamina: 11,
      mentality: 10,
    },
  },
  {
    id: "steady_guardian",
    label: "稳健铁卫",
    description: "防守和体能更高，进攻偏低。",
    defaultAppearance: {
      templateId: "steady_guardian",
      uniformColorId: "green",
    },
    initialAttributes: {
      attack: 9,
      defense: 16,
      technique: 10,
      stamina: 14,
      mentality: 11,
    },
  },
  {
    id: "midfield_brain",
    label: "中场大脑",
    description: "技术和心态更高，适合稳健成长。",
    defaultAppearance: {
      templateId: "midfield_brain",
      uniformColorId: "white",
    },
    initialAttributes: {
      attack: 11,
      defense: 10,
      technique: 16,
      stamina: 11,
      mentality: 13,
    },
  },
  {
    id: "endless_runner",
    label: "跑动机器",
    description: "体能突出，其他属性保持基础水平。",
    defaultAppearance: {
      templateId: "endless_runner",
      uniformColorId: "yellow",
    },
    initialAttributes: {
      attack: 11,
      defense: 11,
      technique: 10,
      stamina: 17,
      mentality: 11,
    },
  },
  {
    id: "calm_captain",
    label: "冷静队长",
    description: "心态突出，适合承载晋升叙事。",
    defaultAppearance: {
      templateId: "calm_captain",
      uniformColorId: "black",
    },
    initialAttributes: {
      attack: 11,
      defense: 12,
      technique: 11,
      stamina: 10,
      mentality: 17,
    },
  },
] as const satisfies readonly PlayerTemplate[];

export const PLAYER_TEMPLATE_IDS: readonly string[] = PLAYER_TEMPLATES.map(
  (template) => template.id,
);

export function getPlayerTemplate(
  templateId: PlayerTemplateId,
): PlayerTemplate | null {
  return PLAYER_TEMPLATES.find((template) => template.id === templateId) ?? null;
}

export function createInitialAttributes(templateId: PlayerTemplateId) {
  const template = getPlayerTemplate(templateId);

  if (!template) {
    return null;
  }

  return { ...template.initialAttributes };
}
