import type { PlayerCreateRequest } from "../../services/api/ApiTypes";
import {
  DEFAULT_EQUIPMENT_ID,
  DEFAULT_HAIR_ID,
  DEFAULT_TEMPLATE_ID,
  DEFAULT_UNIFORM_COLOR_ID,
  getEquipmentOption,
  getHairOption,
  getPlayerTemplateOption,
  getUniformColorOption,
} from "./OnboardingOptions";
import type { OnboardingValidationResult } from "./OnboardingValidation";
import { validateOnboardingDraft } from "./OnboardingValidation";

export interface OnboardingDraft {
  name: string;
  templateId: string;
  hairId: string;
  uniformColorId: string;
  countryCode: string;
  initialEquipmentId: string;
}

export const DEFAULT_ONBOARDING_DRAFT: OnboardingDraft = {
  name: "",
  templateId: DEFAULT_TEMPLATE_ID,
  hairId: DEFAULT_HAIR_ID,
  uniformColorId: DEFAULT_UNIFORM_COLOR_ID,
  countryCode: "CN",
  initialEquipmentId: DEFAULT_EQUIPMENT_ID,
};

export function createOnboardingDraft(
  patch: Partial<OnboardingDraft> = {},
): OnboardingDraft {
  return {
    ...DEFAULT_ONBOARDING_DRAFT,
    ...patch,
  };
}

export function createPlayerRequestFromDraft(
  draft: OnboardingDraft,
): PlayerCreateRequest {
  return {
    name: draft.name.trim(),
    templateId: draft.templateId,
    appearance: {
      hairId: draft.hairId,
      uniformColorId: draft.uniformColorId,
      countryCode: draft.countryCode,
    },
  };
}

export function validateDraftForSubmit(
  draft: OnboardingDraft,
): OnboardingValidationResult {
  return validateOnboardingDraft(draft);
}

export function getDraftSummary(draft: OnboardingDraft): string {
  const template = getPlayerTemplateOption(draft.templateId);
  const hair = getHairOption(draft.hairId);
  const color = getUniformColorOption(draft.uniformColorId);
  const equipment = getEquipmentOption(draft.initialEquipmentId);

  return [
    draft.name.trim() || "未命名新星",
    template?.label ?? draft.templateId,
    hair?.label ?? draft.hairId,
    color?.label ?? draft.uniformColorId,
    equipment?.label ?? draft.initialEquipmentId,
  ].join(" / ");
}
