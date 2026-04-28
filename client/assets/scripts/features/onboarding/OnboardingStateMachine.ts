import type { PlayerDto } from "../../services/api/ApiTypes";
import {
  createOnboardingDraft,
  type OnboardingDraft,
} from "./OnboardingEntry";
import type { OnboardingValidationIssue } from "./OnboardingValidation";

export type OnboardingStep =
  | "not_created"
  | "editing"
  | "submitting"
  | "created"
  | "home";

export interface OnboardingState {
  step: OnboardingStep;
  draft: OnboardingDraft;
  player?: PlayerDto;
  issues: OnboardingValidationIssue[];
  errorMessage?: string;
}

export type OnboardingEvent =
  | { type: "START_EDITING" }
  | { type: "PATCH_DRAFT"; patch: Partial<OnboardingDraft> }
  | { type: "SUBMIT_STARTED" }
  | { type: "SUBMIT_FAILED"; message: string; issues?: OnboardingValidationIssue[] }
  | { type: "SUBMIT_SUCCEEDED"; player: PlayerDto }
  | { type: "ENTER_HOME" }
  | { type: "RESET" };

export function createInitialOnboardingState(
  draft: Partial<OnboardingDraft> = {},
): OnboardingState {
  return {
    step: "not_created",
    draft: createOnboardingDraft(draft),
    issues: [],
  };
}

export function reduceOnboardingState(
  state: OnboardingState,
  event: OnboardingEvent,
): OnboardingState {
  if (event.type === "RESET") {
    return createInitialOnboardingState();
  }

  if (event.type === "START_EDITING") {
    return {
      ...state,
      step: "editing",
      errorMessage: undefined,
      issues: [],
    };
  }

  if (event.type === "PATCH_DRAFT") {
    return {
      ...state,
      step: state.step === "not_created" ? "editing" : state.step,
      draft: {
        ...state.draft,
        ...event.patch,
      },
      errorMessage: undefined,
      issues: [],
    };
  }

  if (event.type === "SUBMIT_STARTED") {
    return {
      ...state,
      step: "submitting",
      errorMessage: undefined,
      issues: [],
    };
  }

  if (event.type === "SUBMIT_FAILED") {
    return {
      ...state,
      step: "editing",
      errorMessage: event.message,
      issues: event.issues ?? [],
    };
  }

  if (event.type === "SUBMIT_SUCCEEDED") {
    return {
      ...state,
      step: "created",
      player: event.player,
      errorMessage: undefined,
      issues: [],
    };
  }

  if (event.type === "ENTER_HOME") {
    return {
      ...state,
      step: "home",
    };
  }

  return state;
}

