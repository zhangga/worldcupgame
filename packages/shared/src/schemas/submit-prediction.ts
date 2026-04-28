import {
  MATCH_OUTCOMES,
  PREDICTION_LEVELS,
  PREDICTION_SPECIAL_EVENTS,
  type MatchOutcome,
  type PredictionLevel,
  type PredictionSpecialEvent,
} from "../constants/index.js";
import type { PredictionPick } from "../types/index.js";
import {
  failure,
  isIntegerInRange,
  isOneOf,
  isRecord,
  isString,
  issue,
  success,
  type ValidationIssue,
  type ValidationResult,
} from "./common.js";

export interface SubmitPredictionInput {
  matchId: string;
  playerId: string;
  level: PredictionLevel;
  pick: PredictionPick;
}

export function validateSubmitPredictionInput(
  input: unknown,
): ValidationResult<SubmitPredictionInput> {
  const issues: ValidationIssue[] = [];

  if (!isRecord(input)) {
    return failure([
      issue("input", "REQUEST_INVALID", "input must be an object"),
    ]);
  }

  const matchId = readRequiredString(input.matchId, "matchId", issues);
  const playerId = readRequiredString(input.playerId, "playerId", issues);
  const rawLevel = input.level;

  if (!isOneOf(rawLevel, PREDICTION_LEVELS)) {
    issues.push(
      issue("level", "PREDICTION_INVALID", "level must be L1, L2, L3, or SUPER"),
    );
  }

  const level = isOneOf(rawLevel, PREDICTION_LEVELS) ? rawLevel : "L1";
  const pick = validatePick(input.pick, level, issues);

  return issues.length > 0
    ? failure(issues)
    : success({
        matchId,
        playerId,
        level,
        pick,
      });
}

function readRequiredString(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): string {
  if (!isString(value) || value.trim().length === 0) {
    issues.push(issue(path, "REQUEST_INVALID", `${path} must be a string`));
    return "";
  }

  return value.trim();
}

function validatePick(
  value: unknown,
  level: PredictionLevel,
  issues: ValidationIssue[],
): PredictionPick {
  if (!isRecord(value)) {
    issues.push(issue("pick", "PREDICTION_INVALID", "pick must be an object"));
    return {
      level: "L1",
      outcome: "draw",
    };
  }

  if (value.level !== level) {
    issues.push(
      issue("pick.level", "PREDICTION_INVALID", "pick.level must match level"),
    );
  }

  const outcome = readOutcome(value.outcome, issues);

  if (level === "L1") {
    return {
      level,
      outcome,
    };
  }

  const homeScore = readScore(value.homeScore, "pick.homeScore", issues);
  const awayScore = readScore(value.awayScore, "pick.awayScore", issues);

  if (level === "L2") {
    return {
      level,
      outcome,
      homeScore,
      awayScore,
    };
  }

  const specialEvent = readSpecialEvent(value.specialEvent, issues);

  if (level === "L3") {
    return {
      level,
      outcome,
      homeScore,
      awayScore,
      specialEvent,
    };
  }

  const pick = {
    level,
    outcome,
    homeScore,
    awayScore,
    specialEvent,
  };

  if (isString(value.confidenceTag) && value.confidenceTag.trim().length > 0) {
    return {
      ...pick,
      confidenceTag: value.confidenceTag.trim(),
    };
  }

  return pick;
}

function readOutcome(
  value: unknown,
  issues: ValidationIssue[],
): MatchOutcome {
  if (!isOneOf(value, MATCH_OUTCOMES)) {
    issues.push(
      issue("pick.outcome", "PREDICTION_INVALID", "outcome is invalid"),
    );
    return "draw";
  }

  return value;
}

function readSpecialEvent(
  value: unknown,
  issues: ValidationIssue[],
): PredictionSpecialEvent {
  if (!isOneOf(value, PREDICTION_SPECIAL_EVENTS)) {
    issues.push(
      issue(
        "pick.specialEvent",
        "PREDICTION_INVALID",
        "specialEvent is invalid",
      ),
    );
    return "no_special_event";
  }

  return value;
}

function readScore(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): number {
  if (!isIntegerInRange(value, 0, 20)) {
    issues.push(issue(path, "PREDICTION_INVALID", `${path} must be 0-20`));
    return 0;
  }

  return value;
}
