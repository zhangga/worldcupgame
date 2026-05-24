import { _decorator, Component, Label } from "cc";
import type { ApiClient } from "../../services/api/ApiClient";
import type {
  InventoryDto,
  PlayerAttributeName,
  PlayerDto,
  PlayerUpgradeResponse,
} from "../../services/api/ApiTypes";
import {
  PLAYER_PROMOTION_EVENT,
  toPlayerUpgradeResultViewModel,
  toResourceAllocationViewModel,
  type PlayerUpgradeResultViewModel,
} from "./ResourceAllocationViewModel";
import {
  trackAttributeUpgraded,
  type PlayerTelemetryTracker,
} from "./PlayerTelemetry";
import { CORE_UI_STATE_COPY } from "../../ui/GameUiState";

const { ccclass, property } = _decorator;

export {
  PLAYER_PROMOTION_EVENT,
  toPromotionMomentViewModel,
  type PlayerUpgradeResultViewModel,
} from "./ResourceAllocationViewModel";

export interface ResourceAllocationRuntime {
  api: ApiClient;
  onUpdated?: (payload: PlayerUpgradeResponse) => void;
  onPromotionEvent?: (payload: PlayerUpgradeResultViewModel) => void;
  telemetry?: PlayerTelemetryTracker;
}

export interface ResourceAllocationState {
  player?: PlayerDto;
  inventory?: InventoryDto;
}

@ccclass("ResourceAllocationController")
export class ResourceAllocationController extends Component {
  @property(Label)
  public summaryLabel: Label | null = null;

  @property(Label)
  public resultLabel: Label | null = null;

  @property(Label)
  public errorLabel: Label | null = null;

  private api: ApiClient | null = null;

  private onUpdated: ((payload: PlayerUpgradeResponse) => void) | null = null;

  private onPromotionEvent:
    | ((payload: PlayerUpgradeResultViewModel) => void)
    | null = null;

  private telemetry: PlayerTelemetryTracker | undefined;

  private state: ResourceAllocationState = {};

  private busy = false;

  private resultMessage = "";

  private errorMessage = "";

  public configure(runtime: ResourceAllocationRuntime): void {
    this.api = runtime.api;
    this.onUpdated = runtime.onUpdated ?? null;
    this.onPromotionEvent = runtime.onPromotionEvent ?? null;
    this.telemetry = runtime.telemetry;
  }

  public setState(state: ResourceAllocationState): void {
    this.state = state;
    this.render();
  }

  public upgradeAttack(): void {
    void this.upgrade("attack");
  }

  public upgradeDefense(): void {
    void this.upgrade("defense");
  }

  public upgradeTechnique(): void {
    void this.upgrade("technique");
  }

  public upgradeStamina(): void {
    void this.upgrade("stamina");
  }

  public upgradeMentality(): void {
    void this.upgrade("mentality");
  }

  protected start(): void {
    this.render();
  }

  private async upgrade(attribute: PlayerAttributeName): Promise<void> {
    if (this.busy) {
      return;
    }

    if (!this.api) {
      this.setError(CORE_UI_STATE_COPY.resourceAllocation.error);
      return;
    }

    const player = this.state.player;

    if (!player) {
      this.setError(CORE_UI_STATE_COPY.resourceAllocation.empty);
      return;
    }

    this.busy = true;
    this.errorMessage = "";
    this.resultMessage = CORE_UI_STATE_COPY.resourceAllocation.loading;
    this.render();

    const response = await this.api.player.upgrade({
      playerId: player.id,
      attribute,
      levels: 1,
    });

    this.busy = false;

    if (!response.ok || !response.data) {
      this.resultMessage = "";
      this.setError(getUpgradeErrorMessage(response.errorCode, response.message));
      return;
    }

    this.state = {
      player: response.data.player,
      inventory: response.data.inventory,
    };
    const resultViewModel = toPlayerUpgradeResultViewModel(response.data);
    this.resultMessage = formatUpgradeResult(resultViewModel);
    this.errorMessage = "";
    void trackAttributeUpgraded(
      response.data,
      attribute,
      response.requestId,
      this.telemetry,
    );
    this.onUpdated?.(response.data);

    if (resultViewModel.promoted) {
      this.node.emit(PLAYER_PROMOTION_EVENT, resultViewModel);
      this.onPromotionEvent?.(resultViewModel);
    }

    this.render();
  }

  private setError(message: string): void {
    this.errorMessage = message;
    this.render();
  }

  private render(): void {
    const viewModel = toResourceAllocationViewModel(
      this.state.player,
      this.state.inventory,
    );

    if (this.summaryLabel) {
      this.summaryLabel.string = viewModel.hasPlayer
        ? [
            `${viewModel.playerName} · ${viewModel.rankLabel} · 段位分 ${viewModel.rankScore} · 可用训练点 ${viewModel.trainingPoints}`,
            viewModel.attributes
              .slice(0, 3)
              .map(formatAttributeSummary)
              .join(" / "),
            viewModel.attributes
              .slice(3)
              .map(formatAttributeSummary)
              .join(" / "),
          ].join("\n")
        : CORE_UI_STATE_COPY.resourceAllocation.empty;
    }

    if (this.resultLabel) {
      this.resultLabel.string = this.resultMessage;
    }

    if (this.errorLabel) {
      this.errorLabel.string = this.errorMessage;
    }
  }
}

function formatAttributeSummary(
  attribute: ReturnType<typeof toResourceAllocationViewModel>["attributes"][number],
): string {
  return `${attribute.label}${attribute.value}->${attribute.nextValue} ${attribute.upgradeCost}点 ${attribute.actionLabel}`;
}

function getUpgradeErrorMessage(
  errorCode?: string,
  fallbackMessage?: string,
): string {
  if (errorCode === "INSUFFICIENT_RESOURCE") {
    return CORE_UI_STATE_COPY.resourceAllocation.disabled;
  }

  if (errorCode === "ATTRIBUTE_INVALID") {
    return "属性不符合规则";
  }

  if (errorCode === "PLAYER_NOT_FOUND") {
    return "球员不存在";
  }

  if (errorCode === "PLAYER_STATE_INVALID") {
    return fallbackMessage || "球员状态异常，请稍后再试";
  }

  return fallbackMessage || CORE_UI_STATE_COPY.resourceAllocation.error;
}

function formatUpgradeResult(result: PlayerUpgradeResultViewModel): string {
  const baseText = `${result.changedAttributesText}，消耗 ${result.spentTrainingPoints} 训练点`;

  if (!result.promoted) {
    return baseText;
  }

  return `${baseText}\n段位晋升 ${result.oldRankLabel} -> ${result.newRankLabel}`;
}
