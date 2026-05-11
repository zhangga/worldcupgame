import {
  _decorator,
  Component,
  Label,
} from "cc";
import type { PlatformAdapter } from "../../services/platform/PlatformAdapter";
import {
  MOCK_GROUP_KEY,
  buildGroupPredictionSharePayload,
  parseGroupPredictionLaunchContext,
  toGroupRankViewModel,
  type GroupRankResponse,
} from "./GroupPredictionCard";

const { ccclass, property } = _decorator;

export interface GroupPredictionSocialApi {
  getGroupRank(request: {
    matchId: string;
    sourceGroupKey: string;
  }): Promise<{
    ok: boolean;
    data?: GroupRankResponse;
    message?: string;
  }>;
}

export interface GroupPredictionMvpRuntime {
  platform?: PlatformAdapter;
  socialApi?: GroupPredictionSocialApi;
  onOpenMatchDetail?: (matchId: string, sourceGroupKey: string) => void;
}

@ccclass("GroupPredictionMvpEntry")
export class GroupPredictionMvpEntry extends Component {
  @property(Label)
  public statusLabel: Label | null = null;

  @property(Label)
  public rankLabel: Label | null = null;

  private platform: PlatformAdapter | null = null;

  private socialApi: GroupPredictionSocialApi | null = null;

  private onOpenMatchDetail:
    | ((matchId: string, sourceGroupKey: string) => void)
    | null = null;

  private currentMatchId = "";

  private currentGroupKey = MOCK_GROUP_KEY;

  public configure(runtime: GroupPredictionMvpRuntime): void {
    this.platform = runtime.platform ?? null;
    this.socialApi = runtime.socialApi ?? null;
    this.onOpenMatchDetail = runtime.onOpenMatchDetail ?? null;
    this.handleLaunchContext();
  }

  public setMatchContext(matchId: string, sourceGroupKey = MOCK_GROUP_KEY): void {
    this.currentMatchId = matchId;
    this.currentGroupKey = sourceGroupKey;
  }

  public handleLaunchContext(): boolean {
    const target = parseGroupPredictionLaunchContext(
      this.platform?.getLaunchContext(),
    );

    if (!target) {
      return false;
    }

    this.currentMatchId = target.matchId;
    this.currentGroupKey = target.sourceGroupKey;
    this.onOpenMatchDetail?.(target.matchId, target.sourceGroupKey);

    if (this.statusLabel) {
      this.statusLabel.string = "已进入群预测比赛详情";
    }

    return true;
  }

  public shareCurrentMatchPlaceholder(): void {
    if (!this.currentMatchId) {
      this.setStatus("请先选择比赛");
      return;
    }

    this.platform?.shareAppMessage(
      buildGroupPredictionSharePayload({
        matchId: this.currentMatchId,
        sourceGroupKey: this.currentGroupKey,
      }),
    );
    this.setStatus("群预测分享卡已准备");
  }

  public async refreshGroupRank(): Promise<void> {
    if (!this.socialApi || !this.currentMatchId) {
      this.setStatus("群榜暂不可用");
      return;
    }

    const response = await this.socialApi.getGroupRank({
      matchId: this.currentMatchId,
      sourceGroupKey: this.currentGroupKey,
    });

    if (!response.ok || !response.data) {
      this.setStatus(response.message || "读取群榜失败");
      return;
    }

    const viewModel = toGroupRankViewModel(response.data);
    const rows = viewModel.rows.map((row) => row.displayText);

    if (this.rankLabel) {
      this.rankLabel.string = rows.length > 0
        ? rows.join("\n")
        : viewModel.emptyText;
    }

    this.setStatus(viewModel.title);
  }

  private setStatus(message: string): void {
    if (this.statusLabel) {
      this.statusLabel.string = message;
    }
  }
}
