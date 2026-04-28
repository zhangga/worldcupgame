export const PLAYER_RANKS = [
  "training_camp",
  "reserve",
  "starter",
  "core",
  "legend",
  "king",
] as const;

export type PlayerRank = (typeof PLAYER_RANKS)[number];

export interface PlayerRankDefinition {
  rank: PlayerRank;
  label: string;
  minRankScore: number;
  minOverallAttributes: number;
}

export const PLAYER_RANK_DEFINITIONS: readonly PlayerRankDefinition[] = [
  {
    rank: "training_camp",
    label: "训练营",
    minRankScore: 0,
    minOverallAttributes: 0,
  },
  {
    rank: "reserve",
    label: "预备队",
    minRankScore: 300,
    minOverallAttributes: 80,
  },
  {
    rank: "starter",
    label: "主力",
    minRankScore: 800,
    minOverallAttributes: 120,
  },
  {
    rank: "core",
    label: "核心",
    minRankScore: 1600,
    minOverallAttributes: 170,
  },
  {
    rank: "legend",
    label: "传奇",
    minRankScore: 3000,
    minOverallAttributes: 230,
  },
  {
    rank: "king",
    label: "球王",
    minRankScore: 5000,
    minOverallAttributes: 300,
  },
] as const;

export const DEFAULT_PLAYER_RANK: PlayerRank = "training_camp";
