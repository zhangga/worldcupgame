import type {
  PlatformAdapter,
  PlatformImageSaveFailureReason,
  SharePayload,
} from "../../services/platform/PlatformAdapter";
import type { ApiClient } from "../../services/api/ApiClient";
import type {
  ApiResponse,
  PosterMetaDto,
  PosterRenderConfigResponse,
  PosterSaveMetaResponse,
  SharedErrorCode,
} from "../../services/api/ApiTypes";

export type PosterRuntimeApi = Pick<ApiClient, "poster">;

export interface PosterRuntimeInput {
  api: PosterRuntimeApi;
  templateId: string;
  posterData?: Record<string, string>;
  sourceScene?: string;
}

export interface SavedPosterRuntimeResult extends PosterRenderConfigResponse {
  posterMeta: PosterMetaDto & {
    status: "saved";
  };
  idempotent: boolean;
}

export type PosterRuntimeFlowResult =
  | {
      ok: true;
      poster: SavedPosterRuntimeResult;
      requestId: string;
    }
  | {
      ok: false;
      errorCode?: SharedErrorCode;
      message?: string;
      requestId?: string;
      failedStage: "render" | "save";
    };

export type PosterImageSaveResult =
  | {
      ok: true;
      savedPath: string;
    }
  | {
      ok: false;
      reason: PlatformImageSaveFailureReason;
      message: string;
    };

export async function generateAndSavePoster(
  input: PosterRuntimeInput,
): Promise<PosterRuntimeFlowResult> {
  const renderResponse = await input.api.poster.renderConfig({
    templateId: input.templateId,
    posterData: input.posterData,
    sourceScene: input.sourceScene,
  });

  if (!isOkResponse(renderResponse)) {
    return toFailedResult(renderResponse, "render");
  }

  const saveResponse = await input.api.poster.savePosterMeta({
    posterMeta: renderResponse.data.posterMeta,
  });

  if (!isOkResponse(saveResponse)) {
    return toFailedResult(saveResponse, "save");
  }

  return {
    ok: true,
    requestId: saveResponse.requestId,
    poster: {
      ...renderResponse.data,
      posterMeta: saveResponse.data.posterMeta as PosterMetaDto & {
        status: "saved";
      },
      idempotent: saveResponse.data.idempotent,
    },
  };
}

export async function savePosterImageToAlbum(
  platform: PlatformAdapter | null | undefined,
  poster: SavedPosterRuntimeResult,
): Promise<PosterImageSaveResult> {
  if (!platform?.saveImageToPhotosAlbum) {
    return toImageSaveFailure("unsupported");
  }

  try {
    const result = await platform.saveImageToPhotosAlbum(poster.imagePath);

    if (result.ok === true) {
      return {
        ok: true,
        savedPath: result.savedPath ?? poster.imagePath,
      };
    }

    return toImageSaveFailure(result.reason);
  } catch {
    return toImageSaveFailure("save_failed");
  }
}

export function toPosterShareRequest(
  poster: SavedPosterRuntimeResult,
): SharePayload {
  return {
    title: poster.sharePayload.title,
    path: "/pages/index/index",
    imageUrl: poster.imagePath,
    query: poster.sharePayload.query,
  };
}

export function getPosterRuntimeErrorMessage(
  result: PosterRuntimeFlowResult,
): string {
  if (result.ok === true) {
    return "";
  }

  if (result.failedStage === "save") {
    return "海报暂时保存失败，请稍后重试";
  }

  return "海报生成失败，请稍后重试";
}

export function getPosterImageSaveErrorMessage(
  result: PosterImageSaveResult,
): string {
  if (result.ok === true) {
    return "";
  }

  return result.message;
}

function isOkResponse<T>(
  response: ApiResponse<T>,
): response is ApiResponse<T> & { ok: true; data: T } {
  return response.ok === true && Boolean(response.data);
}

function toFailedResult<T>(
  response: ApiResponse<T>,
  failedStage: "render" | "save",
): PosterRuntimeFlowResult {
  return {
    ok: false,
    errorCode: response.errorCode,
    message: response.message,
    requestId: response.requestId,
    failedStage,
  };
}

function toImageSaveFailure(
  reason: PlatformImageSaveFailureReason,
): PosterImageSaveResult {
  if (reason === "unsupported") {
    return {
      ok: false,
      reason,
      message: "当前环境暂不支持保存图片，可先使用分享",
    };
  }

  if (reason === "permission_denied") {
    return {
      ok: false,
      reason,
      message: "需要授权保存到相册后再试",
    };
  }

  return {
    ok: false,
    reason: "save_failed",
    message: "海报暂时无法保存到相册，请稍后重试",
  };
}
