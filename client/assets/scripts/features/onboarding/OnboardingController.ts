import {
  _decorator,
  Button,
  Component,
  EditBox,
  Label,
  Node,
  UITransform,
  Vec3,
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
import {
  trackOnboardingStart,
  trackPlayerCreated,
  type OnboardingTelemetryTracker,
} from "./OnboardingTelemetry";

const { ccclass, property } = _decorator;

const PORTRAIT_SAFE_WIDTH = 640;
const PORTRAIT_PRIMARY_BUTTON_WIDTH = 300;
const PORTRAIT_PRIMARY_BUTTON_HEIGHT = 64;

export interface OnboardingCompletedPayload {
  player: PlayerDto;
  inventory?: InventoryDto;
}

export interface OnboardingRuntime {
  api: ApiClient;
  onCompleted?: (payload: OnboardingCompletedPayload) => void;
  telemetry?: OnboardingTelemetryTracker;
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

  private primaryActionLabel: Label | null = null;

  private primaryActionButton: Button | null = null;

  private fallbackUiCreated = false;

  private state: OnboardingState = createInitialOnboardingState({
    name: "小夏",
  });

  private api: ApiClient | null = null;

  private telemetry: OnboardingTelemetryTracker | undefined;

  private onCompleted: ((payload: OnboardingCompletedPayload) => void) | null =
    null;

  private onboardingStartTracked = false;

  protected onLoad(): void {
    this.dispatch({ type: "START_EDITING" });
  }

  protected onEnable(): void {
    this.trackOnboardingStartOnce();
  }

  public configure(runtime: OnboardingRuntime): void {
    this.api = runtime.api;
    this.onCompleted = runtime.onCompleted ?? null;
    this.telemetry = runtime.telemetry;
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
    void trackPlayerCreated(result.player, this.telemetry);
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

  private trackOnboardingStartOnce(): void {
    if (this.onboardingStartTracked) {
      return;
    }

    this.onboardingStartTracked = true;
    void trackOnboardingStart(this.telemetry);
  }

  private render(): void {
    this.ensureFallbackUi();

    const viewModel = toOnboardingViewModel(this.state);

    if (this.titleLabel) {
      this.titleLabel.string = `夏日足球杯\n${viewModel.title}`;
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

    if (this.primaryActionLabel) {
      this.primaryActionLabel.string = viewModel.primaryActionLabel;
    }

    if (this.primaryActionButton) {
      this.primaryActionButton.interactable = viewModel.canSubmit;
    }
  }

  private ensureFallbackUi(): void {
    if (!this.titleLabel) {
      this.titleLabel = this.createLabel(
        "OnboardingTitleLabel",
        "",
        0,
        470,
        28,
        PORTRAIT_SAFE_WIDTH,
        108,
      );
    }

    if (!this.subtitleLabel) {
      this.subtitleLabel = this.createLabel(
        "OnboardingSubtitleLabel",
        "",
        0,
        345,
        20,
        PORTRAIT_SAFE_WIDTH,
        88,
      );
    }

    if (!this.summaryLabel) {
      this.summaryLabel = this.createLabel(
        "OnboardingSummaryLabel",
        "",
        0,
        150,
        20,
        PORTRAIT_SAFE_WIDTH,
        230,
      );
    }

    if (!this.errorLabel) {
      this.errorLabel = this.createLabel(
        "OnboardingErrorLabel",
        "",
        0,
        -260,
        18,
        PORTRAIT_SAFE_WIDTH,
        72,
      );
    }

    if (this.fallbackUiCreated) {
      return;
    }

    const primary = this.createButton("CreatePlayerButton", "创建球员", 0, -480, () => {
      void this.submit();
    });
    this.primaryActionButton = primary.button;
    this.primaryActionLabel = primary.label;
    this.fallbackUiCreated = true;
  }

  private createLabel(
    name: string,
    value: string,
    x: number,
    y: number,
    fontSize: number,
    width: number,
    height = 72,
  ): Label {
    const labelNode = new Node(name);
    labelNode.parent = this.node;
    labelNode.setPosition(new Vec3(x, y, 0));
    labelNode.addComponent(UITransform).setContentSize(width, height);

    const label = labelNode.addComponent(Label);
    label.string = value;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 6;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;

    return label;
  }

  private createButton(
    name: string,
    value: string,
    x: number,
    y: number,
    onClick: () => void,
  ): { button: Button; label: Label } {
    const buttonNode = new Node(name);
    buttonNode.parent = this.node;
    buttonNode.setPosition(new Vec3(x, y, 0));
    buttonNode
      .addComponent(UITransform)
      .setContentSize(PORTRAIT_PRIMARY_BUTTON_WIDTH, PORTRAIT_PRIMARY_BUTTON_HEIGHT);

    const button = buttonNode.addComponent(Button);
    buttonNode.on(Button.EventType.CLICK, onClick, this);

    const label = buttonNode.addComponent(Label);
    label.string = value;
    label.fontSize = 22;
    label.lineHeight = 30;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;

    return {
      button,
      label,
    };
  }
}
