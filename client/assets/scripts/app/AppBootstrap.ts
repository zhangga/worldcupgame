import {
  _decorator,
  Component,
  Label,
  Node,
  UITransform,
  Vec3,
} from "cc";
import { getPostLoginRoute } from "./AppRouter";
import { AppStore } from "./AppState";
import { getDisplayError, toAppError } from "./AppFeedback";
import type { ApiClient } from "../services/api/ApiClient";
import { createApiClient } from "../services/api/createApiClient";
import type { PlatformAdapter } from "../services/platform/PlatformAdapter";
import { createPlatformAdapter } from "../services/platform/createPlatformAdapter";

const { ccclass, property } = _decorator;

@ccclass("AppBootstrap")
export class AppBootstrap extends Component {
  @property(Label)
  public titleLabel: Label | null = null;

  @property(Label)
  public statusLabel: Label | null = null;

  @property(Label)
  public routeLabel: Label | null = null;

  @property
  public useMockApi = true;

  @property
  public autoStart = true;

  private readonly store = new AppStore();

  private api: ApiClient | null = null;

  private platform: PlatformAdapter | null = null;

  protected onLoad(): void {
    this.store.subscribe((state) => {
      this.render(state);
    });
  }

  protected start(): void {
    this.ensureFallbackLabels();

    if (this.autoStart) {
      void this.bootstrap();
    }
  }

  public async bootstrap(): Promise<void> {
    this.api = createApiClient({
      useMock: this.useMockApi,
    });
    this.platform = createPlatformAdapter();

    this.store.patch({
      phase: "booting",
      loading: true,
      error: undefined,
      route: {
        name: "boot",
      },
    });

    await this.platform.init();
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

    const route = getPostLoginRoute(loginResponse.data.onboardingCompleted);

    this.store.patch({
      phase: "ready",
      loading: false,
      route,
      user: profileResponse.data.user,
      player: profileResponse.data.player,
      inventory: profileResponse.data.inventory,
      todayMatches: matchesResponse.data.matches,
      serverTime: matchesResponse.data.serverTime,
      error: undefined,
    });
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

    if (this.titleLabel) {
      this.titleLabel.string = "夏日足球杯";
    }

    if (this.statusLabel) {
      this.statusLabel.string = state.loading
        ? "启动中"
        : state.phase === "error"
          ? getDisplayError(state.error)
          : "已连接";
    }

    if (this.routeLabel) {
      const matchCount = state.todayMatches.length;
      this.routeLabel.string =
        state.route.name === "onboarding"
          ? "创建球员"
          : `今日赛程 ${matchCount}`;
    }
  }

  private ensureFallbackLabels(): void {
    if (this.titleLabel && this.statusLabel && this.routeLabel) {
      return;
    }

    if (!this.titleLabel) {
      this.titleLabel = this.createLabel("TitleLabel", "夏日足球杯", 0, 88, 34);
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
