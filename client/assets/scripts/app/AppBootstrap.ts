import {
  _decorator,
  Component,
  Label,
  Node,
  UITransform,
  Vec3,
} from "cc";
import {
  AppRouter,
  getPostLoginRoute,
  type AppMainRouteName,
  type AppRoute,
} from "./AppRouter";
import {
  AppStore,
  type AppState,
} from "./AppState";
import { getDisplayError, toAppError } from "./AppFeedback";
import type { ApiClient } from "../services/api/ApiClient";
import {
  isFeatureEnabled,
  normalizeClientFeatureConfig,
} from "../services/api/ApiClient";
import {
  getClientFeatureEntryVisibility,
  getManagedFeatureEntryNodeNames,
} from "./FeatureGateVisibility";
import { createApiClient } from "../services/api/createApiClient";
import type { ConfigGetClientResponse } from "../services/api/ApiTypes";
import type { PlatformAdapter } from "../services/platform/PlatformAdapter";
import { createPlatformAdapter } from "../services/platform/createPlatformAdapter";
import {
  OnboardingController,
  type OnboardingCompletedPayload,
} from "../features/onboarding/OnboardingController";
import { MatchCenterEntry } from "../features/match/MatchCenterEntry";
import { PlayerHomeController } from "../features/player/PlayerHomeController";
import {
  parseGroupPredictionLaunchContext,
  type GroupPredictionLaunchTarget,
} from "../features/social/GroupPredictionCard";
import { PosterMvpEntry } from "../features/social/PosterMvpEntry";
import { GroupPredictionMvpEntry } from "../features/social/GroupPredictionMvpEntry";
import {
  createGameButton,
  createGameCard,
  createGameChip,
  createGameLabel,
} from "../ui/GameUiFactory";
import {
  GAME_UI_DIMENSIONS,
  GAME_UI_SAFE_AREA,
  GAME_UI_TYPOGRAPHY,
} from "../ui/GameUiTheme";
import { playPressFeedback } from "../ui/GameUiMotion";

const { ccclass, property } = _decorator;

const PORTRAIT_SAFE_WIDTH = 640;
const PORTRAIT_PANEL_WIDTH = 310;
const PORTRAIT_BUTTON_HEIGHT = 44;

@ccclass("AppBootstrap")
export class AppBootstrap extends Component {
  @property(Label)
  public titleLabel: Label | null = null;

  @property(Label)
  public statusLabel: Label | null = null;

  @property(Label)
  public routeLabel: Label | null = null;

  @property(Node)
  public onboardingRoot: Node | null = null;

  @property(Node)
  public matchCenterRoot: Node | null = null;

  @property(Node)
  public playerHomeRoot: Node | null = null;

  @property(OnboardingController)
  public onboardingController: OnboardingController | null = null;

  @property(MatchCenterEntry)
  public matchCenterEntry: MatchCenterEntry | null = null;

  @property(PlayerHomeController)
  public playerHomeController: PlayerHomeController | null = null;

  @property
  public useMockApi = true;

  @property
  public defaultReadyRoute = "match_center";

  @property
  public configEnvironment = "dev";

  @property
  public clientVersion = "mvp-local";

  @property
  public autoStart = true;

  private readonly store = new AppStore();

  private readonly router = new AppRouter();

  private api: ApiClient | null = null;

  private platform: PlatformAdapter | null = null;

  private featureConfig: ConfigGetClientResponse = normalizeClientFeatureConfig();

  private featureConfigLoaded = false;

  private pendingGroupPredictionTarget: GroupPredictionLaunchTarget | null = null;

  private groupPredictionTargetOpened = false;

  private posterMvpEntry: PosterMvpEntry | null = null;

  private groupPredictionEntry: GroupPredictionMvpEntry | null = null;

  private adStatusLabel: Label | null = null;

  private mvpFeatureUiCreated = false;

  private summerFieldBackgroundCreated = false;

  private bootSurfaceCreated = false;

  private unsubscribeStore: (() => void) | null = null;

  private unsubscribeRoute: (() => void) | null = null;

  protected onLoad(): void {
    this.unsubscribeStore = this.store.subscribe((state) => {
      this.render(state);
    });
    this.unsubscribeRoute = this.router.subscribe((route) => {
      this.store.patch({
        route,
      });
    });
  }

  protected start(): void {
    this.ensureSummerFieldBackground();
    this.ensureFallbackLabels();

    if (this.autoStart) {
      void this.bootstrap();
    }
  }

  protected onDestroy(): void {
    this.unsubscribeStore?.();
    this.unsubscribeRoute?.();
  }

  public async bootstrap(): Promise<void> {
    this.api = createApiClient({
      useMock: this.useMockApi,
    });
    this.platform = createPlatformAdapter();
    this.configurePageControllers();

    this.navigate({
      name: "boot",
    });
    this.store.patch({
      phase: "booting",
      loading: true,
      error: undefined,
    });

    await this.platform.init();
    this.featureConfig = await this.loadClientFeatureConfig();
    this.featureConfigLoaded = true;
    this.applyFeatureGateToSceneNodes();
    this.pendingGroupPredictionTarget = isFeatureEnabled(
      this.featureConfig,
      "groupShare",
    )
      ? parseGroupPredictionLaunchContext(this.platform.getLaunchContext())
      : null;
    this.groupPredictionTargetOpened = false;
    await this.platform.login();

    const loginResponse = await this.api.auth.login({
      profile: {
        nickname: "测试用户",
        countryCode: "CN",
      },
    });

    if (!loginResponse.ok || !loginResponse.data) {
      this.fail(toAppError(loginResponse, "登录失败"));
      return;
    }

    const profileResponse = await this.api.auth.getProfile({});

    if (!profileResponse.ok || !profileResponse.data) {
      this.fail(toAppError(profileResponse, "读取用户失败"));
      return;
    }

    const matchesResponse = await this.api.match.getToday({
      timezone: "Asia/Shanghai",
    });

    if (!matchesResponse.ok || !matchesResponse.data) {
      this.fail(toAppError(matchesResponse, "读取赛程失败"));
      return;
    }

    const hasPlayer = Boolean(
      profileResponse.data.player ||
        loginResponse.data.playerId ||
        loginResponse.data.onboardingCompleted,
    );
    const route = getPostLoginRoute(
      hasPlayer,
      this.pendingGroupPredictionTarget
        ? "match_center"
        : this.getDefaultReadyRoute(),
    );

    this.store.patch({
      phase: "ready",
      loading: false,
      user: profileResponse.data.user,
      player: profileResponse.data.player,
      inventory: profileResponse.data.inventory,
      todayMatches: matchesResponse.data.matches,
      serverTime: matchesResponse.data.serverTime,
      error: undefined,
    });
    this.navigate(route);
    this.tryOpenPendingGroupPredictionTarget();
  }

  public retryBootstrap(): void {
    void this.bootstrap();
  }

  private fail(error: { code?: string; message: string; requestId?: string }): void {
    this.store.patch({
      phase: "error",
      loading: false,
      error,
    });

    this.platform?.showToast(error.message);
  }

  private render(state = this.store.getState()): void {
    this.ensureSummerFieldBackground();
    this.ensureFallbackLabels();
    this.resolveSceneBindings();
    this.ensureMvpFeatureFallbackUi();
    this.syncRouteRoots(state.route);
    this.applyFeatureGateToSceneNodes();
    this.renderPageControllers(state);
    const showBootstrapStatus =
      state.route.name === "boot" || state.phase === "error";

    if (this.titleLabel) {
      this.titleLabel.node.active = showBootstrapStatus;
      this.titleLabel.string = "夏日足球杯";
    }

    if (this.statusLabel) {
      this.statusLabel.node.active = showBootstrapStatus;
      this.statusLabel.string = state.loading
        ? "启动中"
        : state.phase === "error"
          ? getDisplayError(state.error)
          : "已连接";
    }

    if (this.routeLabel) {
      this.routeLabel.node.active = showBootstrapStatus;
      this.routeLabel.string = this.getRouteText(state);
    }

    this.tryOpenPendingGroupPredictionTarget();
  }

  private navigate(route: AppRoute): void {
    this.router.navigate(route);
  }

  private completeOnboarding(payload: OnboardingCompletedPayload): void {
    const current = this.store.getState();
    const user = current.user
      ? {
          ...current.user,
          playerId: payload.player.id,
          onboardingCompleted: true,
          updatedAt: payload.player.updatedAt,
        }
      : current.user;

    this.store.patch({
      user,
      player: payload.player,
      inventory: payload.inventory,
      error: undefined,
    });
    this.navigate({
      name: this.pendingGroupPredictionTarget
        ? "match_center"
        : this.getDefaultReadyRoute(),
    });
    this.tryOpenPendingGroupPredictionTarget();
  }

  private configurePageControllers(): void {
    if (!this.api) {
      return;
    }

    this.resolveSceneBindings();

    this.onboardingController?.configure({
      api: this.api,
      onCompleted: (payload) => this.completeOnboarding(payload),
    });
    this.matchCenterEntry?.configure({
      api: this.api,
      onOpenPlayerHome: () => this.navigate({ name: "player_home" }),
      getSourceGroupKey: (matchId) =>
        isFeatureEnabled(this.featureConfig, "groupShare") &&
        this.pendingGroupPredictionTarget?.matchId === matchId
          ? this.pendingGroupPredictionTarget.sourceGroupKey
          : undefined,
    });
    this.playerHomeController?.configure({
      api: this.api,
      onOpenMatchCenter: () => this.navigate({ name: "match_center" }),
    });
    this.configureMvpFeatureEntries();
  }

  private renderPageControllers(state: AppState): void {
    this.matchCenterEntry?.setState({
      loading: state.loading,
      matches: state.todayMatches,
      serverTime: state.serverTime,
      player: state.player,
    });
    this.playerHomeController?.setState({
      player: state.player,
      inventory: state.inventory,
    });
    const firstMatch = state.todayMatches[0];

    if (firstMatch) {
      this.groupPredictionEntry?.setMatchContext(firstMatch.id);
    }
  }

  private syncRouteRoots(route: AppRoute): void {
    if (this.onboardingRoot) {
      this.onboardingRoot.active = route.name === "onboarding";
    }

    if (this.matchCenterRoot) {
      this.matchCenterRoot.active = route.name === "match_center";
    }

    if (this.playerHomeRoot) {
      this.playerHomeRoot.active = route.name === "player_home";
    }
  }

  private resolveSceneBindings(): void {
    this.onboardingRoot =
      this.onboardingRoot ?? this.findSceneNode("OnboardingRoot");
    this.matchCenterRoot =
      this.matchCenterRoot ?? this.findSceneNode("MatchCenterRoot");
    this.playerHomeRoot =
      this.playerHomeRoot ?? this.findSceneNode("PlayerHomeRoot");

    this.onboardingController =
      this.onboardingController ??
      this.onboardingRoot?.getComponent(OnboardingController) ??
      this.onboardingRoot?.getComponentInChildren(OnboardingController) ??
      null;
    this.matchCenterEntry =
      this.matchCenterEntry ??
      this.matchCenterRoot?.getComponent(MatchCenterEntry) ??
      this.matchCenterRoot?.getComponentInChildren(MatchCenterEntry) ??
      null;
    this.playerHomeController =
      this.playerHomeController ??
      this.playerHomeRoot?.getComponent(PlayerHomeController) ??
      this.playerHomeRoot?.getComponentInChildren(PlayerHomeController) ??
      null;
    this.posterMvpEntry =
      this.posterMvpEntry ??
      this.playerHomeRoot?.getComponentInChildren(PosterMvpEntry) ??
      null;
    this.groupPredictionEntry =
      this.groupPredictionEntry ??
      this.playerHomeRoot?.getComponentInChildren(GroupPredictionMvpEntry) ??
      null;
  }

  private findSceneNode(name: string): Node | null {
    let cursor: Node | null = this.node;

    while (cursor) {
      const node = cursor.getChildByName(name);

      if (node) {
        return node;
      }

      cursor = cursor.parent;
    }

    return null;
  }

  private getDefaultReadyRoute(): AppMainRouteName {
    return this.defaultReadyRoute === "player_home"
      ? "player_home"
      : "match_center";
  }

  private tryOpenPendingGroupPredictionTarget(): void {
    const target = this.pendingGroupPredictionTarget;

    if (
      !target ||
      !isFeatureEnabled(this.featureConfig, "groupShare") ||
      this.groupPredictionTargetOpened ||
      this.store.getState().route.name !== "match_center" ||
      !this.matchCenterEntry
    ) {
      return;
    }

    this.groupPredictionTargetOpened = true;
    void this.matchCenterEntry.openMatch(target.matchId);
  }

  private getRouteText(state: AppState): string {
    if (state.route.name === "onboarding") {
      return "创建球员";
    }

    if (state.route.name === "player_home") {
      return state.player ? "球员主页" : "球员主页（未创建）";
    }

    if (state.route.name === "match_center") {
      return `今日赛程 ${state.todayMatches.length}`;
    }

    return "启动中";
  }

  private ensureFallbackLabels(): void {
    if (!this.bootSurfaceCreated) {
      createGameCard({
        name: "BootSplashCard",
        parent: this.node,
        x: 0,
        y: 120,
        width: 560,
        height: 320,
        fill: "card",
        stroke: "white",
        alpha: 238,
        shadow: true,
      });
      createGameLabel({
        name: "BootSplashHintLabel",
        parent: this.node,
        text: "赛前预测 · 赛后成长 · 晒出你的足球传奇",
        x: 0,
        y: -18,
        width: 500,
        height: 52,
        fontSize: GAME_UI_TYPOGRAPHY.body,
        color: "primaryDark",
      });
      this.bootSurfaceCreated = true;
    }

    if (this.titleLabel && this.statusLabel && this.routeLabel) {
      return;
    }

    if (!this.titleLabel) {
      this.titleLabel = this.createLabel(
        "TitleLabel",
        "夏日足球杯",
        0,
        220,
        GAME_UI_TYPOGRAPHY.brand,
        this.node,
        PORTRAIT_SAFE_WIDTH,
        76,
      );
    }

    if (!this.statusLabel) {
      this.statusLabel = this.createLabel(
        "StatusLabel",
        "启动中",
        0,
        120,
        GAME_UI_TYPOGRAPHY.section,
        this.node,
        PORTRAIT_SAFE_WIDTH,
        56,
      );
    }

    if (!this.routeLabel) {
      this.routeLabel = this.createLabel(
        "RouteLabel",
        "",
        0,
        50,
        GAME_UI_TYPOGRAPHY.body,
        this.node,
        PORTRAIT_SAFE_WIDTH,
        56,
      );
    }
  }

  private ensureMvpFeatureFallbackUi(): void {
    if (!this.playerHomeRoot || this.mvpFeatureUiCreated) {
      return;
    }

    const shareBand = this.createChildRoot(
      "PostMatchShareBand",
      0,
      -435,
      640,
      300,
      this.playerHomeRoot,
    );
    createGameCard({
      name: "PostMatchShareBandCard",
      parent: shareBand,
      x: 0,
      y: 0,
      width: 628,
      height: 292,
      fill: "card",
      stroke: "accent",
      alpha: 232,
      shadow: true,
    });
    createGameLabel({
      name: "PostMatchShareBandTitle",
      parent: shareBand,
      text: "赛后分享",
      x: 0,
      y: 118,
      width: 560,
      height: 32,
      fontSize: GAME_UI_TYPOGRAPHY.section,
      color: "primaryDark",
    });
    createGameChip({
      name: "PostMatchShareBandChip",
      parent: shareBand,
      text: "海报 · 群榜 · 双倍资源",
      x: 0,
      y: 84,
      width: 260,
      height: 30,
      fill: "navy",
      color: "white",
    });

    const posterRoot = this.createChildRoot(
      "PosterRoot",
      -155,
      28,
      PORTRAIT_PANEL_WIDTH,
      160,
      shareBand,
    );
    createGameCard({
      name: "PosterEntryCard",
      parent: posterRoot,
      x: 0,
      y: 0,
      width: 300,
      height: 150,
      fill: "cardGreen",
      stroke: "white",
      alpha: 238,
      shadow: true,
    });
    const posterMvpRoot = this.createChildRoot(
      "PosterMvpRoot",
      0,
      0,
      PORTRAIT_PANEL_WIDTH,
      170,
      posterRoot,
    );
    const posterEntry = posterMvpRoot.addComponent(PosterMvpEntry);
    posterEntry.titleLabel = this.createLabel(
      "PosterTitleLabel",
      "",
      0,
      52,
      GAME_UI_TYPOGRAPHY.small,
      posterMvpRoot,
      292,
      30,
    );
    posterEntry.previewLabel = this.createLabel(
      "PosterPreviewLabel",
      "",
      0,
      8,
      GAME_UI_TYPOGRAPHY.chip,
      posterMvpRoot,
      292,
      66,
    );
    posterEntry.statusLabel = this.createLabel(
      "PosterStatusLabel",
      "",
      0,
      -34,
      GAME_UI_TYPOGRAPHY.chip,
      posterMvpRoot,
      292,
      28,
    );
    this.createButton("PosterButton", "晋升卡", -76, -68, () => {
      posterEntry.showPromotionPosterPlaceholder();
    }, posterMvpRoot, 120, PORTRAIT_BUTTON_HEIGHT, 13, "accent");
    this.createButton("SharePosterButton", "分享海报", 76, -68, () => {
      posterEntry.shareCurrentPosterPlaceholder();
    }, posterMvpRoot, 126, PORTRAIT_BUTTON_HEIGHT, 13, "secondary");
    this.posterMvpEntry = posterEntry;

    const groupRoot = this.createChildRoot(
      "GroupPredictionRoot",
      155,
      28,
      PORTRAIT_PANEL_WIDTH,
      160,
      shareBand,
    );
    createGameCard({
      name: "GroupPredictionEntryCard",
      parent: groupRoot,
      x: 0,
      y: 0,
      width: 300,
      height: 150,
      fill: "cardSoft",
      stroke: "white",
      alpha: 238,
      shadow: true,
    });
    const groupEntry = groupRoot.addComponent(GroupPredictionMvpEntry);
    groupEntry.statusLabel = this.createLabel(
      "GroupPredictionStatusLabel",
      "群预测入口",
      0,
      46,
      GAME_UI_TYPOGRAPHY.small,
      groupRoot,
      292,
      34,
    );
    groupEntry.rankLabel = this.createLabel(
      "GroupPredictionRankLabel",
      "群榜 TOP3 mock",
      0,
      0,
      GAME_UI_TYPOGRAPHY.chip,
      groupRoot,
      292,
      58,
    );
    this.createButton("GroupPredictionButton", "群榜刷新", -76, -68, () => {
      void groupEntry.refreshGroupRank();
    }, groupRoot, 120, PORTRAIT_BUTTON_HEIGHT, 13, "secondary");
    this.createButton("GroupShareButton", "群分享", 76, -68, () => {
      groupEntry.shareCurrentMatchPlaceholder();
    }, groupRoot, 118, PORTRAIT_BUTTON_HEIGHT, 13, "primary");
    this.groupPredictionEntry = groupEntry;

    const adRoot = this.createChildRoot(
      "AdRewardRoot",
      0,
      -106,
      500,
      96,
      shareBand,
    );
    createGameCard({
      name: "AdRewardEntryCard",
      parent: adRoot,
      x: 0,
      y: 0,
      width: 490,
      height: 88,
      fill: "card",
      stroke: "white",
      alpha: 238,
      shadow: true,
    });
    const rewardedRoot = this.createChildRoot(
      "RewardedVideoRoot",
      0,
      0,
      490,
      100,
      adRoot,
    );
    this.adStatusLabel = this.createLabel(
      "RewardedVideoStatusLabel",
      "广告双倍入口 mock",
      0,
      28,
      GAME_UI_TYPOGRAPHY.small,
      rewardedRoot,
      470,
      32,
    );
    this.createButton("WatchVideoDoubleButton", "完整观看", -100, -24, () => {
      this.setAdStatus("完整观看完成：翻倍奖励 mock 已发放");
    }, rewardedRoot, 145, PORTRAIT_BUTTON_HEIGHT, 13, "accent");
    this.createButton("DoubleRewardButton", "失败兜底", 100, -24, () => {
      this.setAdStatus("广告失败：不分享，稍后再试");
    }, rewardedRoot, 145, PORTRAIT_BUTTON_HEIGHT, 13, "ghost");

    this.mvpFeatureUiCreated = true;
    this.configureMvpFeatureEntries();
  }

  private configureMvpFeatureEntries(): void {
    this.posterMvpEntry?.configure({
      platform: this.platform ?? undefined,
    });
    this.groupPredictionEntry?.configure({
      platform: this.platform ?? undefined,
      onOpenMatchDetail: (matchId) => {
        this.navigate({ name: "match_center" });
        void this.matchCenterEntry?.openMatch(matchId);
      },
    });
  }

  private setAdStatus(message: string): void {
    if (this.adStatusLabel) {
      this.adStatusLabel.string = message;
    }

    this.platform?.showToast(message);
  }

  private async loadClientFeatureConfig(): Promise<ConfigGetClientResponse> {
    if (!this.api) {
      return normalizeClientFeatureConfig();
    }

    const response = await this.api.config.getClientConfig({
      environment: this.configEnvironment,
      clientVersion: this.clientVersion,
    });

    if (!response.ok || !response.data) {
      this.platform?.showToast("配置读取失败，高风险入口已关闭");
      return normalizeClientFeatureConfig();
    }

    return normalizeClientFeatureConfig(response.data);
  }

  private applyFeatureGateToSceneNodes(): void {
    if (!this.featureConfigLoaded) {
      return;
    }

    const visibilityByNodeName = getClientFeatureEntryVisibility(
      this.featureConfig,
    );
    const searchRoot = this.getFeatureGateSearchRoot();

    getManagedFeatureEntryNodeNames().forEach((name) => {
      this.findDescendantNodes(name, searchRoot).forEach((target) => {
        target.active = visibilityByNodeName[name] ?? true;
      });
    });
  }

  private getFeatureGateSearchRoot(): Node {
    let cursor = this.node;

    while (cursor.parent) {
      cursor = cursor.parent;
    }

    return cursor;
  }

  private findDescendantNodes(
    name: string,
    root: Node = this.node,
    matches: Node[] = [],
  ): Node[] {
    if (root.name === name) {
      matches.push(root);
    }

    for (const child of root.children) {
      this.findDescendantNodes(name, child, matches);
    }

    return matches;
  }

  private createLabel(
    name: string,
    value: string,
    x: number,
    y: number,
    fontSize: number,
    parent: Node = this.node,
    width = 640,
    height = 64,
  ): Label {
    return createGameLabel({
      name,
      parent,
      text: value,
      x,
      y,
      width,
      height,
      fontSize,
      color: "ink",
    });
  }

  private createChildRoot(
    name: string,
    x: number,
    y: number,
    width: number,
    height: number,
    parent: Node,
  ): Node {
    const child = new Node(name);
    child.parent = parent;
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
    parent: Node,
    width = 120,
    height = 32,
    fontSize = 14,
    variant: "primary" | "secondary" | "accent" | "danger" | "ghost" = "primary",
  ): void {
    const binding = createGameButton({
      name,
      parent,
      label: value,
      x,
      y,
      width,
      height,
      fontSize,
      variant,
      target: this,
      onClick: () => {
        playPressFeedback(binding.node);
        onClick();
      },
    });
  }

  private ensureSummerFieldBackground(): void {
    if (this.summerFieldBackgroundCreated) {
      return;
    }

    const root = new Node("SummerFieldBackground");
    root.parent = this.node;
    root.setSiblingIndex(0);
    root.addComponent(UITransform).setContentSize(
      GAME_UI_SAFE_AREA.canvasWidth,
      GAME_UI_SAFE_AREA.canvasHeight,
    );

    createGameCard({
      name: "SummerSky",
      parent: root,
      x: 0,
      y: 210,
      width: 720,
      height: 860,
      fill: "skyTop",
      stroke: "skyBottom",
      alpha: 255,
      radius: 0,
      lineWidth: 0,
    });
    createGameCard({
      name: "SummerCloudGlow",
      parent: root,
      x: -185,
      y: 310,
      width: 250,
      height: 120,
      fill: "white",
      stroke: "skyBottom",
      alpha: 86,
      radius: 8,
      lineWidth: 0,
    });
    createGameCard({
      name: "SummerSun",
      parent: root,
      x: 246,
      y: 445,
      width: 108,
      height: 108,
      fill: "sun",
      stroke: "sunDeep",
      alpha: 235,
      strokeAlpha: 110,
      radius: 54,
      lineWidth: 2,
    });
    createGameCard({
      name: "SummerLightLeft",
      parent: root,
      x: -305,
      y: 130,
      width: 26,
      height: 230,
      fill: "white",
      stroke: "white",
      alpha: 50,
      radius: 8,
      lineWidth: 0,
    });
    createGameCard({
      name: "SummerLightRight",
      parent: root,
      x: 305,
      y: 130,
      width: 26,
      height: 230,
      fill: "white",
      stroke: "white",
      alpha: 50,
      radius: 8,
      lineWidth: 0,
    });
    createGameCard({
      name: "SummerPitch",
      parent: root,
      x: 0,
      y: -385,
      width: 720,
      height: 520,
      fill: "grass",
      stroke: "grassDark",
      alpha: 255,
      radius: 0,
      lineWidth: 0,
    });
    createGameCard({
      name: "SummerPitchStripeLeft",
      parent: root,
      x: -190,
      y: -385,
      width: 84,
      height: 520,
      fill: "grassLight",
      stroke: "grassLight",
      alpha: 70,
      radius: 0,
      lineWidth: 0,
    });
    createGameCard({
      name: "SummerPitchStripeRight",
      parent: root,
      x: 190,
      y: -385,
      width: 84,
      height: 520,
      fill: "grassLight",
      stroke: "grassLight",
      alpha: 70,
      radius: 0,
      lineWidth: 0,
    });
    createGameCard({
      name: "SummerCenterCircle",
      parent: root,
      x: 0,
      y: -360,
      width: 210,
      height: 210,
      fill: "fieldLine",
      stroke: "fieldLine",
      alpha: 26,
      strokeAlpha: 80,
      radius: 105,
      lineWidth: 2,
    });
    createGameCard({
      name: "SummerCenterLine",
      parent: root,
      x: 0,
      y: -360,
      width: 2,
      height: 330,
      fill: "fieldLine",
      stroke: "fieldLine",
      alpha: 120,
      radius: 0,
      lineWidth: 0,
    });
    createGameCard({
      name: "SummerGoalBox",
      parent: root,
      x: 0,
      y: -500,
      width: 430,
      height: 130,
      fill: "fieldLine",
      stroke: "fieldLine",
      alpha: 45,
      radius: GAME_UI_DIMENSIONS.cardRadius,
      lineWidth: 1,
    });

    this.summerFieldBackgroundCreated = true;
  }
}
