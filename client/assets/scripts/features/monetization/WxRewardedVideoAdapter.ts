import {
  REWARDED_VIDEO_DOUBLE_SCENE,
  type RewardedVideoAdapter,
  type RewardedVideoWatchResult,
} from "./RewardedVideoDoubleReward";

export interface WxRewardedVideoApi {
  createRewardedVideoAd?: (options: {
    adUnitId: string;
  }) => WxRewardedVideoAd;
}

export interface WxRewardedVideoAd {
  onClose?: (handler: (result?: WxRewardedVideoCloseResult) => void) => void;
  offClose?: (handler: (result?: WxRewardedVideoCloseResult) => void) => void;
  onError?: (handler: (error?: unknown) => void) => void;
  offError?: (handler: (error?: unknown) => void) => void;
  load?: () => Promise<void>;
  show: () => Promise<void>;
}

export interface WxRewardedVideoCloseResult {
  isEnded?: boolean;
}

export interface WxRewardedVideoAdapterOptions {
  adUnitId: string;
  wxApi?: WxRewardedVideoApi;
}

export class WxRewardedVideoAdapter implements RewardedVideoAdapter {
  private readonly adUnitId: string;

  private readonly wxApi?: WxRewardedVideoApi;

  public constructor(options: WxRewardedVideoAdapterOptions) {
    this.adUnitId = options.adUnitId;
    this.wxApi = options.wxApi ?? getWxApi();
  }

  public async showRewardedVideo(request: {
    adScene: typeof REWARDED_VIDEO_DOUBLE_SCENE;
    rewardId: string;
    watchId: string;
  }): Promise<RewardedVideoWatchResult> {
    if (
      request.adScene !== REWARDED_VIDEO_DOUBLE_SCENE ||
      !this.adUnitId ||
      !this.wxApi?.createRewardedVideoAd
    ) {
      return makeFailure("unavailable", "激励视频暂不可用，请稍后再试");
    }

    let videoAd: WxRewardedVideoAd;

    try {
      videoAd = this.wxApi.createRewardedVideoAd({
        adUnitId: this.adUnitId,
      });
    } catch (error) {
      return makeFailure(
        "unavailable",
        normalizeErrorMessage(error, "激励视频暂不可用，请稍后再试"),
      );
    }

    return new Promise<RewardedVideoWatchResult>((resolve) => {
      let settled = false;

      const cleanup = () => {
        videoAd.offClose?.(handleClose);
        videoAd.offError?.(handleError);
      };
      const finish = (result: RewardedVideoWatchResult) => {
        if (settled) {
          return;
        }

        settled = true;
        cleanup();
        resolve(result);
      };
      const handleClose = (result?: WxRewardedVideoCloseResult) => {
        if (result?.isEnded === true) {
          finish({
            completed: true,
          });
          return;
        }

        finish(makeFailure("closed", "完整观看后才能领取翻倍奖励"));
      };
      const handleError = (error?: unknown) => {
        finish(
          makeFailure(
            "show_failed",
            normalizeErrorMessage(error, "广告暂不可用，请稍后再试"),
          ),
        );
      };

      videoAd.onClose?.(handleClose);
      videoAd.onError?.(handleError);

      void showWithLoadFallback(videoAd).catch((error) => {
        finish(
          makeFailure(
            "load_failed",
            normalizeErrorMessage(error, "广告暂不可用，请稍后再试"),
          ),
        );
      });
    });
  }
}

async function showWithLoadFallback(videoAd: WxRewardedVideoAd): Promise<void> {
  try {
    await videoAd.show();
  } catch (showError) {
    if (!videoAd.load) {
      throw showError;
    }

    await videoAd.load();
    await videoAd.show();
  }
}

function getWxApi(): WxRewardedVideoApi | undefined {
  return (globalThis as { wx?: WxRewardedVideoApi }).wx;
}

function makeFailure(
  reason: Exclude<RewardedVideoWatchResult["reason"], undefined>,
  message: string,
): RewardedVideoWatchResult {
  return {
    completed: false,
    reason,
    message,
  };
}

function normalizeErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === "string" && error) {
    return error;
  }

  if (
    error &&
    typeof error === "object" &&
    "errMsg" in error &&
    typeof (error as { errMsg?: unknown }).errMsg === "string"
  ) {
    return (error as { errMsg: string }).errMsg;
  }

  return fallback;
}
