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

export type PlatformImageSaveFailureReason =
  | "unsupported"
  | "permission_denied"
  | "save_failed";

export type PlatformImageSaveResult =
  | {
      ok: true;
      savedPath?: string;
    }
  | {
      ok: false;
      reason: PlatformImageSaveFailureReason;
      message?: string;
    };

export type PlatformShareInfoFailureReason =
  | "unsupported"
  | "share_info_failed";

export type PlatformShareInfoResult =
  | {
      ok: true;
      shareTicket: string;
      encryptedData: string;
      iv: string;
    }
  | {
      ok: false;
      reason: PlatformShareInfoFailureReason;
      message?: string;
    };

export type PlatformSubscribeMessageFailureReason =
  | "unsupported"
  | "request_failed";

export type PlatformSubscribeMessageAuthorizationStatus =
  | "authorized"
  | "denied";

export type PlatformSubscribeMessageResult =
  | {
      ok: true;
      templateId: string;
      status: PlatformSubscribeMessageAuthorizationStatus;
    }
  | {
      ok: false;
      reason: PlatformSubscribeMessageFailureReason;
      message?: string;
    };

export interface PlatformAdapter {
  readonly runtime: "wechat" | "browser" | "editor";
  init(): Promise<void>;
  login(): Promise<PlatformLoginResult>;
  getLaunchContext(): LaunchContext;
  showToast(message: string): void;
  shareAppMessage(payload: SharePayload): void;
  getShareInfo?(
    shareTicket: string,
  ): Promise<PlatformShareInfoResult> | PlatformShareInfoResult;
  requestSubscribeMessage?(
    templateId: string,
  ): Promise<PlatformSubscribeMessageResult> | PlatformSubscribeMessageResult;
  saveImageToPhotosAlbum?(
    imagePath: string,
  ): Promise<PlatformImageSaveResult> | PlatformImageSaveResult;
}
