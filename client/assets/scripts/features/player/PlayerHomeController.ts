import { _decorator, Component, Label } from "cc";
import type { ApiClient } from "../../services/api/ApiClient";
import type {
  InventoryDto,
  PlayerDto,
} from "../../services/api/ApiTypes";
import { formatPlayerProfile } from "./PlayerViewModel";
import {
  PLAYER_PROMOTION_PLACEHOLDER_EVENT,
  ResourceAllocationController,
  type PlayerUpgradeResultViewModel,
} from "./ResourceAllocationController";
import type { PlayerUpgradeResponse } from "../../services/api/ApiTypes";

const { ccclass, property } = _decorator;

export interface PlayerHomeRuntime {
  api: ApiClient;
  onOpenMatchCenter?: () => void;
}

export interface PlayerHomeState {
  player?: PlayerDto;
  inventory?: InventoryDto;
}

@ccclass("PlayerHomeController")
export class PlayerHomeController extends Component {
  @property(Label)
  public profileLabel: Label | null = null;

  @property(Label)
  public resourceLabel: Label | null = null;

  @property(ResourceAllocationController)
  public resourceAllocationController: ResourceAllocationController | null = null;

  private api: ApiClient | null = null;

  private onOpenMatchCenter: (() => void) | null = null;

  private state: PlayerHomeState = {};

  public configure(runtime: PlayerHomeRuntime): void {
    this.api = runtime.api;
    this.onOpenMatchCenter = runtime.onOpenMatchCenter ?? null;
    this.configureResourceAllocationController();
  }

  public setPlayer(player: PlayerDto): void {
    this.setState({
      ...this.state,
      player,
    });
  }

  public setState(state: PlayerHomeState): void {
    this.state = state;
    this.render();
  }

  public openMatchCenter(): void {
    this.onOpenMatchCenter?.();
  }

  protected start(): void {
    this.render();
  }

  private render(): void {
    this.resolveResourceAllocationController();

    if (this.profileLabel) {
      this.profileLabel.string = this.state.player
        ? formatPlayerProfile(this.state.player)
        : "还没有创建球员";
    }

    if (this.resourceLabel) {
      const trainingPoint =
        this.state.inventory?.balances.training_point ?? 0;
      this.resourceLabel.string = `训练点 ${trainingPoint}`;
    }

    this.resourceAllocationController?.setState({
      player: this.state.player,
      inventory: this.state.inventory,
    });
  }

  private configureResourceAllocationController(): void {
    if (!this.api) {
      return;
    }

    this.resolveResourceAllocationController();
    this.resourceAllocationController?.configure({
      api: this.api,
      onUpdated: (payload) => this.applyUpgradeResult(payload),
      onPromotionEvent: (payload) => this.emitPromotionPlaceholder(payload),
    });
  }

  private resolveResourceAllocationController(): void {
    this.resourceAllocationController =
      this.resourceAllocationController ??
      this.node.getComponentInChildren(ResourceAllocationController) ??
      null;
  }

  private applyUpgradeResult(payload: PlayerUpgradeResponse): void {
    this.state = {
      ...this.state,
      player: payload.player,
      inventory: payload.inventory,
    };
    this.render();
  }

  private emitPromotionPlaceholder(
    payload: PlayerUpgradeResultViewModel,
  ): void {
    this.node.emit(PLAYER_PROMOTION_PLACEHOLDER_EVENT, payload);
  }
}
