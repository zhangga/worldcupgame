import {
  _decorator,
  Component,
  Label,
} from "cc";
import {
  formatFriendPkSummary,
  toPkPosterFieldData,
  type FriendPkSimulationReport,
} from "./FriendPkReport";
import {
  loadFriendPkOpponentCandidates,
  simulateFriendPkWithCandidate,
  toFriendPkOpponentViewModel,
  toFriendPkOpponentSceneViewModel,
  type FriendPkOpponentApi,
  type FriendPkOpponentCandidate,
  type FriendPkOpponentSource,
  type FriendPkOpponentViewModel,
} from "./FriendPkOpponentFlow";
import type { PosterFieldData } from "./PosterTemplateCatalog";
import {
  trackPkReportViewed,
  type SocialTelemetryTracker,
} from "./SocialTelemetry";

const { ccclass, property } = _decorator;

export interface FriendPkSocialApi {
  listOpponentCandidates: FriendPkOpponentApi["listOpponentCandidates"];
  simulate(request: {
    leftPlayerId: string;
    rightPlayerId: string;
    seed?: string;
  }): ReturnType<FriendPkOpponentApi["simulate"]>;
}

export interface FriendPkMvpRuntime {
  pkApi?: FriendPkSocialApi;
  telemetry?: SocialTelemetryTracker;
  getTelemetryContext?: () => {
    userId?: string;
    playerId?: string;
  };
}

@ccclass("FriendPkMvpEntry")
export class FriendPkMvpEntry extends Component {
  @property(Label)
  public summaryLabel: Label | null = null;

  @property(Label)
  public statusLabel: Label | null = null;

  private pkApi: FriendPkSocialApi | null = null;

  private currentReport: FriendPkSimulationReport | null = null;

  private opponentViewModel: FriendPkOpponentViewModel | null = null;

  private selectedOpponent: FriendPkOpponentCandidate | null = null;

  private telemetry: SocialTelemetryTracker | undefined;

  private getTelemetryContext: (() => { userId?: string; playerId?: string }) | null =
    null;

  public configure(runtime: FriendPkMvpRuntime): void {
    this.pkApi = runtime.pkApi ?? null;
    this.telemetry = runtime.telemetry;
    this.getTelemetryContext = runtime.getTelemetryContext ?? null;
  }

  public setReport(
    report: FriendPkSimulationReport,
    opponentSource: FriendPkOpponentSource | "pk_simulate" = "pk_simulate",
  ): void {
    this.currentReport = report;
    void trackPkReportViewed(
      {
        ...this.getTelemetryContext?.(),
        opponentPlayerId: report.rightPlayer.id,
        opponentSource,
        result: report.winner,
        requestId: report.reportId,
      },
      this.telemetry,
    );
    this.render();
  }

  public async loadOpponentCandidates(
    playerId: string,
    sourceGroupKey?: string,
  ): Promise<FriendPkOpponentViewModel | null> {
    if (!this.pkApi) {
      this.setStatus("PK 对手暂不可用");
      return null;
    }

    const result = await loadFriendPkOpponentCandidates({
      api: this.pkApi,
      playerId,
      sourceGroupKey,
      limit: 3,
    });

    if (result.ok === false) {
      this.setStatus(result.message);
      return null;
    }

    this.opponentViewModel = result.viewModel;
    this.selectedOpponent = result.viewModel.selectedCandidate ?? null;
    this.renderOpponentCandidates();
    this.setStatus(result.viewModel.statusText);
    return result.viewModel;
  }

  public selectOpponent(playerId: string): FriendPkOpponentCandidate | null {
    const response = this.opponentViewModel
      ? {
          playerId: this.opponentViewModel.playerId,
          sourceGroupKey: this.opponentViewModel.sourceGroupKey,
          candidates: this.opponentViewModel.rows.map((row) => ({
            playerId: row.playerId,
            playerName: row.playerName,
            rankLabel: row.rankLabel,
            rankScore: row.rankScore,
            overallPower: row.overallPower,
            source: row.source,
            reason: row.reason,
          })),
          fallbackText: this.opponentViewModel.fallbackText,
          updatedAt: this.opponentViewModel.updatedAt,
        }
      : null;

    if (!response) {
      return null;
    }

    this.opponentViewModel = toFriendPkOpponentViewModel(response, playerId);
    this.selectedOpponent = this.opponentViewModel.selectedCandidate ?? null;
    this.renderOpponentCandidates();
    return this.selectedOpponent;
  }

  public async simulateWithSelectedOpponent(
    leftPlayerId: string,
    seed?: string,
  ): Promise<FriendPkSimulationReport | null> {
    if (!this.pkApi) {
      this.setStatus("PK 暂不可用");
      return null;
    }

    const result = await simulateFriendPkWithCandidate({
      api: this.pkApi,
      playerId: leftPlayerId,
      candidate: this.selectedOpponent,
      seed,
    });

    if (result.ok === false) {
      this.setStatus(result.message);
      return null;
    }

    this.setReport(result.report, result.opponentSource);
    this.setStatus("PK 战报已生成");
    return result.report;
  }

  public async simulate(
    leftPlayerId: string,
    rightPlayerId: string,
    seed?: string,
  ): Promise<FriendPkSimulationReport | null> {
    if (!this.pkApi) {
      this.setStatus("PK 暂不可用");
      return null;
    }

    const response = await this.pkApi.simulate({
      leftPlayerId,
      rightPlayerId,
      seed,
    });

    if (!response.ok || !response.data) {
      this.setStatus(response.message || "PK 战报生成失败，请稍后重试");
      return null;
    }

    this.setReport(response.data);
    this.setStatus("PK 战报已生成");
    return response.data;
  }

  public getCurrentPosterData(): PosterFieldData | null {
    return this.currentReport ? toPkPosterFieldData(this.currentReport) : null;
  }

  private render(): void {
    if (this.summaryLabel && this.currentReport) {
      this.summaryLabel.string = formatFriendPkSummary(this.currentReport);
    }
  }

  private renderOpponentCandidates(): void {
    if (!this.summaryLabel || !this.opponentViewModel) {
      return;
    }

    const sceneViewModel = toFriendPkOpponentSceneViewModel(
      this.opponentViewModel,
      this.selectedOpponent?.playerId,
    );
    const candidateLines = sceneViewModel.rows
      .slice(0, 3)
      .map(
        (row, index) =>
          `${index + 1}. ${row.title}｜${row.sourceLabel}｜${row.buttonLabel}`,
      )
      .join("\n");
    const primaryAction = sceneViewModel.actions.primary.enabled
      ? sceneViewModel.actions.primary.label
      : "请先选择对手";

    this.summaryLabel.string = [
      sceneViewModel.title,
      sceneViewModel.subtitle,
      candidateLines,
      `按钮：${primaryAction}`,
      `次要：${sceneViewModel.actions.secondary.label}`,
      this.opponentViewModel.fallbackText,
    ]
      .filter((line) => line.length > 0)
      .join("\n");
  }

  private setStatus(message: string): void {
    if (this.statusLabel) {
      this.statusLabel.string = message;
    }
  }
}
