import type { PlayerAttributeMap } from "../../services/api/ApiTypes";

export interface PlayerTemplateOption {
  id: string;
  label: string;
  role: "forward" | "midfielder" | "defender" | "goalkeeper" | "runner" | "captain";
  description: string;
  initialAttributes: PlayerAttributeMap;
}

export interface HairOption {
  id: string;
  label: string;
}

export interface UniformColorOption {
  id: string;
  label: string;
  hex: string;
}

export interface InitialEquipmentOption {
  id: string;
  label: string;
  slot: "boots" | "guard" | "gloves";
  description: string;
}

export const PLAYER_TEMPLATE_OPTIONS: readonly PlayerTemplateOption[] = [
  {
    id: "balanced_rookie",
    label: "均衡新星",
    role: "midfielder",
    description: "五项平均，适合第一次游玩的默认选择。",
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
    role: "forward",
    description: "进攻更突出，适合喜欢进球叙事的玩家。",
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
    role: "defender",
    description: "防守更突出，适合稳扎稳打的成长路线。",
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
    role: "midfielder",
    description: "技术和心态更高，适合组织核心想象。",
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
    role: "runner",
    description: "体能突出，适合热血跑动风格。",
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
    role: "captain",
    description: "心态突出，适合承载晋升和队长叙事。",
    initialAttributes: {
      attack: 11,
      defense: 12,
      technique: 11,
      stamina: 10,
      mentality: 17,
    },
  },
] as const;

export const HAIR_OPTIONS: readonly HairOption[] = [
  { id: "hair_short", label: "清爽短发" },
  { id: "hair_curl", label: "活力卷发" },
  { id: "hair_buzz", label: "利落寸头" },
  { id: "hair_side", label: "侧分发型" },
  { id: "hair_tail", label: "运动发带" },
  { id: "hair_default", label: "默认发型" },
] as const;

export const UNIFORM_COLOR_OPTIONS: readonly UniformColorOption[] = [
  { id: "uniform_blue", label: "海湾蓝", hex: "#2563eb" },
  { id: "uniform_red", label: "热血红", hex: "#dc2626" },
  { id: "uniform_green", label: "草地绿", hex: "#16a34a" },
  { id: "uniform_white", label: "主场白", hex: "#f8fafc" },
  { id: "uniform_black", label: "夜赛黑", hex: "#111827" },
  { id: "uniform_yellow", label: "阳光黄", hex: "#facc15" },
  { id: "uniform_orange", label: "活力橙", hex: "#f97316" },
  { id: "uniform_purple", label: "星光紫", hex: "#7c3aed" },
  { id: "uniform_teal", label: "清风青", hex: "#0f766e" },
  { id: "uniform_sky", label: "天空蓝", hex: "#38bdf8" },
  { id: "uniform_pink", label: "冲刺粉", hex: "#ec4899" },
  { id: "uniform_gray", label: "训练灰", hex: "#64748b" },
] as const;

export const INITIAL_EQUIPMENT_OPTIONS: readonly InitialEquipmentOption[] = [
  {
    id: "boots_basic",
    label: "基础球鞋",
    slot: "boots",
    description: "默认装备，占位展示，不影响阶段 0B 数值。",
  },
  {
    id: "guard_basic",
    label: "训练护腿板",
    slot: "guard",
    description: "防护装备，占位展示，不影响阶段 0B 数值。",
  },
  {
    id: "gloves_basic",
    label: "练习手套",
    slot: "gloves",
    description: "守门装备，占位展示，不影响阶段 0B 数值。",
  },
] as const;

export const DEFAULT_TEMPLATE_ID = "balanced_rookie";
export const DEFAULT_HAIR_ID = "hair_default";
export const DEFAULT_UNIFORM_COLOR_ID = "uniform_green";
export const DEFAULT_EQUIPMENT_ID = "boots_basic";

export function getPlayerTemplateOption(
  templateId: string,
): PlayerTemplateOption | undefined {
  return PLAYER_TEMPLATE_OPTIONS.find((option) => option.id === templateId);
}

export function getHairOption(hairId: string): HairOption | undefined {
  return HAIR_OPTIONS.find((option) => option.id === hairId);
}

export function getUniformColorOption(
  uniformColorId: string,
): UniformColorOption | undefined {
  return UNIFORM_COLOR_OPTIONS.find((option) => option.id === uniformColorId);
}

export function getEquipmentOption(
  equipmentId: string,
): InitialEquipmentOption | undefined {
  return INITIAL_EQUIPMENT_OPTIONS.find((option) => option.id === equipmentId);
}

