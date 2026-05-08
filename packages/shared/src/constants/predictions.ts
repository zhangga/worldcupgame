export const PREDICTION_LEVELS = ["L1", "L2", "L3", "SUPER"] as const;

export type PredictionLevel = (typeof PREDICTION_LEVELS)[number];

export const PREDICTION_LEVEL_LABELS: Record<PredictionLevel, string> = {
  L1: "胜平负",
  L2: "比分",
  L3: "事件",
  SUPER: "神预测",
};

export const PREDICTION_STATUSES = [
  "submitted",
  "locked",
  "settled",
  "void",
] as const;

export type PredictionStatus = (typeof PREDICTION_STATUSES)[number];

export const PREDICTION_SPECIAL_EVENTS = [
  "clean_sheet",
  "comeback",
  "penalty_awarded",
  "red_card",
  "late_goal",
  "no_special_event",
] as const;

export type PredictionSpecialEvent = (typeof PREDICTION_SPECIAL_EVENTS)[number];

export const DEFAULT_ENABLED_PREDICTION_SPECIAL_EVENTS = [
  "clean_sheet",
  "red_card",
  "late_goal",
] as const satisfies readonly PredictionSpecialEvent[];

export const FEATURE_FLAGGED_PREDICTION_SPECIAL_EVENTS = [
  "comeback",
  "penalty_awarded",
  "no_special_event",
] as const satisfies readonly PredictionSpecialEvent[];

export const PREDICTION_SCORE_MIN = 0;
export const PREDICTION_SCORE_MAX = 20;
