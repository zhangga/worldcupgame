import type {
  MatchOutcome,
  PredictionSpecialEvent,
} from "../constants/index.js";
import type {
  PredictionPick,
  SettlementPredictionResult,
} from "../types/index.js";

export const DEFAULT_SETTLED_SPECIAL_EVENTS = [
  "clean_sheet",
  "red_card",
  "late_goal",
] as const satisfies readonly PredictionSpecialEvent[];

export type SettlementSpecialEventInput =
  | PredictionSpecialEvent
  | {
      type: string;
      side?: string;
      minute?: number;
      outcome?: string;
    };

export interface SettledMatchResultInput {
  outcome: MatchOutcome;
  homeScore: number;
  awayScore: number;
  specialEvents?: readonly SettlementSpecialEventInput[];
}

export interface EvaluatePredictionSettlementOptions {
  enabledSpecialEvents?: readonly PredictionSpecialEvent[];
}

export function evaluatePredictionSettlement(
  pick: PredictionPick,
  matchResult: SettledMatchResultInput,
  options: EvaluatePredictionSettlementOptions = {},
): SettlementPredictionResult {
  const enabledSpecialEvents =
    options.enabledSpecialEvents ?? DEFAULT_SETTLED_SPECIAL_EVENTS;

  if (pick.level === "L1") {
    return buildResult(pick.level, pick.outcome === matchResult.outcome, false);
  }

  const scoreMatches =
    pick.outcome === matchResult.outcome &&
    pick.homeScore === matchResult.homeScore &&
    pick.awayScore === matchResult.awayScore;

  if (pick.level === "L2") {
    return buildResult(
      pick.level,
      scoreMatches,
      scoreMatches,
      scoreMatches ? undefined : "exact_score_mismatch",
    );
  }

  if (!enabledSpecialEvents.includes(pick.specialEvent)) {
    return buildResult(
      pick.level,
      false,
      false,
      `${pick.specialEvent}_disabled`,
    );
  }

  const specialEvents = getSettledSpecialEventSet(matchResult);
  const eventMatches = specialEvents.has(pick.specialEvent);
  const correct = scoreMatches && eventMatches;

  return buildResult(
    pick.level,
    correct,
    correct,
    correct
      ? undefined
      : scoreMatches
        ? "special_event_mismatch"
        : "exact_score_mismatch",
  );
}

function buildResult(
  level: PredictionPick["level"],
  correct: boolean,
  perfect: boolean,
  reason?: string,
): SettlementPredictionResult {
  return {
    level,
    correct,
    perfect,
    ...(reason ? { reason } : {}),
  };
}

function getSettledSpecialEventSet(
  matchResult: SettledMatchResultInput,
): Set<PredictionSpecialEvent> {
  const events = new Set<PredictionSpecialEvent>();

  if (matchResult.homeScore === 0 || matchResult.awayScore === 0) {
    events.add("clean_sheet");
  }

  for (const item of matchResult.specialEvents ?? []) {
    const type = typeof item === "string" ? item : item.type;

    if (isPredictionSpecialEvent(type)) {
      events.add(type);
    }
  }

  return events;
}

function isPredictionSpecialEvent(
  value: string,
): value is PredictionSpecialEvent {
  return (
    value === "clean_sheet" ||
    value === "comeback" ||
    value === "penalty_awarded" ||
    value === "red_card" ||
    value === "late_goal" ||
    value === "no_special_event"
  );
}
