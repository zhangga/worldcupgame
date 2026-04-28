export interface PlatformLoginResult {
  provider: "wechat" | "mock";
  code?: string;
  anonymousId?: string;
}

export interface LaunchContext {
  scene?: number;
  query?: Record<string, string>;
  shareTicket?: string;
  referrerInfo?: unknown;
}

export interface SharePayload {
  title: string;
  path?: string;
  imageUrl?: string;
  query?: Record<string, string>;
}

export interface PlatformAdapter {
  readonly runtime: "wechat" | "browser" | "editor";
  init(): Promise<void>;
  login(): Promise<PlatformLoginResult>;
  getLaunchContext(): LaunchContext;
  showToast(message: string): void;
  shareAppMessage(payload: SharePayload): void;
}
