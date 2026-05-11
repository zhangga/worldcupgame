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
import { createApiClient } from "../services/api/createApiClient";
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

const { ccclass, property } = _decorator;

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
  public autoStart = true;

  private readonly store = new AppStore();

  private readonly router = new AppRouter();

  private api: ApiClient | null = null;

  private platform: PlatformAdapter | null = null;

  private pendingGroupPredictionTarget: GroupPredictionLaunchTarget | null = null;

  private groupPredictionTargetOpened = false;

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
    this.pendingGroupPredictionTarget = parseGroupPredictionLaunchContext(
      this.platform.getLaunchContext(),
    );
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
    this.ensureFallbackLabels();
    this.resolveSceneBindings();
    this.syncRouteRoots(state.route);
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
        this.pendingGroupPredictionTarget?.matchId === matchId
          ? this.pendingGroupPredictionTarget.sourceGroupKey
          : undefined,
    });
    this.playerHomeController?.configure({
      api: this.api,
      onOpenMatchCenter: () => this.navigate({ name: "match_center" }),
    });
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
    if (this.titleLabel && this.statusLabel && this.routeLabel) {
      return;
    }

    if (!this.titleLabel) {
      this.titleLabel = this.createLabel("TitleLabel", "夏日足球杯", 0, 170, 34);
    }

    if (!this.statusLabel) {
      this.statusLabel = this.createLabel("StatusLabel", "启动中", 0, 24, 22);
    }

    if (!this.routeLabel) {
      this.routeLabel = this.createLabel("RouteLabel", "", 0, -32, 24);
    }
  }

  private createLabel(
    name: string,
    value: string,
    x: number,
    y: number,
    fontSize: number,
  ): Label {
    const labelNode = new Node(name);
    labelNode.parent = this.node;
    labelNode.setPosition(new Vec3(x, y, 0));
    labelNode.addComponent(UITransform).setContentSize(640, 64);

    const label = labelNode.addComponent(Label);
    label.string = value;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 8;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;

    return label;
  }
}
