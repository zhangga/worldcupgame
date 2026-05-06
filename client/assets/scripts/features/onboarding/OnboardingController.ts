import {
  _decorator,
  Component,
  EditBox,
  Label,
} from "cc";
import type { ApiClient } from "../../services/api/ApiClient";
import type {
  InventoryDto,
  PlayerDto,
} from "../../services/api/ApiTypes";
import {
  HAIR_OPTIONS,
  INITIAL_EQUIPMENT_OPTIONS,
  PLAYER_TEMPLATE_OPTIONS,
  UNIFORM_COLOR_OPTIONS,
} from "./OnboardingOptions";
import {
  createInitialOnboardingState,
  reduceOnboardingState,
  type OnboardingState,
} from "./OnboardingStateMachine";
import {
  submitOnboardingDraft,
  toOnboardingViewModel,
} from "./OnboardingPresenter";

const { ccclass, property } = _decorator;

export interface OnboardingCompletedPayload {
  player: PlayerDto;
  inventory?: InventoryDto;
}

export interface OnboardingRuntime {
  api: ApiClient;
  onCompleted?: (payload: OnboardingCompletedPayload) => void;
}

@ccclass("OnboardingController")
export class OnboardingController extends Component {
  @property(Label)
  public titleLabel: Label | null = null;

  @property(Label)
  public subtitleLabel: Label | null = null;

  @property(Label)
  public summaryLabel: Label | null = null;

  @property(Label)
  public errorLabel: Label | null = null;

  @property(EditBox)
  public nameInput: EditBox | null = null;

  private state: OnboardingState = createInitialOnboardingState({
    name: "小夏",
  });

  private api: ApiClient | null = null;

  private onCompleted: ((payload: OnboardingCompletedPayload) => void) | null =
    null;

  protected onLoad(): void {
    this.dispatch({ type: "START_EDITING" });
  }

  public configure(runtime: OnboardingRuntime): void {
    this.api = runtime.api;
    this.onCompleted = runtime.onCompleted ?? null;
  }

  public setNameFromInput(): void {
    this.dispatch({
      type: "PATCH_DRAFT",
      patch: {
        name: this.nameInput?.string ?? "",
      },
    });
  }

  public selectNextTemplate(): void {
    const current = PLAYER_TEMPLATE_OPTIONS.findIndex(
      (option) => option.id === this.state.draft.templateId,
    );
    const next = PLAYER_TEMPLATE_OPTIONS[(current + 1) % PLAYER_TEMPLATE_OPTIONS.length];
    this.dispatch({
      type: "PATCH_DRAFT",
      patch: {
        templateId: next.id,
      },
    });
  }

  public selectNextHair(): void {
    const current = HAIR_OPTIONS.findIndex(
      (option) => option.id === this.state.draft.hairId,
    );
    const next = HAIR_OPTIONS[(current + 1) % HAIR_OPTIONS.length];
    this.dispatch({
      type: "PATCH_DRAFT",
      patch: {
        hairId: next.id,
      },
    });
  }

  public selectNextUniformColor(): void {
    const current = UNIFORM_COLOR_OPTIONS.findIndex(
      (option) => option.id === this.state.draft.uniformColorId,
    );
    const next =
      UNIFORM_COLOR_OPTIONS[(current + 1) % UNIFORM_COLOR_OPTIONS.length];
    this.dispatch({
      type: "PATCH_DRAFT",
      patch: {
        uniformColorId: next.id,
      },
    });
  }

  public selectNextEquipment(): void {
    const current = INITIAL_EQUIPMENT_OPTIONS.findIndex(
      (option) => option.id === this.state.draft.initialEquipmentId,
    );
    const next =
      INITIAL_EQUIPMENT_OPTIONS[(current + 1) % INITIAL_EQUIPMENT_OPTIONS.length];
    this.dispatch({
      type: "PATCH_DRAFT",
      patch: {
        initialEquipmentId: next.id,
      },
    });
  }

  public async submit(): Promise<void> {
    if (!this.api) {
      this.dispatch({
        type: "SUBMIT_FAILED",
        message: "启动中，请稍后再试",
      });
      return;
    }

    this.dispatch({ type: "SUBMIT_STARTED" });

    const result = await submitOnboardingDraft(this.api, this.state.draft);

    if (!result.ok || !result.player) {
      this.dispatch({
        type: "SUBMIT_FAILED",
        message: result.message || "创建球员失败",
      });
      return;
    }

    this.dispatch({
      type: "SUBMIT_SUCCEEDED",
      player: result.player,
    });
    this.dispatch({ type: "ENTER_HOME" });
    this.onCompleted?.({
      player: result.player,
      inventory: result.inventory,
    });
  }

  private dispatch(event: Parameters<typeof reduceOnboardingState>[1]): void {
    this.state = reduceOnboardingState(this.state, event);
    this.render();
  }

  private render(): void {
    const viewModel = toOnboardingViewModel(this.state);

    if (this.titleLabel) {
      this.titleLabel.string = viewModel.title;
    }

    if (this.subtitleLabel) {
      this.subtitleLabel.string = viewModel.subtitle;
    }

    if (this.summaryLabel) {
      this.summaryLabel.string = viewModel.summary;
    }

    if (this.errorLabel) {
      this.errorLabel.string = viewModel.errorMessage;
    }
  }
}
