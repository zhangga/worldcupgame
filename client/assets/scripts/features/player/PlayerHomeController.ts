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
  formatPlayerProfile,
  type PlayerInventoryViewModel,
  toPlayerInventoryViewModel,
} from "./PlayerViewModel";
import {
  PLAYER_PROMOTION_PLACEHOLDER_EVENT,
  ResourceAllocationController,
  type PlayerUpgradeResultViewModel,
} from "./ResourceAllocationController";
import type { PlayerUpgradeResponse } from "../../services/api/ApiTypes";

const { ccclass, property } = _decorator;

const PORTRAIT_SAFE_WIDTH = 640;
const PORTRAIT_SECTION_WIDTH = 640;
const PORTRAIT_PANEL_WIDTH = 310;
const PORTRAIT_BUTTON_HEIGHT = 48;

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
      this.inventoryLabel.string = formatCompactPlayerInventoryDisplay(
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
      this.profileLabel = this.createLabel(
        "PlayerProfileLabel",
        "",
        0,
        505,
        18,
        PORTRAIT_SAFE_WIDTH,
        this.node,
        92,
      );
    }

    if (!this.resourceLabel) {
      this.resourceLabel = this.createLabel(
        "PlayerResourceLabel",
        "",
        0,
        425,
        18,
        PORTRAIT_SAFE_WIDTH,
        this.node,
        44,
      );
    }

    if (!this.inventoryLabel) {
      this.inventoryLabel = this.createLabel(
        "PlayerInventoryLabel",
        "",
        0,
        350,
        16,
        PORTRAIT_SAFE_WIDTH,
        this.node,
        84,
      );
    }

    if (this.fallbackUiCreated) {
      return;
    }

    this.createButton("OpenMatchCenterButton", "回赛程", -235, 585, () => {
      this.openMatchCenter();
    }, this.node, 150, PORTRAIT_BUTTON_HEIGHT, 16);

    const settlementRoot = this.createChildRoot(
      "SettlementClaimRoot",
      0,
      185,
      PORTRAIT_SECTION_WIDTH,
      260,
    );
    const settlementController =
      settlementRoot.addComponent(SettlementClaimController);
    settlementController.summaryLabel = this.createLabel(
      "SettlementSummaryLabel",
      "",
      0,
      78,
      17,
      PORTRAIT_SECTION_WIDTH,
      settlementRoot,
      44,
    );
    settlementController.rewardListLabel = this.createLabel(
      "SettlementRewardListLabel",
      "",
      0,
      28,
      15,
      PORTRAIT_SECTION_WIDTH,
      settlementRoot,
      62,
    );
    settlementController.resultLabel = this.createLabel(
      "SettlementResultLabel",
      "",
      0,
      -30,
      15,
      PORTRAIT_SECTION_WIDTH,
      settlementRoot,
      34,
    );
    settlementController.errorLabel = this.createLabel(
      "SettlementErrorLabel",
      "",
      0,
      -64,
      14,
      PORTRAIT_SECTION_WIDTH,
      settlementRoot,
      32,
    );
    this.createButton("RefreshRewardsButton", "刷新奖励", -95, -104, () => {
      this.refreshRewards();
    }, settlementRoot, 150, PORTRAIT_BUTTON_HEIGHT, 16);
    this.createButton("ClaimFirstRewardButton", "领取奖励", 95, -104, () => {
      this.claimFirstReward();
    }, settlementRoot, 150, PORTRAIT_BUTTON_HEIGHT, 16);
    this.settlementClaimController = settlementController;

    const allocationRoot = this.createChildRoot(
      "ResourceAllocationRoot",
      0,
      -80,
      PORTRAIT_SECTION_WIDTH,
      330,
    );
    const allocationController =
      allocationRoot.addComponent(ResourceAllocationController);
    allocationController.summaryLabel = this.createLabel(
      "ResourceAllocationSummaryLabel",
      "",
      0,
      86,
      14,
      PORTRAIT_SECTION_WIDTH,
      allocationRoot,
      104,
    );
    allocationController.resultLabel = this.createLabel(
      "ResourceAllocationResultLabel",
      "",
      0,
      15,
      14,
      PORTRAIT_SECTION_WIDTH,
      allocationRoot,
      34,
    );
    allocationController.errorLabel = this.createLabel(
      "ResourceAllocationErrorLabel",
      "",
      0,
      -24,
      14,
      PORTRAIT_SECTION_WIDTH,
      allocationRoot,
      34,
    );
    this.createButton("UpgradeAttackButton", "进攻+1", -210, -78, () => {
      allocationController.upgradeAttack();
    }, allocationRoot, 130, PORTRAIT_BUTTON_HEIGHT, 15);
    this.createButton("UpgradeDefenseButton", "防守+1", 0, -78, () => {
      allocationController.upgradeDefense();
    }, allocationRoot, 130, PORTRAIT_BUTTON_HEIGHT, 15);
    this.createButton("UpgradeTechniqueButton", "技术+1", 210, -78, () => {
      allocationController.upgradeTechnique();
    }, allocationRoot, 130, PORTRAIT_BUTTON_HEIGHT, 15);
    this.createButton("UpgradeStaminaButton", "体能+1", -105, -138, () => {
      allocationController.upgradeStamina();
    }, allocationRoot, 150, PORTRAIT_BUTTON_HEIGHT, 15);
    this.createButton("UpgradeMentalityButton", "心态+1", 105, -138, () => {
      allocationController.upgradeMentality();
    }, allocationRoot, 150, PORTRAIT_BUTTON_HEIGHT, 15);
    this.resourceAllocationController = allocationController;

    this.fallbackUiCreated = true;
  }

  private createChildRoot(
    name: string,
    x: number,
    y: number,
    width = 720,
    height = 220,
  ): Node {
    const child = new Node(name);
    child.parent = this.node;
    child.setPosition(new Vec3(x, y, 0));
    child.addComponent(UITransform).setContentSize(width, height);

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
    height = 58,
  ): Label {
    const labelNode = new Node(name);
    labelNode.parent = parent;
    labelNode.setPosition(new Vec3(x, y, 0));
    labelNode.addComponent(UITransform).setContentSize(width, height);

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
    width = 128,
    height = 40,
    fontSize = 16,
  ): void {
    const buttonNode = new Node(name);
    buttonNode.parent = parent;
    buttonNode.setPosition(new Vec3(x, y, 0));
    buttonNode.addComponent(UITransform).setContentSize(width, height);
    buttonNode.addComponent(Button);
    buttonNode.on(Button.EventType.CLICK, onClick, this);

    const label = buttonNode.addComponent(Label);
    label.string = value;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 6;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
  }
}

function formatCompactPlayerInventoryDisplay(
  viewModel: PlayerInventoryViewModel,
): string {
  if (!viewModel.hasPlayer) {
    return viewModel.emptyText;
  }

  const equipmentText =
    viewModel.equipmentItems.length > 0
      ? viewModel.equipmentItems
          .map((item) => `${item.slotLabel}:${item.label}`)
          .join(" / ")
      : "装备占位";

  return [
    `外观 ${viewModel.hairLabel} / ${viewModel.uniformColorLabel} ${viewModel.uniformColorHex}`,
    `装备 ${equipmentText} · ${viewModel.equipmentTokenText}`,
  ].join("\n");
}
