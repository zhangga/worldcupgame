import {
  _decorator,
  Component,
  Label,
} from "cc";
import type { PlatformAdapter } from "../../services/platform/PlatformAdapter";
import {
  MOCK_GROUP_KEY,
  buildGroupPredictionSharePayload,
  formatGroupRankFailureMessage,
  toGroupRankViewModel,
  type GroupRankResponse,
} from "./GroupPredictionCard";
import { resolveGroupPredictionLaunchTarget } from "./GroupContextRuntime";
import {
  trackGroupShareOpened,
  type SocialTelemetryTracker,
} from "./SocialTelemetry";

const { ccclass, property } = _decorator;

export interface GroupPredictionSocialApi {
  resolveGroupContext?(request: {
    shareTicket?: string;
    sourceGroupKey?: string;
    encryptedData?: string;
    iv?: string;
    decryptedGroupId?: string;
  }): Promise<{
    ok: boolean;
    data?: {
      sourceGroupKey: string;
      groupKeyMode: "mock" | "provided" | "wechat_group";
      resolved: boolean;
      fallbackReason?: "share_ticket_missing" | "group_decrypt_unavailable" | "resolve_failed";
      resolvedAt: string;
    };
    message?: string;
  }>;
  getGroupRank(request: {
    matchId: string;
    sourceGroupKey: string;
  }): Promise<{
    ok: boolean;
    data?: GroupRankResponse;
    errorCode?: string;
    message?: string;
  }>;
}

export interface GroupPredictionMvpRuntime {
  platform?: PlatformAdapter;
  socialApi?: GroupPredictionSocialApi;
  telemetry?: SocialTelemetryTracker;
  getTelemetryContext?: () => {
    userId?: string;
    playerId?: string;
  };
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

  private telemetry: SocialTelemetryTracker | undefined;

  private getTelemetryContext: (() => { userId?: string; playerId?: string }) | null =
    null;

  private currentMatchId = "";

  private currentGroupKey = MOCK_GROUP_KEY;

  public configure(runtime: GroupPredictionMvpRuntime): void {
    this.platform = runtime.platform ?? null;
    this.socialApi = runtime.socialApi ?? null;
    this.telemetry = runtime.telemetry;
    this.getTelemetryContext = runtime.getTelemetryContext ?? null;
    this.onOpenMatchDetail = runtime.onOpenMatchDetail ?? null;
    void this.handleLaunchContext();
  }

  public setMatchContext(matchId: string, sourceGroupKey = MOCK_GROUP_KEY): void {
    this.currentMatchId = matchId;
    this.currentGroupKey = sourceGroupKey;
  }

  public async handleLaunchContext(): Promise<boolean> {
    const target = await resolveGroupPredictionLaunchTarget({
      socialApi: this.socialApi?.resolveGroupContext
        ? {
            resolveGroupContext: (request) =>
              this.socialApi?.resolveGroupContext?.(request) ??
              Promise.resolve({
                ok: false,
                message: "social api unavailable",
              }),
          }
        : null,
      platform: this.platform,
    });

    if (!target) {
      return false;
    }

    this.currentMatchId = target.matchId;
    this.currentGroupKey = target.sourceGroupKey;
    void trackGroupShareOpened(
      {
        ...this.getTelemetryContext?.(),
        matchId: target.matchId,
        sourceGroupKey: target.sourceGroupKey,
        source: "group_prediction_card",
      },
      this.telemetry,
    );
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
      this.setStatus(formatGroupRankFailureMessage(response));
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
