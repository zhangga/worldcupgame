import type {
  ApiClient,
} from "../../services/api/ApiClient";
import type {
  InventoryDto,
  PlayerDto,
} from "../../services/api/ApiTypes";
import {
  createPlayerRequestFromDraft,
  getDraftSummary,
  type OnboardingDraft,
} from "./OnboardingEntry";
import type { OnboardingState } from "./OnboardingStateMachine";
import {
  getFirstValidationMessage,
  validateOnboardingDraft,
} from "./OnboardingValidation";

export interface OnboardingViewModel {
  title: string;
  subtitle: string;
  primaryActionLabel: string;
  canSubmit: boolean;
  summary: string;
  errorMessage: string;
}

export interface SubmitOnboardingResult {
  ok: boolean;
  player?: PlayerDto;
  inventory?: InventoryDto;
  message?: string;
}

export function toOnboardingViewModel(
  state: OnboardingState,
): OnboardingViewModel {
  const validation = validateOnboardingDraft(state.draft);

  return {
    title: state.step === "home" ? "球员已创建" : "创建我的球员",
    subtitle:
      state.step === "submitting"
        ? "正在保存"
        : "选择一个模板，30 秒内就能开赛。",
    primaryActionLabel:
      state.step === "created" ? "进入主页" : state.step === "submitting" ? "保存中" : "创建球员",
    canSubmit: validation.ok && state.step !== "submitting",
    summary: getDraftSummary(state.draft),
    errorMessage: state.errorMessage || getFirstValidationMessage(validation),
  };
}

export async function submitOnboardingDraft(
  api: ApiClient,
  draft: OnboardingDraft,
): Promise<SubmitOnboardingResult> {
  const validation = validateOnboardingDraft(draft);

  if (!validation.ok) {
    return {
      ok: false,
      message: getFirstValidationMessage(validation),
    };
  }

  const response = await api.player.create(createPlayerRequestFromDraft(draft));

  if (!response.ok || !response.data) {
    return {
      ok: false,
      message: response.message || "创建球员失败",
    };
  }

  return {
    ok: true,
    player: response.data.player,
    inventory: response.data.inventory,
  };
}
