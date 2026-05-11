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
import type { PosterFieldData } from "./PosterTemplateCatalog";

const { ccclass, property } = _decorator;

export interface FriendPkSocialApi {
  simulate(request: {
    leftPlayerId: string;
    rightPlayerId: string;
    seed?: string;
  }): Promise<{
    ok: boolean;
    data?: FriendPkSimulationReport;
    message?: string;
  }>;
}

export interface FriendPkMvpRuntime {
  pkApi?: FriendPkSocialApi;
}

@ccclass("FriendPkMvpEntry")
export class FriendPkMvpEntry extends Component {
  @property(Label)
  public summaryLabel: Label | null = null;

  @property(Label)
  public statusLabel: Label | null = null;

  private pkApi: FriendPkSocialApi | null = null;

  private currentReport: FriendPkSimulationReport | null = null;

  public configure(runtime: FriendPkMvpRuntime): void {
    this.pkApi = runtime.pkApi ?? null;
  }

  public setReport(report: FriendPkSimulationReport): void {
    this.currentReport = report;
    this.render();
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
      this.setStatus(response.message || "PK 模拟失败");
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

  private setStatus(message: string): void {
    if (this.statusLabel) {
      this.statusLabel.string = message;
    }
  }
}
