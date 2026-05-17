import {
  _decorator,
  Component,
  Label,
  Node,
} from "cc";
import type { ApiClient } from "../../services/api/ApiClient";
import type {
  MatchGetDetailResponse,
  MatchOutcome,
  PlayerDto,
  PredictionDto,
  PredictionLevel,
} from "../../services/api/ApiTypes";
import {
  getPredictionLevelLabel,
  getPredictionPickSummary,
  toMatchDetailViewModel,
  toMatchListItemViewModel,
  type MatchDetailViewModel,
  type MatchListItemViewModel,
} from "./MatchViewModels";
import {
  MatchPredictionController,
  type PredictionSubmitResult,
  type StablePredictionEvent,
  type PredictionTelemetryTracker,
} from "../prediction/MatchPredictionController";
import {
  trackMatchViewed,
  type MatchTelemetryTracker,
} from "./MatchTelemetry";
import {
  createGameButton,
  createGameCard,
  createGameChip,
  createGameLabel,
  type GameButtonBinding,
} from "../../ui/GameUiFactory";
import {
  GAME_UI_DIMENSIONS,
  GAME_UI_TYPOGRAPHY,
} from "../../ui/GameUiTheme";
import { playPressFeedback } from "../../ui/GameUiMotion";

const { ccclass, property } = _decorator;

const PORTRAIT_SAFE_WIDTH = 640;
const PORTRAIT_BUTTON_WIDTH = 280;
const PORTRAIT_BUTTON_HEIGHT = 52;
const PORTRAIT_SMALL_BUTTON_WIDTH = 190;
const PORTRAIT_SMALL_BUTTON_HEIGHT = 48;

export type {
  MatchDetailViewModel,
  MatchListItemViewModel,
};
export { toMatchDetailViewModel, toMatchListItemViewModel };

interface MatchButtonBinding {
  node: Node;
  label: Label;
}

interface MatchDetailButtonBinding extends MatchButtonBinding {
  alwaysVisible?: boolean;
  level?: PredictionLevel;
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
  getSourceGroupKey?: (matchId: string) => string | undefined;
  telemetry?: MatchTelemetryTracker & PredictionTelemetryTracker;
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

  private telemetry:
    | (MatchTelemetryTracker & PredictionTelemetryTracker)
    | undefined;

  private onOpenPlayerHome: (() => void) | null = null;

  private readonly predictionController = new MatchPredictionController();

  private state: MatchCenterState = {
    loading: true,
    matches: [],
  };

  private detailState: MatchDetailState = {
    loading: false,
    submitting: false,
  };

  private fallbackUiCreated = false;

  private matchListCard: Node | null = null;

  private matchDetailCard: Node | null = null;

  private predictionPanelCard: Node | null = null;

  private matchListBadgeLabel: Label | null = null;

  private matchDetailBadgeLabel: Label | null = null;

  private predictionBoardTitleLabel: Label | null = null;

  private matchButtons: MatchButtonBinding[] = [];

  private playerHomeButton: MatchButtonBinding | null = null;

  private detailButtons: MatchDetailButtonBinding[] = [];

  public configure(runtime: MatchCenterRuntime): void {
    this.api = runtime.api;
    this.telemetry = runtime.telemetry;
    this.onOpenPlayerHome = runtime.onOpenPlayerHome ?? null;
    this.predictionController.configure({
      api: runtime.api,
      getUserId: () => this.state.player?.userId,
      getPlayerId: () => this.state.player?.id,
      getSourceGroupKey: runtime.getSourceGroupKey,
      telemetry: runtime.telemetry,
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
    void trackMatchViewed(response.data, this.state.player, this.telemetry);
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

  public submitL2HomeScore(): void {
    void this.submitL2Prediction(1, 0);
  }

  public submitL2DrawScore(): void {
    void this.submitL2Prediction(1, 1);
  }

  public submitL2AwayScore(): void {
    void this.submitL2Prediction(0, 1);
  }

  public submitL3CleanSheet(): void {
    void this.submitL3Prediction(1, 0, "clean_sheet");
  }

  public submitL3RedCard(): void {
    void this.submitL3Prediction(1, 1, "red_card");
  }

  public submitL3LateGoal(): void {
    void this.submitL3Prediction(2, 1, "late_goal");
  }

  public submitSuperCleanSheet(): void {
    void this.submitSuperPrediction(1, 0, "clean_sheet");
  }

  public submitSuperRedCard(): void {
    void this.submitSuperPrediction(1, 1, "red_card");
  }

  public submitSuperLateGoal(): void {
    void this.submitSuperPrediction(2, 1, "late_goal");
  }

  protected start(): void {
    this.render();
  }

  private async submitL1Prediction(outcome: MatchOutcome): Promise<void> {
    await this.submitPrediction("L1", (matchId) =>
      this.predictionController.submitL1Outcome(matchId, outcome),
    );
  }

  private async submitL2Prediction(
    homeScore: number,
    awayScore: number,
  ): Promise<void> {
    await this.submitPrediction("L2", (matchId) =>
      this.predictionController.submitL2Score(matchId, homeScore, awayScore),
    );
  }

  private async submitL3Prediction(
    homeScore: number,
    awayScore: number,
    specialEvent: StablePredictionEvent,
  ): Promise<void> {
    await this.submitPrediction("L3", (matchId) =>
      this.predictionController.submitL3Event(
        matchId,
        homeScore,
        awayScore,
        specialEvent,
      ),
    );
  }

  private async submitSuperPrediction(
    homeScore: number,
    awayScore: number,
    specialEvent: StablePredictionEvent,
  ): Promise<void> {
    await this.submitPrediction("SUPER", (matchId) =>
      this.predictionController.submitSuperEvent(
        matchId,
        homeScore,
        awayScore,
        specialEvent,
      ),
    );
  }

  private async submitPrediction(
    level: PredictionLevel,
    submitter: (matchId: string) => Promise<PredictionSubmitResult>,
  ): Promise<void> {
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

    if (this.getSubmittedPrediction(viewModel, level)) {
      this.setDetailError("该层预测已提交");
      return;
    }

    this.detailState = {
      ...this.detailState,
      submitting: true,
      errorMessage: "",
    };
    this.render();

    const result = await submitter(detail.match.id);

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

    if (this.matchListCard) {
      this.matchListCard.active = !showingDetail;
    }

    if (this.matchDetailCard) {
      this.matchDetailCard.active = showingDetail;
    }

    if (this.predictionPanelCard) {
      this.predictionPanelCard.active = showingDetail;
    }

    this.renderSceneBadges(showingDetail);

    this.renderMatchButtons(showingDetail);
    this.renderPlayerHomeButton();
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
    const levelTexts = [
      this.getLevelStateText("L1", viewModel.l1Prediction, viewModel.canSubmitPrediction),
      this.getLevelStateText("L2", viewModel.l2Prediction, viewModel.canSubmitPrediction),
      this.getLevelStateText("L3", viewModel.l3Prediction, viewModel.canSubmitPrediction),
      this.getLevelStateText(
        "SUPER",
        viewModel.superPrediction,
        viewModel.canSubmitPrediction,
      ),
    ];
    return [
      `${viewModel.title} · ${viewModel.statusLabel}`,
      `服务端 ${viewModel.serverTimeText} · 锁盘 ${viewModel.lockAtText}`,
      `提交 ${viewModel.canSubmitPrediction ? "可提交" : "已锁盘"} · 已预测 ${viewModel.myPredictions.length}/4`,
      levelTexts[0],
      levelTexts[1],
      levelTexts[2],
      levelTexts[3],
    ].join("\n");
  }

  private getLevelStateText(
    level: PredictionLevel,
    prediction: PredictionDto | undefined,
    canSubmitPrediction: boolean,
  ): string {
    const levelLabel = getPredictionLevelLabel(level);

    if (prediction) {
      return `${levelLabel} 已提交：${getPredictionPickSummary(prediction)}`;
    }

    if (!canSubmitPrediction) {
      return `${levelLabel} 已锁盘`;
    }

    if (level === "SUPER") {
      return `${levelLabel} 可提交：高风险高奖励`;
    }

    return `${levelLabel} 可提交`;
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

  private renderPlayerHomeButton(): void {
    if (!this.playerHomeButton) {
      return;
    }

    this.playerHomeButton.node.active = Boolean(
      this.onOpenPlayerHome && this.state.player,
    );
  }

  private renderDetailButtons(showingDetail: boolean): void {
    const detail = this.detailState.detail;
    const viewModel = detail ? toMatchDetailViewModel(detail) : undefined;

    this.detailButtons.forEach((button) => {
      const canSubmitLevel =
        Boolean(viewModel?.canSubmitPrediction) &&
        Boolean(button.level) &&
        !this.getSubmittedPrediction(viewModel, button.level) &&
        !this.detailState.submitting;

      button.node.active =
        showingDetail && Boolean(button.alwaysVisible || canSubmitLevel);
    });
  }

  private renderSceneBadges(showingDetail: boolean): void {
    if (this.matchListBadgeLabel) {
      this.matchListBadgeLabel.node.parent!.active = !showingDetail;
      this.matchListBadgeLabel.string = this.state.loading
        ? "赛程加载中"
        : `${this.state.matches.length} 场可预测`;
    }

    if (!this.matchDetailBadgeLabel) {
      if (this.predictionBoardTitleLabel) {
        this.predictionBoardTitleLabel.node.parent!.active = showingDetail;
      }
      return;
    }

    this.matchDetailBadgeLabel.node.parent!.active = showingDetail;
    if (this.predictionBoardTitleLabel) {
      this.predictionBoardTitleLabel.node.parent!.active = showingDetail;
    }

    if (this.detailState.loading) {
      this.matchDetailBadgeLabel.string = "读取比赛";
      return;
    }

    const detail = this.detailState.detail;

    if (!detail) {
      this.matchDetailBadgeLabel.string = "未选择";
      return;
    }

    const viewModel = toMatchDetailViewModel(detail);
    this.matchDetailBadgeLabel.string = viewModel.canSubmitPrediction
      ? "赛前可提交"
      : "已锁盘";
  }

  private getSubmittedPrediction(
    viewModel: MatchDetailViewModel | undefined,
    level: PredictionLevel | undefined,
  ): PredictionDto | undefined {
    if (!viewModel || !level) {
      return undefined;
    }

    if (level === "L1") {
      return viewModel.l1Prediction;
    }

    if (level === "L2") {
      return viewModel.l2Prediction;
    }

    if (level === "L3") {
      return viewModel.l3Prediction;
    }

    return viewModel.superPrediction;
  }

  private ensureFallbackUi(): void {
    if (!this.titleLabel) {
      this.titleLabel = this.createLabel(
        "MatchTitleLabel",
        "",
        0,
        530,
        GAME_UI_TYPOGRAPHY.title,
        PORTRAIT_SAFE_WIDTH,
        72,
      );
    }

    if (!this.matchListLabel) {
      this.matchListLabel = this.createLabel(
        "MatchListLabel",
        "",
        0,
        285,
        GAME_UI_TYPOGRAPHY.body,
        PORTRAIT_SAFE_WIDTH,
        360,
        Label.VerticalAlign.TOP,
      );
    }

    if (!this.detailLabel) {
      this.detailLabel = this.createLabel(
        "MatchDetailLabel",
        "",
        0,
        315,
        GAME_UI_TYPOGRAPHY.body,
        PORTRAIT_SAFE_WIDTH,
        240,
        Label.VerticalAlign.TOP,
      );
    }

    if (!this.emptyLabel) {
      this.emptyLabel = this.createLabel(
        "MatchEmptyLabel",
        "",
        0,
        45,
        GAME_UI_TYPOGRAPHY.section,
        PORTRAIT_SAFE_WIDTH,
        72,
      );
    }

    if (!this.errorLabel) {
      this.errorLabel = this.createLabel(
        "MatchErrorLabel",
        "",
        0,
        135,
        GAME_UI_TYPOGRAPHY.small,
        PORTRAIT_SAFE_WIDTH,
        56,
      );
    }

    if (this.fallbackUiCreated) {
      return;
    }

    this.matchListCard = createGameCard({
      name: "MatchListGameCard",
      parent: this.node,
      x: 0,
      y: 180,
      width: 640,
      height: 560,
      fill: "card",
      stroke: "white",
      alpha: 232,
      shadow: true,
    });
    this.matchListCard.setSiblingIndex(0);
    this.matchDetailCard = createGameCard({
      name: "MatchDetailGameCard",
      parent: this.node,
      x: 0,
      y: 250,
      width: 640,
      height: 430,
      fill: "card",
      stroke: "accent",
      alpha: 234,
      shadow: true,
    });
    this.matchDetailCard.setSiblingIndex(0);
    this.predictionPanelCard = createGameCard({
      name: "PredictionTacticalCard",
      parent: this.node,
      x: 0,
      y: -95,
      width: 640,
      height: 370,
      fill: "cardGreen",
      stroke: "white",
      alpha: 228,
      shadow: true,
    });
    this.predictionPanelCard.setSiblingIndex(0);
    this.matchListBadgeLabel = createGameChip({
      name: "MatchScheduleBadge",
      parent: this.node,
      text: "赛程加载中",
      x: 0,
      y: 435,
      width: 180,
      height: 36,
      fill: "navy",
      color: "white",
    });
    this.matchDetailBadgeLabel = createGameChip({
      name: "MatchDetailStatusBadge",
      parent: this.node,
      text: "赛前可提交",
      x: 0,
      y: 435,
      width: 190,
      height: 36,
      fill: "teal",
      color: "white",
    });
    this.predictionBoardTitleLabel = createGameChip({
      name: "PredictionBoardTitle",
      parent: this.node,
      text: "预测战术板",
      x: 0,
      y: 133,
      width: 190,
      height: 34,
      fill: "primaryDark",
      color: "white",
    });
    this.matchButtons = [
      this.createButton("MatchButton1", "第 1 场", 0, 20, () => {
        void this.openMatchByIndex(0);
      }, PORTRAIT_BUTTON_WIDTH, PORTRAIT_BUTTON_HEIGHT, 18, "secondary"),
      this.createButton("MatchButton2", "第 2 场", 0, -55, () => {
        void this.openMatchByIndex(1);
      }, PORTRAIT_BUTTON_WIDTH, PORTRAIT_BUTTON_HEIGHT, 18, "secondary"),
      this.createButton("MatchButton3", "第 3 场", 0, -130, () => {
        void this.openMatchByIndex(2);
      }, PORTRAIT_BUTTON_WIDTH, PORTRAIT_BUTTON_HEIGHT, 18, "secondary"),
      this.createButton("MatchButton4", "第 4 场", 0, -205, () => {
        void this.openMatchByIndex(3);
      }, PORTRAIT_BUTTON_WIDTH, PORTRAIT_BUTTON_HEIGHT, 18, "secondary"),
    ];
    this.playerHomeButton = this.createButton(
      "OpenPlayerHomeButton",
      "球员主页",
      0,
      -520,
      () => {
        this.openPlayerHome();
      },
      220,
      54,
      18,
      "primary",
    );
    this.detailButtons = [
      {
        ...this.createButton("BackToMatchListButton", "返回赛程", 0, -520, () => {
          this.backToMatchList();
        }, 220, 54, 18, "ghost"),
        alwaysVisible: true,
      },
      {
        ...this.createButton("SubmitHomeWinButton", "主胜", -210, 70, () => {
          this.submitHomeWin();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 16, "primary"),
        level: "L1",
      },
      {
        ...this.createButton("SubmitDrawButton", "平局", 0, 70, () => {
          this.submitDraw();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 16, "secondary"),
        level: "L1",
      },
      {
        ...this.createButton("SubmitAwayWinButton", "客胜", 210, 70, () => {
          this.submitAwayWin();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 16, "primary"),
        level: "L1",
      },
      {
        ...this.createButton("SubmitL2HomeScoreButton", "L2 1-0", -210, 0, () => {
          this.submitL2HomeScore();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 16, "secondary"),
        level: "L2",
      },
      {
        ...this.createButton("SubmitL2DrawScoreButton", "L2 1-1", 0, 0, () => {
          this.submitL2DrawScore();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 16, "secondary"),
        level: "L2",
      },
      {
        ...this.createButton("SubmitL2AwayScoreButton", "L2 0-1", 210, 0, () => {
          this.submitL2AwayScore();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 16, "secondary"),
        level: "L2",
      },
      {
        ...this.createButton("SubmitL3CleanSheetButton", "L3 1-0零封", -210, -70, () => {
          this.submitL3CleanSheet();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 15, "accent"),
        level: "L3",
      },
      {
        ...this.createButton("SubmitL3RedCardButton", "L3 1-1红牌", 0, -70, () => {
          this.submitL3RedCard();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 15, "accent"),
        level: "L3",
      },
      {
        ...this.createButton("SubmitL3LateGoalButton", "L3 2-1 80+", 210, -70, () => {
          this.submitL3LateGoal();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 15, "accent"),
        level: "L3",
      },
      {
        ...this.createButton(
          "SubmitSuperCleanSheetButton",
          "SUPER 1-0零封",
          -210,
          -140,
          () => {
            this.submitSuperCleanSheet();
          },
          PORTRAIT_SMALL_BUTTON_WIDTH,
          PORTRAIT_SMALL_BUTTON_HEIGHT,
          14,
          "danger",
        ),
        level: "SUPER",
      },
      {
        ...this.createButton("SubmitSuperRedCardButton", "SUPER 1-1红牌", 0, -140, () => {
          this.submitSuperRedCard();
        }, PORTRAIT_SMALL_BUTTON_WIDTH, PORTRAIT_SMALL_BUTTON_HEIGHT, 14, "danger"),
        level: "SUPER",
      },
      {
        ...this.createButton(
          "SubmitSuperLateGoalButton",
          "SUPER 2-1 80+",
          210,
          -140,
          () => {
            this.submitSuperLateGoal();
          },
          PORTRAIT_SMALL_BUTTON_WIDTH,
          PORTRAIT_SMALL_BUTTON_HEIGHT,
          14,
          "danger",
        ),
        level: "SUPER",
      },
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
    height = 160,
    verticalAlign = Label.VerticalAlign.CENTER,
  ): Label {
    return createGameLabel({
      name,
      parent: this.node,
      text: value,
      x,
      y,
      width,
      height,
      fontSize,
      color: "ink",
      verticalAlign,
    });
  }

  private createButton(
    name: string,
    value: string,
    x: number,
    y: number,
    onClick: () => void,
    width = 180,
    height = 44,
    fontSize = 18,
    variant: "primary" | "secondary" | "accent" | "danger" | "ghost" = "primary",
  ): MatchButtonBinding {
    const binding: GameButtonBinding = createGameButton({
      name,
      parent: this.node,
      label: value,
      x,
      y,
      width,
      height: Math.max(height, GAME_UI_DIMENSIONS.touchTargetMin),
      fontSize,
      variant,
      target: this,
      onClick: () => {
        playPressFeedback(binding.node);
        onClick();
      },
    });

    return {
      node: binding.node,
      label: binding.label,
    };
  }
}
