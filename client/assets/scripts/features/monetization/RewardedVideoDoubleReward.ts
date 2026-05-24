import type {
  ApiResponse,
  InventoryDto,
  RewardDto,
  RewardItemDto,
} from "../../services/api/ApiTypes";
import {
  trackRewardedVideoCompleted,
  type MonetizationTelemetryTracker,
} from "./MonetizationTelemetry";

export const REWARDED_VIDEO_DOUBLE_SCENE = "settlement_double_reward";

export interface AdRewardGrantPreview {
  items: RewardItemDto[];
  rewardText: string;
}

export interface AdRewardGrantRecord {
  id: string;
  rewardId: string;
  adScene: typeof REWARDED_VIDEO_DOUBLE_SCENE;
  items: RewardItemDto[];
  status?: "granted";
}

export interface AdVerifyRewardResponse {
  eligible: boolean;
  rewardId: string;
  adScene: typeof REWARDED_VIDEO_DOUBLE_SCENE;
  watchId?: string;
  grantStatus?: "already_granted";
  grant?: AdRewardGrantRecord;
  grantPreview: AdRewardGrantPreview;
  verifiedAt?: string;
}

export interface AdGrantRewardResponse {
  grantStatus: "granted" | "already_granted";
  grant: AdRewardGrantRecord;
  inventory?: InventoryDto;
}

export interface RewardedVideoDoubleAdApi {
  verifyReward(request: {
    rewardId: string;
    adScene: typeof REWARDED_VIDEO_DOUBLE_SCENE;
  }): Promise<ApiResponse<AdVerifyRewardResponse>>;
  grantReward(request: {
    rewardId: string;
    adScene: typeof REWARDED_VIDEO_DOUBLE_SCENE;
    watchId: string;
  }): Promise<ApiResponse<AdGrantRewardResponse>>;
}

export interface RewardedVideoAdapter {
  showRewardedVideo(request: {
    adScene: typeof REWARDED_VIDEO_DOUBLE_SCENE;
    rewardId: string;
    watchId: string;
  }): Promise<RewardedVideoWatchResult>;
}

export interface RewardedVideoWatchResult {
  completed: boolean;
  reason?: "closed" | "load_failed" | "show_failed" | "unavailable";
  message?: string;
}

export type RewardedVideoDoubleRewardStatus =
  | "granted"
  | "already_granted"
  | "not_eligible"
  | "not_completed"
  | "ad_failed"
  | "server_error";

export interface RewardedVideoDoubleRewardResult {
  status: RewardedVideoDoubleRewardStatus;
  message: string;
  rewardId: string;
  grant?: AdRewardGrantRecord;
  inventory?: InventoryDto;
}

export interface RewardedVideoDoubleRewardControllerOptions {
  adApi: RewardedVideoDoubleAdApi;
  videoAd: RewardedVideoAdapter;
  telemetry?: MonetizationTelemetryTracker;
}

export class RewardedVideoDoubleRewardController {
  private readonly adApi: RewardedVideoDoubleAdApi;

  private readonly videoAd: RewardedVideoAdapter;

  private readonly telemetry: MonetizationTelemetryTracker | undefined;

  public constructor(options: RewardedVideoDoubleRewardControllerOptions) {
    this.adApi = options.adApi;
    this.videoAd = options.videoAd;
    this.telemetry = options.telemetry;
  }

  public async requestDoubleReward(
    reward: RewardDto,
  ): Promise<RewardedVideoDoubleRewardResult> {
    if (!canShowSettlementDoubleReward(reward)) {
      return makeClientResult({
        status: "not_eligible",
        message: "该奖励暂不支持视频翻倍",
        rewardId: reward.id,
      });
    }

    const verified = await this.adApi.verifyReward({
      rewardId: reward.id,
      adScene: REWARDED_VIDEO_DOUBLE_SCENE,
    });

    if (!verified.ok || !verified.data) {
      return makeClientResult({
        status: "server_error",
        message: verified.message || "广告奖励校验失败",
        rewardId: reward.id,
      });
    }

    if (verified.data.grantStatus === "already_granted" && verified.data.grant) {
      return makeClientResult({
        status: "already_granted",
        message: "视频翻倍奖励已领取",
        rewardId: reward.id,
        grant: verified.data.grant,
      });
    }

    if (!verified.data.eligible || !verified.data.watchId) {
      return makeClientResult({
        status: "not_eligible",
        message: "该奖励暂不支持视频翻倍",
        rewardId: reward.id,
      });
    }

    const watchResult = await this.showRewardedVideoSafely({
      rewardId: reward.id,
      watchId: verified.data.watchId,
    });

    if (!watchResult.completed) {
      return makeClientResult({
        status: watchResult.reason === "closed" ? "not_completed" : "ad_failed",
        message:
          watchResult.reason === "closed"
            ? "完整观看后才能领取翻倍奖励"
            : watchResult.message || "广告暂不可用，请稍后再试",
        rewardId: reward.id,
      });
    }

    void trackRewardedVideoCompleted(
      {
        userId: reward.userId,
        rewardId: reward.id,
        adScene: REWARDED_VIDEO_DOUBLE_SCENE,
        watchStatus: "completed",
      },
      this.telemetry,
    );

    const granted = await this.adApi.grantReward({
      rewardId: reward.id,
      adScene: REWARDED_VIDEO_DOUBLE_SCENE,
      watchId: verified.data.watchId,
    });

    if (!granted.ok || !granted.data) {
      return makeClientResult({
        status: "server_error",
        message: granted.message || "翻倍奖励发放失败",
        rewardId: reward.id,
      });
    }

    return makeClientResult({
      status: granted.data.grantStatus,
      message:
        granted.data.grantStatus === "already_granted"
          ? "视频翻倍奖励已领取"
          : formatGrantedMessage(granted.data.grant.items),
      rewardId: reward.id,
      grant: granted.data.grant,
      inventory: granted.data.inventory,
    });
  }

  private async showRewardedVideoSafely(request: {
    rewardId: string;
    watchId: string;
  }): Promise<RewardedVideoWatchResult> {
    try {
      return await this.videoAd.showRewardedVideo({
        rewardId: request.rewardId,
        adScene: REWARDED_VIDEO_DOUBLE_SCENE,
        watchId: request.watchId,
      });
    } catch (error) {
      return {
        completed: false,
        reason: "show_failed",
        message:
          error instanceof Error && error.message
            ? error.message
            : "广告暂不可用，请稍后再试",
      };
    }
  }
}

export function canShowSettlementDoubleReward(reward?: RewardDto | null): boolean {
  return Boolean(
    reward &&
      reward.sourceType === "prediction_settlement" &&
      (reward.status === "pending" || reward.status === "claimed") &&
      getGrantableRewardItems(reward).length > 0,
  );
}

export function formatDoubleRewardText(reward?: RewardDto | null): string {
  const rewardText = getGrantableRewardItems(reward)
    .map(formatRewardItem)
    .join(" / ");

  return rewardText ? `观看视频，${rewardText.replace(" +", "再得 +")}` : "观看视频翻倍";
}

export function getGrantableRewardItems(
  reward?: RewardDto | null,
): RewardItemDto[] {
  return (reward?.items || []).filter(
    (item) =>
      typeof item.resourceType === "string" &&
      Number.isFinite(item.amount) &&
      item.amount > 0,
  );
}

function formatGrantedMessage(items: readonly RewardItemDto[]): string {
  const text = items.map(formatRewardItem).join(" / ");
  return text ? `翻倍奖励已发放：${text}` : "翻倍奖励已发放";
}

function formatRewardItem(item: RewardItemDto): string {
  const label =
    item.resourceType === "training_point"
      ? "训练点"
      : item.resourceType === "coin"
        ? "金币"
        : item.resourceType === "rank_score"
          ? "段位分"
          : item.resourceType;

  return `${label} +${item.amount}`;
}

function makeClientResult(
  input: RewardedVideoDoubleRewardResult,
): RewardedVideoDoubleRewardResult {
  return input;
}
