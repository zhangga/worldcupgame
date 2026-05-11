import {
  _decorator,
  Component,
  Label,
} from "cc";
import {
  formatLeaderboardDisplay,
  toLeaderboardViewModel,
  type LeaderboardResponse,
  type LeaderboardScope,
  type LeaderboardScoreType,
} from "./LeaderboardViewModel";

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
  }>;
}

export interface LeaderboardMvpRuntime {
  leaderboardApi?: LeaderboardSocialApi;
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

  public configure(runtime: LeaderboardMvpRuntime): void {
    this.leaderboardApi = runtime.leaderboardApi ?? null;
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
      this.renderEmpty("排行榜暂不可用");
      return null;
    }

    const response = await this.leaderboardApi.getDaily({
      scope: request.scope || "world",
      scoreType: request.scoreType || "rankScore",
      dateKey: request.dateKey,
    });

    if (!response.ok || !response.data) {
      this.renderEmpty(response.message || "读取排行榜失败");
      return null;
    }

    this.render(response.data);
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
