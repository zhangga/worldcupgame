import { sys } from "cc";
import type {
  LaunchContext,
  PlatformAdapter,
  PlatformImageSaveResult,
  PlatformLoginResult,
  PlatformShareInfoResult,
  PlatformSubscribeMessageAuthorizationStatus,
  PlatformSubscribeMessageResult,
  SharePayload,
} from "./PlatformAdapter";

type WxSubscribeMessageResult = {
  errMsg?: string;
  [templateId: string]: string | undefined;
};

type WxApi = {
  login(options: {
    success?: (result: { code?: string }) => void;
    fail?: (error: unknown) => void;
  }): void;
  getLaunchOptionsSync?: () => LaunchContext;
  getShareInfo?: (options: {
    shareTicket: string;
    success?: (result: { encryptedData?: string; iv?: string }) => void;
    fail?: (error: unknown) => void;
  }) => void;
  showToast?: (options: { title: string; icon?: "none" | "success" }) => void;
  shareAppMessage?: (payload: SharePayload) => void;
  requestSubscribeMessage?: (options: {
    tmplIds: string[];
    success?: (result: WxSubscribeMessageResult) => void;
    fail?: (error: unknown) => void;
  }) => void;
  saveImageToPhotosAlbum?: (options: {
    filePath: string;
    success?: () => void;
    fail?: (error: unknown) => void;
  }) => void;
};

function getWx(): WxApi | undefined {
  return (globalThis as { wx?: WxApi }).wx;
}

export class CocosPlatformAdapter implements PlatformAdapter {
  public readonly runtime: "wechat" | "browser" | "editor";

  public constructor() {
    const wx = getWx();
    this.runtime = wx
      ? "wechat"
      : sys.isBrowser
        ? "browser"
        : "editor";
  }

  public async init(): Promise<void> {
    return Promise.resolve();
  }

  public async login(): Promise<PlatformLoginResult> {
    const wx = getWx();

    if (!wx) {
      return {
        provider: "mock",
        anonymousId: `mock_${Date.now()}`,
      };
    }

    return new Promise<PlatformLoginResult>((resolve) => {
      wx.login({
        success: (result) => {
          resolve({
            provider: "wechat",
            code: result.code,
          });
        },
        fail: () => {
          resolve({
            provider: "mock",
            anonymousId: `wechat_login_failed_${Date.now()}`,
          });
        },
      });
    });
  }

  public getLaunchContext(): LaunchContext {
    return getWx()?.getLaunchOptionsSync?.() ?? {};
  }

  public showToast(message: string): void {
    const wx = getWx();

    if (wx?.showToast) {
      wx.showToast({
        title: message,
        icon: "none",
      });
      return;
    }

    console.info("[toast]", message);
  }

  public shareAppMessage(payload: SharePayload): void {
    const wx = getWx();

    if (wx?.shareAppMessage) {
      wx.shareAppMessage(payload);
      return;
    }

    console.info("[share]", payload);
  }

  public async getShareInfo(
    shareTicket: string,
  ): Promise<PlatformShareInfoResult> {
    const wx = getWx();

    if (!wx?.getShareInfo) {
      return {
        ok: false,
        reason: "unsupported",
        message: "当前环境暂不支持群信息解析",
      };
    }

    return new Promise<PlatformShareInfoResult>((resolve) => {
      wx.getShareInfo?.({
        shareTicket,
        success: (result) => {
          if (result.encryptedData && result.iv) {
            resolve({
              ok: true,
              shareTicket,
              encryptedData: result.encryptedData,
              iv: result.iv,
            });
            return;
          }

          resolve({
            ok: false,
            reason: "share_info_failed",
            message: "群信息解析失败",
          });
        },
        fail: () => {
          resolve({
            ok: false,
            reason: "share_info_failed",
            message: "群信息解析失败",
          });
        },
      });
    });
  }

  public async requestSubscribeMessage(
    templateId: string,
  ): Promise<PlatformSubscribeMessageResult> {
    const wx = getWx();

    if (!wx?.requestSubscribeMessage) {
      return {
        ok: false,
        reason: "unsupported",
        message: "当前环境暂不支持赛后提醒",
      };
    }

    return new Promise<PlatformSubscribeMessageResult>((resolve) => {
      wx.requestSubscribeMessage?.({
        tmplIds: [templateId],
        success: (result) => {
          resolve({
            ok: true,
            templateId,
            status: normalizeSubscribeMessageStatus(result[templateId]),
          });
        },
        fail: () => {
          resolve({
            ok: false,
            reason: "request_failed",
            message: "赛后提醒暂时无法开启",
          });
        },
      });
    });
  }

  public async saveImageToPhotosAlbum(
    imagePath: string,
  ): Promise<PlatformImageSaveResult> {
    const wx = getWx();

    if (!wx?.saveImageToPhotosAlbum) {
      return {
        ok: false,
        reason: "unsupported",
        message: "当前环境暂不支持保存图片",
      };
    }

    return new Promise<PlatformImageSaveResult>((resolve) => {
      wx.saveImageToPhotosAlbum?.({
        filePath: imagePath,
        success: () => {
          resolve({
            ok: true,
            savedPath: imagePath,
          });
        },
        fail: (error) => {
          resolve(classifyImageSaveFailure(error));
        },
      });
    });
  }
}

function normalizeSubscribeMessageStatus(
  value: unknown,
): PlatformSubscribeMessageAuthorizationStatus {
  return value === "accept" || value === "acceptWithAudio"
    ? "authorized"
    : "denied";
}

function classifyImageSaveFailure(error: unknown): PlatformImageSaveResult {
  const message =
    typeof error === "object" && error && "errMsg" in error
      ? String((error as { errMsg?: unknown }).errMsg ?? "")
      : String(error ?? "");

  if (
    message.includes("auth deny") ||
    message.includes("authorize") ||
    message.includes("permission") ||
    message.includes("denied")
  ) {
    return {
      ok: false,
      reason: "permission_denied",
      message: "需要授权保存到相册后再试",
    };
  }

  return {
    ok: false,
    reason: "save_failed",
    message: "海报暂时无法保存到相册",
  };
}
