import {
  getEquipmentOption,
  getHairOption,
  getPlayerTemplateOption,
  getUniformColorOption,
} from "./OnboardingOptions";
import type { OnboardingDraft } from "./OnboardingEntry";

export type OnboardingValidationCode =
  | "PLAYER_NAME_INVALID"
  | "PLAYER_TEMPLATE_INVALID"
  | "PLAYER_APPEARANCE_INVALID";

export interface OnboardingValidationIssue {
  field:
    | "name"
    | "templateId"
    | "hairId"
    | "uniformColorId"
    | "countryCode"
    | "initialEquipmentId";
  code: OnboardingValidationCode;
  message: string;
}

export interface OnboardingValidationResult {
  ok: boolean;
  issues: OnboardingValidationIssue[];
}

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 12;

export function validateOnboardingDraft(
  draft: OnboardingDraft,
): OnboardingValidationResult {
  const issues: OnboardingValidationIssue[] = [];
  const name = draft.name.trim();
  const nameLength = Array.from(name).length;

  if (
    nameLength < MIN_NAME_LENGTH ||
    nameLength > MAX_NAME_LENGTH ||
    /[\r\n\t<>]/u.test(name)
  ) {
    issues.push({
      field: "name",
      code: "PLAYER_NAME_INVALID",
      message: "球员名需为 2-12 个可见字符，不能包含换行或尖括号。",
    });
  }

  if (!getPlayerTemplateOption(draft.templateId)) {
    issues.push({
      field: "templateId",
      code: "PLAYER_TEMPLATE_INVALID",
      message: "请选择一个有效球员模板。",
    });
  }

  if (!getHairOption(draft.hairId)) {
    issues.push({
      field: "hairId",
      code: "PLAYER_APPEARANCE_INVALID",
      message: "请选择一个有效发型。",
    });
  }

  if (!getUniformColorOption(draft.uniformColorId)) {
    issues.push({
      field: "uniformColorId",
      code: "PLAYER_APPEARANCE_INVALID",
      message: "请选择一个有效队服颜色。",
    });
  }

  if (!/^[A-Z]{2}$/.test(draft.countryCode)) {
    issues.push({
      field: "countryCode",
      code: "PLAYER_APPEARANCE_INVALID",
      message: "国家/地区使用两位大写代码。",
    });
  }

  if (!getEquipmentOption(draft.initialEquipmentId)) {
    issues.push({
      field: "initialEquipmentId",
      code: "PLAYER_APPEARANCE_INVALID",
      message: "请选择一个有效初始装备。",
    });
  }

  return {
    ok: issues.length === 0,
    issues,
  };
}

export function getFirstValidationMessage(
  result: OnboardingValidationResult,
): string {
  return result.issues[0]?.message ?? "";
}

