import {
  _decorator,
  Button,
  Component,
  EditBox,
  Label,
  Node,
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
  getEquipmentOption,
  getHairOption,
  getPlayerTemplateOption,
  getUniformColorOption,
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
import {
  createGameButton,
  createGameCard,
  createGameChip,
  createGameLabel,
  createPlayerAvatarPlaceholder,
  paintRoundRect,
  type GameButtonBinding,
} from "../../ui/GameUiFactory";
import {
  colorFromHex,
  GAME_UI_DIMENSIONS,
  GAME_UI_TYPOGRAPHY,
} from "../../ui/GameUiTheme";
import { playPressFeedback } from "../../ui/GameUiMotion";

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

  private templateSelectorLabel: Label | null = null;

  private hairSelectorLabel: Label | null = null;

  private uniformSelectorLabel: Label | null = null;

  private equipmentSelectorLabel: Label | null = null;

  private uniformSwatch: Node | null = null;

  private avatarRoot: Node | null = null;

  private templateBadgeLabel: Label | null = null;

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

    this.renderSelectorLabels();
  }

  private ensureFallbackUi(): void {
    if (!this.titleLabel) {
      this.titleLabel = this.createLabel(
        "OnboardingTitleLabel",
        "",
        0,
        542,
        GAME_UI_TYPOGRAPHY.brand,
        PORTRAIT_SAFE_WIDTH,
        72,
      );
    }

    if (!this.subtitleLabel) {
      this.subtitleLabel = this.createLabel(
        "OnboardingSubtitleLabel",
        "",
        0,
        490,
        GAME_UI_TYPOGRAPHY.body,
        PORTRAIT_SAFE_WIDTH,
        56,
      );
    }

    if (!this.summaryLabel) {
      this.summaryLabel = this.createLabel(
        "OnboardingSummaryLabel",
        "",
        108,
        228,
        GAME_UI_TYPOGRAPHY.body,
        390,
        190,
      );
    }

    if (!this.errorLabel) {
      this.errorLabel = this.createLabel(
        "OnboardingErrorLabel",
        "",
        0,
        -390,
        GAME_UI_TYPOGRAPHY.small,
        PORTRAIT_SAFE_WIDTH,
        72,
      );
    }

    if (this.fallbackUiCreated) {
      return;
    }

    const heroCard = createGameCard({
      name: "OnboardingHeroCard",
      parent: this.node,
      x: 0,
      y: 205,
      width: 640,
      height: 300,
      fill: "card",
      stroke: "white",
      alpha: 238,
      shadow: true,
    });
    heroCard.setSiblingIndex(0);
    this.avatarRoot = createPlayerAvatarPlaceholder({
      name: "OnboardingPlayerAvatar",
      parent: this.node,
      x: -205,
      y: 215,
      width: 160,
      height: 210,
      uniformColor: getUniformColorOption(this.state.draft.uniformColorId)?.hex,
    });
    createGameLabel({
      name: "OnboardingJerseyNumberLabel",
      parent: this.avatarRoot,
      text: "10",
      x: 0,
      y: -44,
      width: 64,
      height: 34,
      fontSize: GAME_UI_TYPOGRAPHY.section,
      color: "white",
    });
    this.uniformSwatch = createGameCard({
      name: "OnboardingUniformSwatch",
      parent: this.node,
      x: -205,
      y: 68,
      width: 112,
      height: 34,
      fill: getUniformColorOption(this.state.draft.uniformColorId)?.hex ?? "#16a34a",
      stroke: "white",
      alpha: 245,
      shadow: true,
    });
    this.templateBadgeLabel = createGameChip({
      name: "OnboardingTemplateBadge",
      parent: this.node,
      text: "均衡新星",
      x: 116,
      y: 334,
      width: 190,
      height: 38,
      fill: "navy",
      color: "white",
    });
    createGameChip({
      name: "OnboardingRoleChip",
      parent: this.node,
      text: "30 秒开赛",
      x: 258,
      y: 334,
      width: 118,
      height: 38,
      fill: "orange",
      color: "white",
    });
    const selectorCard = createGameCard({
      name: "OnboardingSelectorCard",
      parent: this.node,
      x: 0,
      y: -150,
      width: 640,
      height: 370,
      fill: "cardGreen",
      stroke: "white",
      alpha: 228,
      shadow: true,
    });
    selectorCard.setSiblingIndex(0);
    this.templateSelectorLabel = this.createButton(
      "SelectTemplateButton",
      "模板",
      -160,
      -30,
      () => this.selectNextTemplate(),
      280,
      54,
      16,
      "secondary",
    ).label;
    this.hairSelectorLabel = this.createButton(
      "SelectHairButton",
      "发型",
      160,
      -30,
      () => this.selectNextHair(),
      280,
      54,
      16,
      "secondary",
    ).label;
    this.uniformSelectorLabel = this.createButton(
      "SelectUniformColorButton",
      "队服",
      -160,
      -105,
      () => this.selectNextUniformColor(),
      280,
      54,
      16,
      "accent",
    ).label;
    this.equipmentSelectorLabel = this.createButton(
      "SelectEquipmentButton",
      "装备",
      160,
      -105,
      () => this.selectNextEquipment(),
      280,
      54,
      16,
      "secondary",
    ).label;

    const primary = this.createButton("CreatePlayerButton", "创建球员", 0, -500, () => {
      void this.submit();
    }, PORTRAIT_PRIMARY_BUTTON_WIDTH, PORTRAIT_PRIMARY_BUTTON_HEIGHT, 20, "primary");
    this.primaryActionButton = primary.button;
    this.primaryActionLabel = primary.label;
    this.fallbackUiCreated = true;
    this.renderSelectorLabels();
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
    return createGameLabel({
      name,
      parent: this.node,
      text: value,
      x,
      y,
      width,
      height,
      fontSize,
      color: "ink",
    });
  }

  private createButton(
    name: string,
    value: string,
    x: number,
    y: number,
    onClick: () => void,
    width = PORTRAIT_PRIMARY_BUTTON_WIDTH,
    height = PORTRAIT_PRIMARY_BUTTON_HEIGHT,
    fontSize = 22,
    variant: "primary" | "secondary" | "accent" | "danger" | "ghost" = "primary",
  ): GameButtonBinding {
    const binding = createGameButton({
      name,
      parent: this.node,
      label: value,
      x,
      y,
      width,
      height: Math.max(height, GAME_UI_DIMENSIONS.touchTargetMin),
      fontSize,
      variant,
      target: this,
      onClick: () => {
        playPressFeedback(binding.node);
        onClick();
      },
    });

    return binding;
  }

  private renderSelectorLabels(): void {
    const draft = this.state.draft;
    const template = getPlayerTemplateOption(draft.templateId);
    const hair = getHairOption(draft.hairId);
    const uniform = getUniformColorOption(draft.uniformColorId);
    const equipment = getEquipmentOption(draft.initialEquipmentId);

    if (this.templateSelectorLabel) {
      this.templateSelectorLabel.string = `模板 ${template?.label ?? draft.templateId}`;
    }

    if (this.hairSelectorLabel) {
      this.hairSelectorLabel.string = `发型 ${hair?.label ?? draft.hairId}`;
    }

    if (this.uniformSelectorLabel) {
      this.uniformSelectorLabel.string = `队服 ${uniform?.label ?? draft.uniformColorId}`;
    }

    if (this.equipmentSelectorLabel) {
      this.equipmentSelectorLabel.string = `装备 ${equipment?.label ?? draft.initialEquipmentId}`;
    }

    if (this.uniformSwatch) {
      paintRoundRect(this.uniformSwatch, {
        width: 112,
        height: 34,
        radius: 8,
        fill: colorFromHex(uniform?.hex ?? "#16a34a", 245),
        stroke: colorFromHex("#ffffff", 190),
        lineWidth: 2,
        shadow: true,
      });
    }

    const avatarBody = this.avatarRoot?.getChildByName(
      "OnboardingPlayerAvatarBody",
    );

    if (avatarBody) {
      paintRoundRect(avatarBody, {
        width: 77,
        height: 80,
        radius: 8,
        fill: colorFromHex(uniform?.hex ?? "#16a34a"),
      });
    }

    if (this.templateBadgeLabel) {
      this.templateBadgeLabel.string = template?.label ?? draft.templateId;
    }
  }
}
