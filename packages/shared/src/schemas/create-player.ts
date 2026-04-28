import { PLAYER_TEMPLATE_IDS } from "../rules/index.js";
import type { PlayerAppearance, PlayerTemplateId } from "../types/index.js";
import {
  failure,
  isRecord,
  isString,
  issue,
  success,
  type ValidationIssue,
  type ValidationResult,
} from "./common.js";

export interface CreatePlayerInput {
  name: string;
  templateId: PlayerTemplateId;
  appearance?: Partial<PlayerAppearance>;
}

const MIN_PLAYER_NAME_LENGTH = 2;
const MAX_PLAYER_NAME_LENGTH = 12;

export function validateCreatePlayerInput(
  input: unknown,
): ValidationResult<CreatePlayerInput> {
  const issues: ValidationIssue[] = [];

  if (!isRecord(input)) {
    return failure([
      issue("input", "REQUEST_INVALID", "input must be an object"),
    ]);
  }

  const rawName = input.name;
  const rawTemplateId = input.templateId;
  const rawAppearance = input.appearance;

  if (!isString(rawName)) {
    issues.push(issue("name", "PLAYER_NAME_INVALID", "name must be a string"));
  }

  const name = isString(rawName) ? rawName.trim() : "";
  const nameLength = Array.from(name).length;

  if (
    nameLength < MIN_PLAYER_NAME_LENGTH ||
    nameLength > MAX_PLAYER_NAME_LENGTH ||
    /[\r\n\t<>]/u.test(name)
  ) {
    issues.push(
      issue(
        "name",
        "PLAYER_NAME_INVALID",
        `name must be ${MIN_PLAYER_NAME_LENGTH}-${MAX_PLAYER_NAME_LENGTH} visible characters`,
      ),
    );
  }

  if (
    !isString(rawTemplateId) ||
    !PLAYER_TEMPLATE_IDS.includes(rawTemplateId)
  ) {
    issues.push(
      issue(
        "templateId",
        "PLAYER_TEMPLATE_INVALID",
        "templateId must reference a known player template",
      ),
    );
  }

  const output: CreatePlayerInput = {
    name,
    templateId: isString(rawTemplateId) ? rawTemplateId : "",
  };

  if (rawAppearance !== undefined) {
    if (!isRecord(rawAppearance)) {
      issues.push(
        issue("appearance", "REQUEST_INVALID", "appearance must be an object"),
      );
    } else {
      const appearance: Partial<PlayerAppearance> = {};

      if (isString(rawAppearance.hairId)) {
        appearance.hairId = rawAppearance.hairId.trim();
      }

      if (isString(rawAppearance.uniformColorId)) {
        appearance.uniformColorId = rawAppearance.uniformColorId.trim();
      }

      if (isString(rawAppearance.countryCode)) {
        appearance.countryCode = rawAppearance.countryCode.trim();
      }

      output.appearance = appearance;
    }
  }

  return issues.length > 0 ? failure(issues) : success(output);
}
