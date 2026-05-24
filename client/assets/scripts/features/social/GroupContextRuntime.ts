import type { LaunchContext, PlatformAdapter } from "../../services/platform/PlatformAdapter";
import type {
  ApiResponse,
  SocialResolveGroupContextRequest,
  SocialResolveGroupContextResponse,
} from "../../services/api/ApiTypes";
import {
  GROUP_PREDICTION_SOURCE,
  MOCK_GROUP_KEY,
  parseGroupPredictionLaunchContext,
  resolveGroupKey,
  type GroupPredictionLaunchTarget,
  type GroupKeyMode,
} from "./GroupPredictionCard";

export interface GroupContextApi {
  resolveGroupContext(
    request: SocialResolveGroupContextRequest,
  ): Promise<Partial<ApiResponse<SocialResolveGroupContextResponse>>>;
}

export type GroupContextMode = GroupKeyMode | "wechat_group";

export interface ResolvedGroupPredictionLaunchTarget
  extends GroupPredictionLaunchTarget {
  groupKeyMode: GroupContextMode;
  fallbackReason?:
    | "share_ticket_missing"
    | "group_decrypt_unavailable"
    | "resolve_failed";
}

export interface ResolveGroupPredictionLaunchTargetInput {
  socialApi?: Pick<GroupContextApi, "resolveGroupContext"> | null;
  launchContext?: LaunchContext | { query?: Record<string, string>; shareTicket?: string };
  platform?: Pick<PlatformAdapter, "getLaunchContext" | "getShareInfo"> | null;
}

export async function resolveGroupPredictionLaunchTarget(
  input: ResolveGroupPredictionLaunchTargetInput,
): Promise<ResolvedGroupPredictionLaunchTarget | null> {
  const launchContext = input.launchContext ?? input.platform?.getLaunchContext();
  const basicTarget = parseGroupPredictionLaunchContext(launchContext);

  if (!basicTarget) {
    return null;
  }

  const fallback = toResolvedTarget(basicTarget, undefined);
  const socialApi = input.socialApi;

  if (!socialApi) {
    return fallback;
  }

  const platformShareInfo = await getPlatformShareInfo(
    input.platform,
    launchContext?.shareTicket,
  );
  const encryptedData =
    readQueryValue(launchContext?.query?.encryptedData) ??
    (platformShareInfo?.ok === true ? platformShareInfo.encryptedData : undefined);
  const iv =
    readQueryValue(launchContext?.query?.iv) ??
    (platformShareInfo?.ok === true ? platformShareInfo.iv : undefined);
  const response = await socialApi.resolveGroupContext({
    shareTicket: launchContext?.shareTicket,
    sourceGroupKey:
      encryptedData && iv
        ? undefined
        : readQueryValue(launchContext?.query?.sourceGroupKey),
    encryptedData,
    iv,
    decryptedGroupId:
      readQueryValue(launchContext?.query?.decryptedGroupId) ||
      readQueryValue(launchContext?.query?.openGId),
  });

  if (!isOkResponse(response)) {
    return {
      ...fallback,
      fallbackReason: "resolve_failed",
    };
  }

  return toResolvedTarget(
    {
      ...basicTarget,
      sourceGroupKey: response.data.sourceGroupKey || MOCK_GROUP_KEY,
    },
    response.data,
  );
}

function toResolvedTarget(
  target: GroupPredictionLaunchTarget,
  resolved?: SocialResolveGroupContextResponse,
): ResolvedGroupPredictionLaunchTarget {
  const group = resolveGroupKey(target.sourceGroupKey);

  return {
    ...target,
    source: GROUP_PREDICTION_SOURCE,
    sourceGroupKey: target.sourceGroupKey || MOCK_GROUP_KEY,
    groupKeyMode: resolved?.groupKeyMode ?? group.mode,
    ...(resolved?.fallbackReason
      ? { fallbackReason: resolved.fallbackReason }
      : {}),
  };
}

function isOkResponse<T>(
  response: Partial<ApiResponse<T>>,
): response is Partial<ApiResponse<T>> & { ok: true; data: T } {
  return response.ok === true && Boolean(response.data);
}

function readQueryValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

async function getPlatformShareInfo(
  platform: Pick<PlatformAdapter, "getShareInfo"> | null | undefined,
  shareTicket: string | undefined,
) {
  if (!shareTicket || !platform?.getShareInfo) {
    return null;
  }

  try {
    return await platform.getShareInfo(shareTicket);
  } catch {
    return null;
  }
}
