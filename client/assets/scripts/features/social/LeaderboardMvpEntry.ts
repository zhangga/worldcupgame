import {
  _decorator,
  Component,
  Label,
} from "cc";
import {
  formatLeaderboardDisplay,
  formatLeaderboardFailureMessage,
  toLeaderboardViewModel,
  type LeaderboardResponse,
  type LeaderboardScope,
  type LeaderboardScoreType,
} from "./LeaderboardViewModel";
import {
  trackLeaderboardViewed,
  type SocialTelemetryTracker,
} from "./SocialTelemetry";

const { ccclass, property } = _decorator;

export interface LeaderboardSocialApi {
  getDaily(request: {
    scope?: LeaderboardScope;
    scoreType?: LeaderboardScoreType;
    dateKey?: string;
  }): Promise<{
    ok: boolean;
    data?: LeaderboardResponse;
    message?: string;
    requestId?: string;
  }>;
}

export interface LeaderboardMvpRuntime {
  leaderboardApi?: LeaderboardSocialApi;
  telemetry?: SocialTelemetryTracker;
  getTelemetryContext?: () => {
    userId?: string;
    playerId?: string;
  };
}

@ccclass("LeaderboardMvpEntry")
export class LeaderboardMvpEntry extends Component {
  @property(Label)
  public titleLabel: Label | null = null;

  @property(Label)
  public listLabel: Label | null = null;

  @property(Label)
  public myRankLabel: Label | null = null;

  @property(Label)
  public statusLabel: Label | null = null;

  private leaderboardApi: LeaderboardSocialApi | null = null;

  private telemetry: SocialTelemetryTracker | undefined;

  private getTelemetryContext: (() => { userId?: string; playerId?: string }) | null =
    null;

  public configure(runtime: LeaderboardMvpRuntime): void {
    this.leaderboardApi = runtime.leaderboardApi ?? null;
    this.telemetry = runtime.telemetry;
    this.getTelemetryContext = runtime.getTelemetryContext ?? null;
  }

  public refreshDailyRankScore(): Promise<LeaderboardResponse | null> {
    return this.refresh({
      scope: "world",
      scoreType: "rankScore",
    });
  }

  public refreshDailyPredictionScore(): Promise<LeaderboardResponse | null> {
    return this.refresh({
      scope: "world",
      scoreType: "predictionScore",
    });
  }

  public async refresh(request: {
    scope?: LeaderboardScope;
    scoreType?: LeaderboardScoreType;
    dateKey?: string;
  } = {}): Promise<LeaderboardResponse | null> {
    if (!this.leaderboardApi) {
      this.renderEmpty(formatLeaderboardFailureMessage());
      return null;
    }

    const response = await this.leaderboardApi.getDaily({
      scope: request.scope || "world",
      scoreType: request.scoreType || "rankScore",
      dateKey: request.dateKey,
    });

    if (!response.ok || !response.data) {
      this.renderEmpty(formatLeaderboardFailureMessage(response));
      return null;
    }

    this.render(response.data);
    void trackLeaderboardViewed(
      {
        ...this.getTelemetryContext?.(),
        scope: response.data.scope,
        scoreType: response.data.scoreType,
        dateKey: response.data.dateKey,
        requestId: response.requestId,
      },
      this.telemetry,
    );
    return response.data;
  }

  private render(response: LeaderboardResponse): void {
    const viewModel = toLeaderboardViewModel(response);

    if (this.titleLabel) {
      this.titleLabel.string = viewModel.title;
    }

    if (this.listLabel) {
      this.listLabel.string = formatLeaderboardDisplay(viewModel);
    }

    if (this.myRankLabel) {
      this.myRankLabel.string = viewModel.myRankText;
    }

    if (this.statusLabel) {
      const updatedAtText = viewModel.updatedAtText
        ? `更新 ${viewModel.updatedAtText}`
        : viewModel.totalCountText;
      this.statusLabel.string = updatedAtText || viewModel.emptyText;
    }
  }

  private renderEmpty(message: string): void {
    if (this.titleLabel) {
      this.titleLabel.string = "全服段位分每日榜";
    }

    if (this.listLabel) {
      this.listLabel.string = message;
    }

    if (this.myRankLabel) {
      this.myRankLabel.string = "我的名次 暂未上榜";
    }

    if (this.statusLabel) {
      this.statusLabel.string = message;
    }
  }
}
