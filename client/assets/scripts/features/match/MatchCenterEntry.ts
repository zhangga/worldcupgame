import {
  _decorator,
  Button,
  Component,
  Label,
  Node,
  UITransform,
  Vec3,
} from "cc";
import type { ApiClient } from "../../services/api/ApiClient";
import type {
  MatchGetDetailResponse,
  MatchOutcome,
  PlayerDto,
} from "../../services/api/ApiTypes";
import {
  getOutcomeLabel,
  toMatchDetailViewModel,
  toMatchListItemViewModel,
  type MatchDetailViewModel,
  type MatchListItemViewModel,
} from "./MatchViewModels";
import { L1PredictionController } from "../prediction/L1PredictionController";

const { ccclass, property } = _decorator;

export type {
  MatchDetailViewModel,
  MatchListItemViewModel,
};
export { toMatchDetailViewModel, toMatchListItemViewModel };

interface MatchButtonBinding {
  node: Node;
  label: Label;
}

interface MatchDetailState {
  loading: boolean;
  submitting: boolean;
  detail?: MatchGetDetailResponse;
  errorMessage?: string;
}

export interface MatchCenterRuntime {
  api: ApiClient;
  onOpenPlayerHome?: () => void;
}

export interface MatchCenterState {
  loading: boolean;
  matches: readonly MatchGetDetailResponse["match"][];
  serverTime?: string;
  player?: PlayerDto;
}

@ccclass("MatchCenterEntry")
export class MatchCenterEntry extends Component {
  @property(Label)
  public titleLabel: Label | null = null;

  @property(Label)
  public matchListLabel: Label | null = null;

  @property(Label)
  public detailLabel: Label | null = null;

  @property(Label)
  public emptyLabel: Label | null = null;

  @property(Label)
  public errorLabel: Label | null = null;

  private api: ApiClient | null = null;

  private onOpenPlayerHome: (() => void) | null = null;

  private readonly l1PredictionController = new L1PredictionController();

  private state: MatchCenterState = {
    loading: true,
    matches: [],
  };

  private detailState: MatchDetailState = {
    loading: false,
    submitting: false,
  };

  private fallbackUiCreated = false;

  private matchButtons: MatchButtonBinding[] = [];

  private detailButtons: MatchButtonBinding[] = [];

  public configure(runtime: MatchCenterRuntime): void {
    this.api = runtime.api;
    this.onOpenPlayerHome = runtime.onOpenPlayerHome ?? null;
    this.l1PredictionController.configure({
      api: runtime.api,
      getPlayerId: () => this.state.player?.id,
    });
  }

  public setState(state: MatchCenterState): void {
    this.state = state;
    this.render();
  }

  public openPlayerHome(): void {
    this.onOpenPlayerHome?.();
  }

  public openFirstMatch(): void {
    void this.openMatchByIndex(0);
  }

  public openSecondMatch(): void {
    void this.openMatchByIndex(1);
  }

  public openThirdMatch(): void {
    void this.openMatchByIndex(2);
  }

  public openFourthMatch(): void {
    void this.openMatchByIndex(3);
  }

  public async openMatchByIndex(index: number): Promise<void> {
    const match = this.state.matches[index];

    if (!match) {
      this.setDetailError("比赛不存在或已下线");
      return;
    }

    await this.openMatch(match.id);
  }

  public async openMatch(matchId: string): Promise<void> {
    if (!this.api) {
      this.setDetailError("启动中，请稍后再试");
      return;
    }

    this.detailState = {
      loading: true,
      submitting: false,
    };
    this.render();

    const response = await this.api.match.getDetail({
      matchId,
    });

    if (!response.ok || !response.data) {
      this.detailState = {
        loading: false,
        submitting: false,
        errorMessage:
          response.errorCode === "MATCH_NOT_FOUND"
            ? "比赛不存在或已下线"
            : response.message || "读取比赛详情失败",
      };
      this.render();
      return;
    }

    this.detailState = {
      loading: false,
      submitting: false,
      detail: response.data,
    };
    this.render();
  }

  public backToMatchList(): void {
    this.detailState = {
      loading: false,
      submitting: false,
    };
    this.render();
  }

  public submitHomeWin(): void {
    void this.submitL1Prediction("home_win");
  }

  public submitDraw(): void {
    void this.submitL1Prediction("draw");
  }

  public submitAwayWin(): void {
    void this.submitL1Prediction("away_win");
  }

  protected start(): void {
    this.render();
  }

  private async submitL1Prediction(outcome: MatchOutcome): Promise<void> {
    const detail = this.detailState.detail;

    if (!detail) {
      this.setDetailError("请先选择比赛");
      return;
    }

    const viewModel = toMatchDetailViewModel(detail);

    if (!viewModel.canSubmitPrediction) {
      this.setDetailError("比赛已锁盘");
      return;
    }

    if (viewModel.l1Prediction) {
      this.setDetailError("该层预测已提交");
      return;
    }

    this.detailState = {
      ...this.detailState,
      submitting: true,
      errorMessage: "",
    };
    this.render();

    const result = await this.l1PredictionController.submit(detail.match.id, outcome);

    if (!result.ok || !result.prediction) {
      this.detailState = {
        ...this.detailState,
        submitting: false,
        detail:
          result.errorCode === "MATCH_LOCKED"
            ? {
                ...detail,
                canSubmitPrediction: false,
              }
            : detail,
        errorMessage: result.message,
      };
      this.render();
      return;
    }

    this.detailState = {
      loading: false,
      submitting: false,
      detail: {
        ...detail,
        myPredictions: [...detail.myPredictions, result.prediction],
      },
      errorMessage: result.message,
    };
    this.render();
  }

  private setDetailError(message: string): void {
    this.detailState = {
      ...this.detailState,
      loading: false,
      submitting: false,
      errorMessage: message,
    };
    this.render();
  }

  private render(): void {
    this.ensureFallbackUi();

    const showingDetail = Boolean(
      this.detailState.loading ||
        this.detailState.detail ||
        this.detailState.errorMessage,
    );

    if (this.titleLabel) {
      this.titleLabel.string = showingDetail
        ? "比赛详情"
        : this.state.player
          ? `${this.state.player.name} 的今日赛程`
          : "今日赛程";
    }

    if (this.matchListLabel) {
      this.matchListLabel.node.active = !showingDetail;
      this.matchListLabel.string = this.getMatchListText();
    }

    if (this.detailLabel) {
      this.detailLabel.node.active = showingDetail;
      this.detailLabel.string = this.getDetailText();
    }

    if (this.emptyLabel) {
      this.emptyLabel.node.active = !showingDetail;
      this.emptyLabel.string =
        !this.state.loading && this.state.matches.length === 0
          ? "今天暂无可预测比赛"
          : "";
    }

    if (this.errorLabel) {
      this.errorLabel.string = this.detailState.errorMessage || "";
    }

    this.renderMatchButtons(showingDetail);
    this.renderDetailButtons(showingDetail);
  }

  private getMatchListText(): string {
    if (this.state.loading) {
      return "赛程加载中";
    }

    if (!this.state.serverTime || this.state.matches.length === 0) {
      return "";
    }

    return this.state.matches
      .map((match, index) => {
        const item = toMatchListItemViewModel(match, this.state.serverTime || "");

        return `${index + 1}. ${item.title}\n开赛 ${item.kickoffText} · 锁盘 ${item.lockAtText} · ${item.statusLabel}`;
      })
      .join("\n\n");
  }

  private getDetailText(): string {
    if (this.detailState.loading) {
      return "比赛详情加载中";
    }

    const detail = this.detailState.detail;

    if (!detail) {
      return "";
    }

    const viewModel = toMatchDetailViewModel(detail);
    const l1Text = viewModel.l1Prediction
      ? `L1 已提交：${getOutcomeLabel(viewModel.l1Prediction.pick.outcome)}`
      : viewModel.canSubmitPrediction
        ? "L1 可提交"
        : "L1 已锁盘";
    const predictionsText =
      viewModel.myPredictions.length > 0
        ? viewModel.myPredictions
            .map((prediction) => {
              return `${prediction.level} ${getOutcomeLabel(prediction.pick.outcome)} ${prediction.status}`;
            })
            .join("，")
        : "暂无";

    return [
      viewModel.title,
      `serverTime ${viewModel.serverTimeText}`,
      `lockAt ${viewModel.lockAtText}`,
      `canSubmitPrediction ${viewModel.canSubmitPrediction ? "true" : "false"}`,
      `状态 ${viewModel.statusLabel}`,
      `myPredictions ${predictionsText}`,
      l1Text,
    ].join("\n");
  }

  private renderMatchButtons(showingDetail: boolean): void {
    this.matchButtons.forEach((button, index) => {
      const match = this.state.matches[index];
      button.node.active = !showingDetail && Boolean(match);

      if (!match || !this.state.serverTime) {
        button.label.string = `第 ${index + 1} 场`;
        return;
      }

      const item = toMatchListItemViewModel(match, this.state.serverTime);
      button.label.string = `${index + 1}. ${item.homeTeamName} - ${item.awayTeamName}`;
    });
  }

  private renderDetailButtons(showingDetail: boolean): void {
    const detail = this.detailState.detail;
    const viewModel = detail ? toMatchDetailViewModel(detail) : undefined;
    const canSubmit =
      showingDetail &&
      Boolean(viewModel?.canSubmitPrediction) &&
      !viewModel?.l1Prediction &&
      !this.detailState.submitting;

    this.detailButtons.forEach((button, index) => {
      const isBackButton = index === 0;
      button.node.active = showingDetail && (isBackButton || canSubmit);
    });
  }

  private ensureFallbackUi(): void {
    if (!this.titleLabel) {
      this.titleLabel = this.createLabel("MatchTitleLabel", "", 0, -104, 24, 640);
    }

    if (!this.matchListLabel) {
      this.matchListLabel = this.createLabel("MatchListLabel", "", 0, -190, 18, 680);
    }

    if (!this.detailLabel) {
      this.detailLabel = this.createLabel("MatchDetailLabel", "", 0, -190, 18, 680);
    }

    if (!this.emptyLabel) {
      this.emptyLabel = this.createLabel("MatchEmptyLabel", "", 0, -260, 18, 640);
    }

    if (!this.errorLabel) {
      this.errorLabel = this.createLabel("MatchErrorLabel", "", 0, -344, 18, 640);
    }

    if (this.fallbackUiCreated) {
      return;
    }

    this.matchButtons = [
      this.createButton("MatchButton1", "第 1 场", -210, -292, () => {
        void this.openMatchByIndex(0);
      }),
      this.createButton("MatchButton2", "第 2 场", 210, -292, () => {
        void this.openMatchByIndex(1);
      }),
      this.createButton("MatchButton3", "第 3 场", -210, -340, () => {
        void this.openMatchByIndex(2);
      }),
      this.createButton("MatchButton4", "第 4 场", 210, -340, () => {
        void this.openMatchByIndex(3);
      }),
    ];
    this.detailButtons = [
      this.createButton("BackToMatchListButton", "返回赛程", -225, -304, () => {
        this.backToMatchList();
      }),
      this.createButton("SubmitHomeWinButton", "主胜", -75, -304, () => {
        this.submitHomeWin();
      }),
      this.createButton("SubmitDrawButton", "平局", 75, -304, () => {
        this.submitDraw();
      }),
      this.createButton("SubmitAwayWinButton", "客胜", 225, -304, () => {
        this.submitAwayWin();
      }),
    ];
    this.fallbackUiCreated = true;
  }

  private createLabel(
    name: string,
    value: string,
    x: number,
    y: number,
    fontSize: number,
    width: number,
  ): Label {
    const labelNode = new Node(name);
    labelNode.parent = this.node;
    labelNode.setPosition(new Vec3(x, y, 0));
    labelNode.addComponent(UITransform).setContentSize(width, 160);

    const label = labelNode.addComponent(Label);
    label.string = value;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 6;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;

    return label;
  }

  private createButton(
    name: string,
    value: string,
    x: number,
    y: number,
    onClick: () => void,
  ): MatchButtonBinding {
    const buttonNode = new Node(name);
    buttonNode.parent = this.node;
    buttonNode.setPosition(new Vec3(x, y, 0));
    buttonNode.addComponent(UITransform).setContentSize(180, 44);
    buttonNode.addComponent(Button);
    buttonNode.on(Button.EventType.CLICK, onClick, this);

    const label = buttonNode.addComponent(Label);
    label.string = value;
    label.fontSize = 18;
    label.lineHeight = 24;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;

    return {
      node: buttonNode,
      label,
    };
  }
}
