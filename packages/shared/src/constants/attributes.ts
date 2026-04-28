export const PLAYER_ATTRIBUTE_NAMES = [
  "attack",
  "defense",
  "technique",
  "stamina",
  "mentality",
] as const;

export type PlayerAttributeName = (typeof PLAYER_ATTRIBUTE_NAMES)[number];

export const PLAYER_ATTRIBUTE_LABELS: Record<PlayerAttributeName, string> = {
  attack: "进攻",
  defense: "防守",
  technique: "技术",
  stamina: "体能",
  mentality: "心态",
};

export const PLAYER_ATTRIBUTE_MIN = 1;
export const PLAYER_ATTRIBUTE_MAX = 99;
export const PLAYER_INITIAL_ATTRIBUTE_FLOOR = 8;
export const PLAYER_INITIAL_ATTRIBUTE_CEILING = 18;
