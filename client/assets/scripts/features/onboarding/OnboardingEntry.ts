export interface OnboardingDraft {
  name: string;
  templateId: string;
  hairId?: string;
  uniformColorId?: string;
  countryCode?: string;
}

export const DEFAULT_ONBOARDING_DRAFT: OnboardingDraft = {
  name: "",
  templateId: "balanced_rookie",
  hairId: "hair_default",
  uniformColorId: "uniform_green",
  countryCode: "CN",
};

export function createOnboardingDraft(
  patch: Partial<OnboardingDraft> = {},
): OnboardingDraft {
  return {
    ...DEFAULT_ONBOARDING_DRAFT,
    ...patch,
  };
}
