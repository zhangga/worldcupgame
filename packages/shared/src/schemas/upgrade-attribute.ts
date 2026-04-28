import {
  PLAYER_ATTRIBUTE_MAX,
  PLAYER_ATTRIBUTE_NAMES,
  type PlayerAttributeName,
} from "../constants/index.js";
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

export interface UpgradeAttributeInput {
  playerId: string;
  attribute: PlayerAttributeName;
  levels: number;
}

export function validateUpgradeAttributeInput(
  input: unknown,
): ValidationResult<UpgradeAttributeInput> {
  const issues: ValidationIssue[] = [];

  if (!isRecord(input)) {
    return failure([
      issue("input", "REQUEST_INVALID", "input must be an object"),
    ]);
  }

  const rawPlayerId = input.playerId;
  const rawAttribute = input.attribute;
  const rawLevels = input.levels ?? 1;

  if (!isString(rawPlayerId) || rawPlayerId.trim().length === 0) {
    issues.push(
      issue("playerId", "REQUEST_INVALID", "playerId must be a string"),
    );
  }

  if (!isOneOf(rawAttribute, PLAYER_ATTRIBUTE_NAMES)) {
    issues.push(
      issue("attribute", "ATTRIBUTE_INVALID", "attribute is invalid"),
    );
  }

  if (!isIntegerInRange(rawLevels, 1, PLAYER_ATTRIBUTE_MAX)) {
    issues.push(issue("levels", "ATTRIBUTE_INVALID", "levels must be 1-99"));
  }

  return issues.length > 0
    ? failure(issues)
    : success({
        playerId: isString(rawPlayerId) ? rawPlayerId.trim() : "",
        attribute: isOneOf(rawAttribute, PLAYER_ATTRIBUTE_NAMES)
          ? rawAttribute
          : "attack",
        levels: Number(rawLevels),
      });
}
