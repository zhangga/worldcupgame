import {
  _decorator,
  Button,
  Component,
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
import { SettlementClaimController } from "../settlement/SettlementClaimController";
import {
  formatPlayerInventoryDisplay,
  formatPlayerProfile,
  toPlayerInventoryViewModel,
} from "./PlayerViewModel";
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

  @property(Label)
  public inventoryLabel: Label | null = null;

  @property(ResourceAllocationController)
  public resourceAllocationController: ResourceAllocationController | null = null;

  @property(SettlementClaimController)
  public settlementClaimController: SettlementClaimController | null = null;

  private api: ApiClient | null = null;

  private onOpenMatchCenter: (() => void) | null = null;

  private state: PlayerHomeState = {};

  private fallbackUiCreated = false;

  public configure(runtime: PlayerHomeRuntime): void {
    this.api = runtime.api;
    this.onOpenMatchCenter = runtime.onOpenMatchCenter ?? null;
    this.ensureFallbackUi();
    this.configureResourceAllocationController();
    this.configureSettlementClaimController();
  }

  public setPlayer(player: PlayerDto): void {
    this.setState({
      ...this.state,
      player,
    });
  }

  public setState(state: PlayerHomeState): void {
    const previousPlayerId = this.state.player?.id;
    this.state = state;
    this.render();

    if (state.player?.id && state.player.id !== previousPlayerId) {
      this.settlementClaimController?.refreshRewards();
    }
  }

  public openMatchCenter(): void {
    this.onOpenMatchCenter?.();
  }

  public refreshRewards(): void {
    this.settlementClaimController?.refreshRewards();
  }

  public claimFirstReward(): void {
    this.settlementClaimController?.claimFirstPendingReward();
  }

  protected start(): void {
    this.render();
  }

  private render(): void {
    this.ensureFallbackUi();
    this.resolveResourceAllocationController();
    this.resolveSettlementClaimController();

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

    if (this.inventoryLabel) {
      this.inventoryLabel.string = formatPlayerInventoryDisplay(
        toPlayerInventoryViewModel(this.state.player, this.state.inventory),
      );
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

  private configureSettlementClaimController(): void {
    if (!this.api) {
      return;
    }

    this.resolveSettlementClaimController();
    this.settlementClaimController?.configure({
      api: this.api,
      onInventoryUpdated: (inventory) => this.applyClaimedInventory(inventory),
      onOpenResourceAllocation: () => this.showResourceAllocationEntry(),
    });
    this.settlementClaimController?.refreshRewards();
  }

  private resolveResourceAllocationController(): void {
    this.resourceAllocationController =
      this.resourceAllocationController ??
      this.node.getComponentInChildren(ResourceAllocationController) ??
      null;
  }

  private resolveSettlementClaimController(): void {
    this.settlementClaimController =
      this.settlementClaimController ??
      this.node.getComponentInChildren(SettlementClaimController) ??
      null;
  }

  private applyClaimedInventory(inventory: InventoryDto): void {
    this.state = {
      ...this.state,
      inventory,
    };
    this.render();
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

  private showResourceAllocationEntry(): void {
    this.resourceAllocationController?.setState({
      player: this.state.player,
      inventory: this.state.inventory,
    });
  }

  private ensureFallbackUi(): void {
    if (!this.profileLabel) {
      this.profileLabel = this.createLabel("PlayerProfileLabel", "", 0, 96, 18, 680);
    }

    if (!this.resourceLabel) {
      this.resourceLabel = this.createLabel("PlayerResourceLabel", "", 0, 32, 18, 680);
    }

    if (!this.inventoryLabel) {
      this.inventoryLabel = this.createLabel(
        "PlayerInventoryLabel",
        "",
        0,
        -44,
        16,
        680,
      );
      this.inventoryLabel.node.getComponent(UITransform)?.setContentSize(680, 92);
    }

    if (this.fallbackUiCreated) {
      return;
    }

    const settlementRoot = this.createChildRoot("SettlementClaimRoot", 0, -160);
    const settlementController =
      settlementRoot.addComponent(SettlementClaimController);
    settlementController.summaryLabel = this.createLabel(
      "SettlementSummaryLabel",
      "",
      0,
      36,
      18,
      680,
      settlementRoot,
    );
    settlementController.rewardListLabel = this.createLabel(
      "SettlementRewardListLabel",
      "",
      0,
      -18,
      16,
      680,
      settlementRoot,
    );
    settlementController.resultLabel = this.createLabel(
      "SettlementResultLabel",
      "",
      0,
      -86,
      16,
      680,
      settlementRoot,
    );
    settlementController.errorLabel = this.createLabel(
      "SettlementErrorLabel",
      "",
      0,
      -122,
      16,
      680,
      settlementRoot,
    );
    this.createButton("RefreshRewardsButton", "刷新奖励", -110, -164, () => {
      this.refreshRewards();
    }, settlementRoot);
    this.createButton("ClaimFirstRewardButton", "领取奖励", 110, -164, () => {
      this.claimFirstReward();
    }, settlementRoot);
    this.settlementClaimController = settlementController;

    const allocationRoot = this.createChildRoot("ResourceAllocationRoot", 0, -370);
    const allocationController =
      allocationRoot.addComponent(ResourceAllocationController);
    allocationController.summaryLabel = this.createLabel(
      "ResourceAllocationSummaryLabel",
      "",
      0,
      26,
      15,
      700,
      allocationRoot,
    );
    allocationController.resultLabel = this.createLabel(
      "ResourceAllocationResultLabel",
      "",
      0,
      -102,
      15,
      680,
      allocationRoot,
    );
    allocationController.errorLabel = this.createLabel(
      "ResourceAllocationErrorLabel",
      "",
      0,
      -136,
      15,
      680,
      allocationRoot,
    );
    this.createButton("UpgradeAttackButton", "进攻+1", -280, -178, () => {
      allocationController.upgradeAttack();
    }, allocationRoot);
    this.createButton("UpgradeDefenseButton", "防守+1", -140, -178, () => {
      allocationController.upgradeDefense();
    }, allocationRoot);
    this.createButton("UpgradeTechniqueButton", "技术+1", 0, -178, () => {
      allocationController.upgradeTechnique();
    }, allocationRoot);
    this.createButton("UpgradeStaminaButton", "体能+1", 140, -178, () => {
      allocationController.upgradeStamina();
    }, allocationRoot);
    this.createButton("UpgradeMentalityButton", "心态+1", 280, -178, () => {
      allocationController.upgradeMentality();
    }, allocationRoot);
    this.resourceAllocationController = allocationController;

    this.fallbackUiCreated = true;
  }

  private createChildRoot(name: string, x: number, y: number): Node {
    const child = new Node(name);
    child.parent = this.node;
    child.setPosition(new Vec3(x, y, 0));
    child.addComponent(UITransform).setContentSize(720, 220);

    return child;
  }

  private createLabel(
    name: string,
    value: string,
    x: number,
    y: number,
    fontSize: number,
    width: number,
    parent: Node = this.node,
  ): Label {
    const labelNode = new Node(name);
    labelNode.parent = parent;
    labelNode.setPosition(new Vec3(x, y, 0));
    labelNode.addComponent(UITransform).setContentSize(width, 58);

    const label = labelNode.addComponent(Label);
    label.string = value;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 5;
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
    parent: Node = this.node,
  ): void {
    const buttonNode = new Node(name);
    buttonNode.parent = parent;
    buttonNode.setPosition(new Vec3(x, y, 0));
    buttonNode.addComponent(UITransform).setContentSize(128, 40);
    buttonNode.addComponent(Button);
    buttonNode.on(Button.EventType.CLICK, onClick, this);

    const label = buttonNode.addComponent(Label);
    label.string = value;
    label.fontSize = 16;
    label.lineHeight = 22;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
  }
}
