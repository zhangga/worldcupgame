export const MATCH_STATUSES = [
  "scheduled",
  "locked",
  "live",
  "finished",
  "settled",
  "cancelled",
  "postponed",
] as const;

export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const MATCH_STAGES = [
  "group",
  "round_of_32",
  "round_of_16",
  "quarter_final",
  "semi_final",
  "third_place",
  "final",
] as const;

export type MatchStage = (typeof MATCH_STAGES)[number];

export const MATCH_OUTCOMES = ["home_win", "draw", "away_win"] as const;

export type MatchOutcome = (typeof MATCH_OUTCOMES)[number];

export const TEAM_SIDES = ["home", "away"] as const;

export type TeamSide = (typeof TEAM_SIDES)[number];

export const LOCK_BEFORE_KICKOFF_MINUTES = 15;
