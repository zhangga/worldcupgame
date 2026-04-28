import { sys } from "cc";
import type {
  LaunchContext,
  PlatformAdapter,
  PlatformLoginResult,
  SharePayload,
} from "./PlatformAdapter";

type WxApi = {
  login(options: {
    success?: (result: { code?: string }) => void;
    fail?: (error: unknown) => void;
  }): void;
  getLaunchOptionsSync?: () => LaunchContext;
  showToast?: (options: { title: string; icon?: "none" | "success" }) => void;
  shareAppMessage?: (payload: SharePayload) => void;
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
}
