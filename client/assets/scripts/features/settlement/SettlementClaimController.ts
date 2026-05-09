import {
  _decorator,
  Component,
  Label,
} from "cc";
import type { ApiClient } from "../../services/api/ApiClient";
import type {
  InventoryDto,
  RewardDto,
  SettlementListMineResponse,
} from "../../services/api/ApiTypes";
import {
  getSettlementClaimErrorMessage,
  toSettlementClaimViewModel,
  type SettlementClaimViewModel,
} from "./SettlementClaimViewModel";

const { ccclass, property } = _decorator;

export interface SettlementClaimRuntime {
  api: ApiClient;
  onInventoryUpdated?: (inventory: InventoryDto) => void;
  onOpenResourceAllocation?: () => void;
}

export interface SettlementClaimState {
  settlements?: SettlementListMineResponse["settlements"];
  rewards?: RewardDto[];
}

@ccclass("SettlementClaimController")
export class SettlementClaimController extends Component {
  @property(Label)
  public summaryLabel: Label | null = null;

  @property(Label)
  public rewardListLabel: Label | null = null;

  @property(Label)
  public resultLabel: Label | null = null;

  @property(Label)
  public errorLabel: Label | null = null;

  private api: ApiClient | null = null;

  private onInventoryUpdated: ((inventory: InventoryDto) => void) | null = null;

  private onOpenResourceAllocation: (() => void) | null = null;

  private state: SettlementClaimState = {};

  private busy = false;

  private resultMessage = "";

  private errorMessage = "";

  public configure(runtime: SettlementClaimRuntime): void {
    this.api = runtime.api;
    this.onInventoryUpdated = runtime.onInventoryUpdated ?? null;
    this.onOpenResourceAllocation = runtime.onOpenResourceAllocation ?? null;
  }

  public setState(state: SettlementClaimState): void {
    this.state = state;
    this.render();
  }

  public refreshRewards(): void {
    void this.loadRewards();
  }

  public claimFirstPendingReward(): void {
    const viewModel = this.getViewModel();
    const firstReward = viewModel.pendingRewards[0];

    if (!firstReward) {
      this.setError("暂无可领取奖励");
      return;
    }

    void this.claimReward(firstReward.rewardId);
  }

  public async loadRewards(): Promise<void> {
    if (this.busy) {
      return;
    }

    if (!this.api) {
      this.setError("启动中，请稍后再试");
      return;
    }

    this.busy = true;
    this.errorMessage = "";
    this.resultMessage = "奖励加载中";
    this.render();

    const response = await this.api.settlement.listMine({});
    this.busy = false;

    if (!response.ok || !response.data) {
      this.resultMessage = "";
      this.setError(
        getSettlementClaimErrorMessage(response.errorCode, response.message),
      );
      return;
    }

    this.state = {
      settlements: response.data.settlements,
      rewards: response.data.rewards,
    };
    this.resultMessage = "奖励已刷新";
    this.errorMessage = "";
    this.render();
  }

  public async claimReward(rewardId: string): Promise<void> {
    if (this.busy) {
      return;
    }

    if (!this.api) {
      this.setError("启动中，请稍后再试");
      return;
    }

    this.busy = true;
    this.errorMessage = "";
    this.resultMessage = "领取中";
    this.render();

    const response = await this.api.settlement.claim({
      rewardId,
    });
    this.busy = false;

    if (!response.ok || !response.data) {
      this.resultMessage = "";
      this.setError(
        getSettlementClaimErrorMessage(response.errorCode, response.message),
      );
      return;
    }

    this.state = {
      settlements: this.state.settlements ?? [],
      rewards: [
        response.data.reward,
        ...(this.state.rewards ?? []).filter(
          (reward) => reward.id !== response.data?.reward.id,
        ),
      ],
    };
    this.resultMessage = `领取成功：${response.data.reward.items
      .map((item) => `${item.resourceType === "training_point" ? "训练点" : item.resourceType} +${item.amount}`)
      .join(" / ")}`;
    this.errorMessage = "";
    this.onInventoryUpdated?.(response.data.inventory);
    this.onOpenResourceAllocation?.();
    this.render();
  }

  protected start(): void {
    this.render();
  }

  private setError(message: string): void {
    this.errorMessage = message;
    this.render();
  }

  private render(): void {
    const viewModel = this.getViewModel();

    if (this.summaryLabel) {
      this.summaryLabel.string = viewModel.summaryText;
    }

    if (this.rewardListLabel) {
      this.rewardListLabel.string = formatRewardList(viewModel);
    }

    if (this.resultLabel) {
      this.resultLabel.string = this.resultMessage;
    }

    if (this.errorLabel) {
      this.errorLabel.string = this.errorMessage;
    }
  }

  private getViewModel(): SettlementClaimViewModel {
    return toSettlementClaimViewModel({
      settlements: this.state.settlements ?? [],
      rewards: this.state.rewards ?? [],
    });
  }
}

function formatRewardList(viewModel: SettlementClaimViewModel): string {
  const pendingText = viewModel.pendingRewards.map(
    (reward, index) =>
      `${index + 1}. ${reward.rewardText} · ${reward.settledAtText} · ${reward.actionLabel}`,
  );
  const claimedText = viewModel.claimedRewards.map(
    (reward, index) =>
      `已领取${index + 1}. ${reward.rewardText} · ${reward.settledAtText}`,
  );
  const lines = [...pendingText, ...claimedText];

  return lines.length > 0 ? lines.join("\n") : viewModel.emptyText;
}
