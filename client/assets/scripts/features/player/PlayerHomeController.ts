import {
  _decorator,
  Component,
  Label,
  Node,
  UITransform,
  Vec3,
} from "cc";
import type { ApiClient } from "../../services/api/ApiClient";
import type {
  InventoryDto,
  PlayerAttributeName,
  PlayerDto,
  PlayerRank,
} from "../../services/api/ApiTypes";
import { SettlementClaimController } from "../settlement/SettlementClaimController";
import {
  toPlayerProfileViewModel,
  toPlayerInventoryViewModel,
} from "./PlayerViewModel";
import {
  PLAYER_PROMOTION_EVENT,
  toPromotionMomentViewModel,
  ResourceAllocationController,
  type PlayerUpgradeResultViewModel,
} from "./ResourceAllocationController";
import type { PlayerUpgradeResponse } from "../../services/api/ApiTypes";
import {
  createCompactAttributeMeter,
  createEquipmentChip,
  createGameButton,
  createGameCard,
  createGameChip,
  createGameLabel,
  createPitchPanel,
  createPlayerCardFrame,
  createPlayerAvatarPlaceholder,
  createRankShield,
  paintRankShield,
  paintRoundRect,
  type GameButtonBinding,
  type GameCompactMeterBinding,
} from "../../ui/GameUiFactory";
import {
  colorFromHex,
  GAME_UI_DIMENSIONS,
  GAME_UI_TYPOGRAPHY,
  gameColor,
  type GameUiColorName,
} from "../../ui/GameUiTheme";
import { CORE_UI_STATE_COPY } from "../../ui/GameUiState";
import { playPressFeedback, playRewardHighlight } from "../../ui/GameUiMotion";

const { ccclass, property } = _decorator;

const PORTRAIT_SECTION_WIDTH = 640;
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

  private playerAvatarRoot: Node | null = null;

  private playerOverallLabel: Label | null = null;

  private jerseyNumberLabel: Label | null = null;

  private rankShieldNode: Node | null = null;

  private rankBadgeLabel: Label | null = null;

  private rankScoreBadgeLabel: Label | null = null;

  private promotionMomentLabel: Label | null = null;

  private readonly equipmentChipLabels: Label[] = [];

  private readonly attributeBars: Partial<
    Record<PlayerAttributeName, GameCompactMeterBinding>
  > = {};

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
        ? this.state.player.name
        : CORE_UI_STATE_COPY.playerHome.empty;
    }

    if (this.resourceLabel) {
      const trainingPoint =
        this.state.inventory?.balances.training_point ?? 0;
      this.resourceLabel.string = `训练点 ${trainingPoint}`;
    }

    if (this.inventoryLabel) {
      this.inventoryLabel.string = "装备";
    }

    if (this.jerseyNumberLabel) {
      this.jerseyNumberLabel.string = this.getJerseyNumber(this.state.player);
    }

    if (this.rankBadgeLabel) {
      this.rankBadgeLabel.string = this.state.player
        ? toPlayerProfileViewModel(this.state.player).rankLabel
        : "未建队";
    }

    if (this.rankScoreBadgeLabel) {
      this.rankScoreBadgeLabel.string = this.state.player
        ? `段位分 ${this.state.player.rankScore}`
        : "段位分 0";
    }

    if (this.rankShieldNode) {
      paintRankShield(this.rankShieldNode, {
        width: 58,
        height: 68,
        fill: gameColor(this.getRankColorName(this.state.player?.rank), 245),
        stroke: gameColor("white", 220),
        lineWidth: 2,
      });
    }

    if (this.playerOverallLabel) {
      this.playerOverallLabel.string = this.state.player
        ? `综合\n${this.getOverallScore(this.state.player)}`
        : "综合\n0";
    }

    this.resourceAllocationController?.setState({
      player: this.state.player,
      inventory: this.state.inventory,
    });
    this.renderAttributeBars();
    this.renderAvatarUniform();
    this.renderEquipmentChips();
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
    this.showPromotionMoment(payload);
    this.node.emit(PLAYER_PROMOTION_EVENT, payload);
  }

  private showPromotionMoment(payload: PlayerUpgradeResultViewModel): void {
    const moment = toPromotionMomentViewModel(payload);

    if (!this.promotionMomentLabel || !moment.visible) {
      return;
    }

    this.promotionMomentLabel.string = `${moment.headline}  ${moment.bodyText}\n${moment.detailText}`;
    this.promotionMomentLabel.node.active = true;
    playRewardHighlight(this.promotionMomentLabel.node);
  }

  private showResourceAllocationEntry(): void {
    this.resourceAllocationController?.setState({
      player: this.state.player,
      inventory: this.state.inventory,
    });
  }

  private ensureFallbackUi(): void {
    if (this.fallbackUiCreated) {
      return;
    }

    createGameLabel({
      name: "PlayerHomeTitleLabel",
      parent: this.node,
      text: "我的主角",
      x: 0,
      y: 584,
      width: 260,
      height: 48,
      fontSize: GAME_UI_TYPOGRAPHY.title,
      color: "white",
    });
    this.resourceLabel = this.resourceLabel ?? createGameChip({
      name: "TrainingPointWallet",
      parent: this.node,
      text: "训练点 0",
      x: 230,
      y: 584,
      width: 168,
      height: 38,
      fill: "cardSurfaceDark",
      stroke: "highlightGold",
      color: "highlightGold",
      fontSize: GAME_UI_TYPOGRAPHY.small,
    });
    this.createButton("OpenMatchCenterButton", "回赛程", -254, 584, () => {
      this.openMatchCenter();
    }, this.node, 132, PORTRAIT_BUTTON_HEIGHT, 15, "secondary");

    const heroCard = createPitchPanel({
      name: "PlayerHeroCard",
      parent: this.node,
      x: 0,
      y: 406,
      width: 640,
      height: 284,
      intensity: "deep",
    });
    heroCard.setSiblingIndex(0);
    createGameLabel({
      name: "PlayerHeroEyebrow",
      parent: heroCard,
      text: "单主角球员 · 夏日训练场",
      x: -206,
      y: 116,
      width: 210,
      height: 26,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "cyan",
    });

    const playerCard = createPlayerCardFrame({
      name: "PlayerCardFrame",
      parent: heroCard,
      x: 0,
      y: -10,
      width: 204,
      height: 246,
      accent: "cyan",
    });
    this.playerAvatarRoot = createPlayerAvatarPlaceholder({
      name: "PlayerHomeAvatar",
      parent: playerCard,
      x: 0,
      y: 24,
      width: 116,
      height: 152,
      uniformColor: this.getUniformColorHex(),
    });
    this.jerseyNumberLabel = createGameLabel({
      name: "PlayerHomeJerseyNumberLabel",
      parent: this.playerAvatarRoot,
      text: "7",
      x: 0,
      y: -30,
      width: 64,
      height: 32,
      fontSize: GAME_UI_TYPOGRAPHY.section,
      color: "white",
    });
    this.profileLabel = this.profileLabel ?? createGameLabel({
      name: "PlayerProfileLabel",
      parent: playerCard,
      text: "等待创建",
      x: 0,
      y: -84,
      width: 154,
      height: 30,
      fontSize: GAME_UI_TYPOGRAPHY.body,
      color: "white",
    });
    this.playerOverallLabel = createGameLabel({
      name: "PlayerOverallLabel",
      parent: playerCard,
      text: "综合\n0",
      x: -66,
      y: 86,
      width: 58,
      height: 52,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "highlightGold",
    });
    const rankShield = createRankShield({
      name: "PlayerRankBadge",
      parent: playerCard,
      text: "训练营",
      x: 66,
      y: 84,
      width: 58,
      height: 68,
      fill: "rankTraining",
      color: "white",
      fontSize: GAME_UI_TYPOGRAPHY.chip,
    });
    this.rankShieldNode = rankShield.node;
    this.rankBadgeLabel = rankShield.label;
    this.rankScoreBadgeLabel = createGameChip({
      name: "PlayerRankScoreBadge",
      parent: heroCard,
      text: "段位分 0",
      x: 218,
      y: 76,
      width: 126,
      height: 34,
      fill: "cardSurfaceDark",
      stroke: "cyan",
      color: "cyan",
      fontSize: GAME_UI_TYPOGRAPHY.chip,
    });
    this.promotionMomentLabel = createGameLabel({
      name: "PromotionMomentBannerLabel",
      parent: heroCard,
      text: "",
      x: 0,
      y: -118,
      width: 360,
      height: 42,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "highlightGold",
    });
    this.promotionMomentLabel.node.active = false;

    const allocationRoot = this.createChildRoot(
      "ResourceAllocationRoot",
      0,
      112,
      PORTRAIT_SECTION_WIDTH,
      286,
    );
    createGameCard({
      name: "ResourceAllocationCard",
      parent: allocationRoot,
      x: 0,
      y: 0,
      width: 630,
      height: 276,
      fill: "cardSurfaceDark",
      stroke: "cyan",
      alpha: 238,
      strokeAlpha: 120,
      shadow: true,
    });
    createGameLabel({
      name: "ResourceAllocationTitleLabel",
      parent: allocationRoot,
      text: "训练成长",
      x: -238,
      y: 112,
      width: 132,
      height: 34,
      fontSize: GAME_UI_TYPOGRAPHY.section,
      color: "white",
    });
    const allocationController =
      allocationRoot.addComponent(ResourceAllocationController);
    allocationController.summaryLabel = createGameLabel({
      name: "ResourceAllocationSummaryLabel",
      parent: allocationRoot,
      text: "",
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "white",
    });
    allocationController.summaryLabel.node.active = false;
    allocationController.resultLabel = createGameLabel({
      name: "ResourceAllocationResultLabel",
      parent: allocationRoot,
      text: "",
      x: 120,
      y: 112,
      width: 360,
      height: 28,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "highlightGold",
    });
    allocationController.errorLabel = createGameLabel({
      name: "ResourceAllocationErrorLabel",
      parent: allocationRoot,
      text: "",
      x: 120,
      y: 112,
      width: 360,
      height: 28,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "danger",
    });
    this.createAttributeBars(allocationRoot);
    this.createButton("UpgradeAttackButton", "进攻+1", 240, 58, () => {
      allocationController.upgradeAttack();
    }, allocationRoot, 112, 44, 13, "primary");
    this.createButton("UpgradeDefenseButton", "防守+1", 240, 14, () => {
      allocationController.upgradeDefense();
    }, allocationRoot, 112, 44, 13, "primary");
    this.createButton("UpgradeTechniqueButton", "技术+1", 240, -30, () => {
      allocationController.upgradeTechnique();
    }, allocationRoot, 112, 44, 13, "primary");
    this.createButton("UpgradeStaminaButton", "体能+1", 240, -74, () => {
      allocationController.upgradeStamina();
    }, allocationRoot, 112, 44, 13, "secondary");
    this.createButton("UpgradeMentalityButton", "心态+1", 240, -118, () => {
      allocationController.upgradeMentality();
    }, allocationRoot, 112, 44, 13, "secondary");
    this.resourceAllocationController = allocationController;

    const settlementRoot = this.createChildRoot(
      "SettlementClaimRoot",
      0,
      -100,
      PORTRAIT_SECTION_WIDTH,
      118,
    );
    createGameCard({
      name: "SettlementClaimCard",
      parent: settlementRoot,
      x: 0,
      y: 0,
      width: 630,
      height: 110,
      fill: "card",
      stroke: "highlightGold",
      alpha: 238,
      strokeAlpha: 155,
      shadow: true,
    });
    createGameLabel({
      name: "SettlementClaimTitleLabel",
      parent: settlementRoot,
      text: "赛果奖励",
      x: -242,
      y: 32,
      width: 120,
      height: 32,
      fontSize: GAME_UI_TYPOGRAPHY.section,
      color: "primaryDark",
    });
    const settlementController =
      settlementRoot.addComponent(SettlementClaimController);
    settlementController.summaryLabel = createGameLabel({
      name: "SettlementSummaryLabel",
      parent: settlementRoot,
      text: "",
      x: -48,
      y: 36,
      width: 360,
      height: 26,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "ink",
      horizontalAlign: Label.HorizontalAlign.LEFT,
    });
    settlementController.rewardListLabel = createGameLabel({
      name: "SettlementRewardListLabel",
      parent: settlementRoot,
      text: "",
      x: -48,
      y: 4,
      width: 360,
      height: 48,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "muted",
      horizontalAlign: Label.HorizontalAlign.LEFT,
    });
    settlementController.resultLabel = createGameLabel({
      name: "SettlementResultLabel",
      parent: settlementRoot,
      text: "",
      x: -48,
      y: -34,
      width: 360,
      height: 24,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "accentDark",
      horizontalAlign: Label.HorizontalAlign.LEFT,
    });
    settlementController.errorLabel = createGameLabel({
      name: "SettlementErrorLabel",
      parent: settlementRoot,
      text: "",
      x: -48,
      y: -54,
      width: 360,
      height: 22,
      fontSize: GAME_UI_TYPOGRAPHY.chip,
      color: "danger",
      horizontalAlign: Label.HorizontalAlign.LEFT,
    });
    this.createButton("RefreshRewardsButton", "刷新", 245, 22, () => {
      this.refreshRewards();
    }, settlementRoot, 104, PORTRAIT_BUTTON_HEIGHT, 14, "secondary");
    this.createButton("ClaimFirstRewardButton", "领取", 245, -34, () => {
      if (settlementController.resultLabel?.node) {
        playRewardHighlight(settlementController.resultLabel.node);
      }
      this.claimFirstReward();
    }, settlementRoot, 104, PORTRAIT_BUTTON_HEIGHT, 14, "accent");
    this.settlementClaimController = settlementController;

    const equipmentRoot = this.createChildRoot(
      "PlayerEquipmentChipRoot",
      0,
      -221,
      PORTRAIT_SECTION_WIDTH,
      106,
    );
    createGameCard({
      name: "PlayerEquipmentCard",
      parent: equipmentRoot,
      x: 0,
      y: 0,
      width: 630,
      height: 100,
      fill: "cardSurfaceDark",
      stroke: "white",
      alpha: 232,
      strokeAlpha: 95,
      shadow: true,
    });
    this.inventoryLabel = this.inventoryLabel ?? createGameLabel({
      name: "PlayerInventoryLabel",
      parent: equipmentRoot,
      text: "装备",
      x: -250,
      y: 28,
      width: 96,
      height: 32,
      fontSize: GAME_UI_TYPOGRAPHY.section,
      color: "white",
    });
    this.equipmentChipLabels.push(
      createEquipmentChip({
        name: "BootsEquipmentChip",
        parent: equipmentRoot,
        text: "球鞋 待装",
        x: -82,
        y: 25,
        width: 168,
        height: 34,
        iconFill: "cyan",
      }),
      createEquipmentChip({
        name: "GuardEquipmentChip",
        parent: equipmentRoot,
        text: "护具 待装",
        x: 104,
        y: 25,
        width: 168,
        height: 34,
        iconFill: "meterFill",
      }),
      createEquipmentChip({
        name: "GlovesEquipmentChip",
        parent: equipmentRoot,
        text: "手套 待装",
        x: -82,
        y: -25,
        width: 168,
        height: 34,
        iconFill: "highlightGold",
      }),
      createEquipmentChip({
        name: "TokenEquipmentChip",
        parent: equipmentRoot,
        text: "券 0",
        x: 104,
        y: -25,
        width: 168,
        height: 34,
        iconFill: "rankLegend",
      }),
    );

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
    variant: "primary" | "secondary" | "accent" | "danger" | "ghost" = "primary",
  ): void {
    const binding: GameButtonBinding = createGameButton({
      name,
      parent,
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
  }

  private createAttributeBars(parent: Node): void {
    const attributes: Array<{ key: PlayerAttributeName; label: string; y: number }> = [
      { key: "attack", label: "进攻", y: 58 },
      { key: "defense", label: "防守", y: 14 },
      { key: "technique", label: "技术", y: -30 },
      { key: "stamina", label: "体能", y: -74 },
      { key: "mentality", label: "心态", y: -118 },
    ];

    attributes.forEach((attribute) => {
      this.attributeBars[attribute.key] = createCompactAttributeMeter({
        name: `PlayerAttributeBar_${attribute.key}`,
        parent,
        x: -92,
        y: attribute.y,
        width: 386,
        height: 30,
        label: attribute.label,
        value: this.state.player?.attributes[attribute.key] ?? 0,
        maxValue: 99,
        fill: this.getAttributeColorName(attribute.key),
      });
    });
  }

  private renderAttributeBars(): void {
    const player = this.state.player;
    const labels: Record<PlayerAttributeName, string> = {
      attack: "进攻",
      defense: "防守",
      technique: "技术",
      stamina: "体能",
      mentality: "心态",
    };

    (Object.keys(labels) as PlayerAttributeName[]).forEach((key) => {
      const binding = this.attributeBars[key];

      if (!binding) {
        return;
      }

      const value = player?.attributes[key] ?? 0;
      const trackWidth = binding.trackWidth;
      const width = Math.max(8, trackWidth * Math.max(0, Math.min(1, value / 99)));
      binding.label.string = labels[key];
      binding.valueLabel.string = `${value}`;
      binding.fillNode.setPosition(-trackWidth / 2 + width / 2, 0, 0);
      binding.fillNode.getComponent(UITransform)?.setContentSize(width, 12);
      paintRoundRect(binding.fillNode, {
        width,
        height: 12,
        radius: 6,
        fill: gameColor(this.getAttributeColorName(key), 235),
      });
    });
  }

  private renderAvatarUniform(): void {
    const avatarBody = this.playerAvatarRoot?.getChildByName(
      "PlayerHomeAvatarBody",
    );

    if (!avatarBody) {
      return;
    }

    paintRoundRect(avatarBody, {
      width: 56,
      height: 58,
      radius: 8,
      fill: colorFromHex(this.getUniformColorHex()),
    });
  }

  private renderEquipmentChips(): void {
    const viewModel = toPlayerInventoryViewModel(
      this.state.player,
      this.state.inventory,
    );

    if (!viewModel.hasPlayer) {
      this.setEquipmentChipStrings([
        "球鞋 待创建",
        "护具 待创建",
        "手套 待创建",
        "券 0",
      ]);
      return;
    }

    this.setEquipmentChipStrings([
      this.getEquipmentChipLabel(viewModel, "球鞋", "待装"),
      this.getEquipmentChipLabel(viewModel, "护具", "待装"),
      this.getEquipmentChipLabel(viewModel, "手套", "待装"),
      `券 ${this.state.inventory?.balances.equipment_token ?? 0}`,
    ]);
  }

  private setEquipmentChipStrings(values: string[]): void {
    this.equipmentChipLabels.forEach((label, index) => {
      label.string = values[index] ?? "";
    });
  }

  private getEquipmentChipLabel(
    viewModel: ReturnType<typeof toPlayerInventoryViewModel>,
    slotLabel: "球鞋" | "护具" | "手套",
    fallback: string,
  ): string {
    const item = viewModel.equipmentItems.find(
      (entry) => entry.slotLabel === slotLabel,
    );

    return `${slotLabel} ${item ? this.getShortEquipmentLabel(item.label, fallback) : fallback}`;
  }

  private getShortEquipmentLabel(label: string, fallback: string): string {
    const compact = label
      .replace("球鞋", "")
      .replace("护腿板", "")
      .replace("手套", "")
      .trim();

    return compact || fallback;
  }

  private getUniformColorHex(): string {
    return toPlayerInventoryViewModel(
      this.state.player,
      this.state.inventory,
    ).uniformColorHex || "#16a34a";
  }

  private getJerseyNumber(player?: PlayerDto): string {
    if (!player) {
      return "7";
    }

    const source = `${player.id}:${player.name}:${player.templateId}`;
    let hash = 0;

    for (let index = 0; index < source.length; index += 1) {
      hash = (hash * 31 + source.charCodeAt(index)) % 99;
    }

    return `${hash + 1}`;
  }

  private getOverallScore(player: PlayerDto): number {
    const values = (Object.keys(player.attributes) as PlayerAttributeName[]).map(
      (key) => player.attributes[key],
    );

    if (values.length === 0) {
      return 0;
    }

    return Math.round(
      values.reduce((sum, value) => sum + value, 0) / values.length,
    );
  }

  private getRankColorName(rank?: PlayerRank): GameUiColorName {
    const colors: Record<PlayerRank, GameUiColorName> = {
      training_camp: "rankTraining",
      reserve: "rankReserve",
      starter: "rankStarter",
      core: "rankCore",
      legend: "rankLegend",
      king: "rankKing",
    };

    return rank ? colors[rank] : "rankTraining";
  }

  private getAttributeColorName(attribute: PlayerAttributeName): GameUiColorName {
    const colors: Record<PlayerAttributeName, GameUiColorName> = {
      attack: "orange",
      defense: "cyan",
      technique: "highlightGold",
      stamina: "meterFill",
      mentality: "rankCore",
    };

    return colors[attribute];
  }
}
