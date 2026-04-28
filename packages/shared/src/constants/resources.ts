export const RESOURCE_TYPES = [
  "training_point",
  "coin",
  "rank_score",
  "equipment_token",
] as const;

export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_LABELS: Record<ResourceType, string> = {
  training_point: "训练点",
  coin: "金币",
  rank_score: "段位积分",
  equipment_token: "装备券",
};
