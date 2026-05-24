import type {
  ApiResponse,
  AuthGetProfileRequest,
  AuthGetProfileResponse,
  AuthLoginRequest,
  AuthLoginResponse,
  ClientConfigEnvironment,
  ClientFeatureFlagKey,
  ClientFeatureFlagsDto,
  ConfigGetClientRequest,
  ConfigGetClientResponse,
  LeaderboardGetDailyRequest,
  LeaderboardGetDailyResponse,
  MatchGetDetailRequest,
  MatchGetDetailResponse,
  MatchGetTodayRequest,
  MatchGetTodayResponse,
  PlayerCreateRequest,
  PlayerCreateResponse,
  PlayerGetMineRequest,
  PlayerGetMineResponse,
  PlayerUpgradeRequest,
  PlayerUpgradeResponse,
  PkListOpponentCandidatesRequest,
  PkListOpponentCandidatesResponse,
  PkSimulateRequest,
  PkSimulateResponse,
  PosterRenderConfigRequest,
  PosterRenderConfigResponse,
  PosterSaveMetaRequest,
  PosterSaveMetaResponse,
  PredictionListMineRequest,
  PredictionListMineResponse,
  PredictionSubmitRequest,
  PredictionSubmitResponse,
  SettlementClaimRequest,
  SettlementClaimResponse,
  SettlementListMineRequest,
  SettlementListMineResponse,
  SharedErrorCode,
  SocialGetGroupRankRequest,
  SocialGetGroupRankResponse,
  SocialResolveGroupContextRequest,
  SocialResolveGroupContextResponse,
  SubscribeGetSettlementReminderConfigRequest,
  SubscribeGetSettlementReminderConfigResponse,
  SubscribeRecordSettlementReminderPreferenceRequest,
  SubscribeRecordSettlementReminderPreferenceResponse,
} from "./ApiTypes";

export interface ApiClient {
  config: {
    getClientConfig(
      request: ConfigGetClientRequest,
    ): Promise<ApiResponse<ConfigGetClientResponse>>;
  };
  auth: {
    login(request: AuthLoginRequest): Promise<ApiResponse<AuthLoginResponse>>;
    getProfile(
      request: AuthGetProfileRequest,
    ): Promise<ApiResponse<AuthGetProfileResponse>>;
  };
  player: {
    create(
      request: PlayerCreateRequest,
    ): Promise<ApiResponse<PlayerCreateResponse>>;
    getMine(
      request: PlayerGetMineRequest,
    ): Promise<ApiResponse<PlayerGetMineResponse>>;
    upgrade(
      request: PlayerUpgradeRequest,
    ): Promise<ApiResponse<PlayerUpgradeResponse>>;
  };
  match: {
    getToday(
      request: MatchGetTodayRequest,
    ): Promise<ApiResponse<MatchGetTodayResponse>>;
    getDetail(
      request: MatchGetDetailRequest,
    ): Promise<ApiResponse<MatchGetDetailResponse>>;
  };
  prediction: {
    submit(
      request: PredictionSubmitRequest,
    ): Promise<ApiResponse<PredictionSubmitResponse>>;
    listMine(
      request: PredictionListMineRequest,
    ): Promise<ApiResponse<PredictionListMineResponse>>;
  };
  settlement: {
    listMine(
      request: SettlementListMineRequest,
    ): Promise<ApiResponse<SettlementListMineResponse>>;
    claim(
      request: SettlementClaimRequest,
    ): Promise<ApiResponse<SettlementClaimResponse>>;
  };
  subscribe: {
    getSettlementReminderConfig(
      request: SubscribeGetSettlementReminderConfigRequest,
    ): Promise<ApiResponse<SubscribeGetSettlementReminderConfigResponse>>;
    recordSettlementReminderPreference(
      request: SubscribeRecordSettlementReminderPreferenceRequest,
    ): Promise<ApiResponse<SubscribeRecordSettlementReminderPreferenceResponse>>;
  };
  poster: {
    renderConfig(
      request: PosterRenderConfigRequest,
    ): Promise<ApiResponse<PosterRenderConfigResponse>>;
    savePosterMeta(
      request: PosterSaveMetaRequest,
    ): Promise<ApiResponse<PosterSaveMetaResponse>>;
  };
  social: {
    resolveGroupContext(
      request: SocialResolveGroupContextRequest,
    ): Promise<ApiResponse<SocialResolveGroupContextResponse>>;
    getGroupRank(
      request: SocialGetGroupRankRequest,
    ): Promise<ApiResponse<SocialGetGroupRankResponse>>;
  };
  leaderboard: {
    getDaily(
      request: LeaderboardGetDailyRequest,
    ): Promise<ApiResponse<LeaderboardGetDailyResponse>>;
  };
  pk: {
    listOpponentCandidates(
      request: PkListOpponentCandidatesRequest,
    ): Promise<ApiResponse<PkListOpponentCandidatesResponse>>;
    simulate(
      request: PkSimulateRequest,
    ): Promise<ApiResponse<PkSimulateResponse>>;
  };
}

export const CLIENT_FEATURE_FLAG_KEYS: readonly ClientFeatureFlagKey[] = [
  "payment",
  "pass",
  "ad",
  "poster",
  "groupShare",
  "pk",
  "leaderboard",
  "subscribe",
];

export const CLIENT_FEATURE_ENTRY_NODE_NAMES: Record<
  ClientFeatureFlagKey,
  readonly string[]
> = {
  payment: [
    "PaymentRoot",
    "PaymentButton",
    "ShopButton",
    "PassPaymentButton",
  ],
  pass: [
    "PassRoot",
    "PassButton",
    "SeasonPassButton",
  ],
  ad: [
    "AdRewardRoot",
    "RewardedVideoRoot",
    "DoubleRewardButton",
    "WatchVideoDoubleButton",
  ],
  poster: [
    "PosterRoot",
    "PosterMvpRoot",
    "PosterButton",
    "SharePosterButton",
  ],
  groupShare: [
    "GroupPredictionRoot",
    "GroupShareButton",
    "GroupPredictionButton",
  ],
  pk: [
    "FriendPkRoot",
    "FriendPkMvpRoot",
    "FriendPkButton",
    "FriendPkRefreshButton",
  ],
  leaderboard: [
    "LeaderboardRoot",
    "LeaderboardMvpRoot",
    "LeaderboardButton",
    "LeaderboardPredictionButton",
  ],
  subscribe: [
    "SubscribeReminderRoot",
    "SettlementReminderButton",
  ],
};

export const SAFE_CLIENT_FEATURE_FLAGS: ClientFeatureFlagsDto = {
  payment: {
    enabled: false,
  },
  pass: {
    enabled: false,
  },
  ad: {
    enabled: false,
  },
  poster: {
    enabled: false,
  },
  groupShare: {
    enabled: false,
  },
  pk: {
    enabled: false,
  },
  leaderboard: {
    enabled: false,
  },
  subscribe: {
    enabled: false,
  },
};

export function normalizeClientFeatureConfig(
  input?: Partial<ConfigGetClientResponse> | null,
): ConfigGetClientResponse {
  const environment = normalizeClientConfigEnvironment(input?.environment);
  const version =
    typeof input?.version === "string" && input.version.trim()
      ? input.version.trim()
      : "client-safe-default";
  const fetchedAt =
    typeof input?.fetchedAt === "string" && input.fetchedAt.trim()
      ? input.fetchedAt.trim()
      : new Date(0).toISOString();

  return {
    environment,
    version,
    featureFlags: normalizeClientFeatureFlags(input?.featureFlags),
    subscribe: normalizeClientSubscribeConfig(input?.subscribe),
    maintenance: {
      enabled: input?.maintenance?.enabled === true,
      ...(input?.maintenance?.message
        ? { message: input.maintenance.message }
        : {}),
    },
    fetchedAt,
  };
}

export function normalizeClientSubscribeConfig(
  input?: Partial<ConfigGetClientResponse["subscribe"]> | null,
): ConfigGetClientResponse["subscribe"] {
  const reminder = input?.settlementReminder;
  const templateId =
    typeof reminder?.templateId === "string" && reminder.templateId.trim()
      ? reminder.templateId.trim()
      : undefined;
  const rawStatus = reminder?.templateStatus;
  const templateStatus =
    templateId && rawStatus === "ready"
      ? "ready"
      : rawStatus === "pending_review"
        ? "pending_review"
        : "missing";

  return {
    settlementReminder: {
      templateStatus,
      ...(templateId && templateStatus === "ready" ? { templateId } : {}),
    },
  };
}

export function normalizeClientFeatureFlags(
  input?: Partial<ClientFeatureFlagsDto> | null,
): ClientFeatureFlagsDto {
  const flags = {} as ClientFeatureFlagsDto;

  CLIENT_FEATURE_FLAG_KEYS.forEach((key) => {
    const value = input?.[key];

    flags[key] = {
      enabled:
        typeof value?.enabled === "boolean"
          ? value.enabled
          : SAFE_CLIENT_FEATURE_FLAGS[key].enabled,
      ...(value?.owner ? { owner: value.owner } : {}),
      ...(value?.reason ? { reason: value.reason } : {}),
      ...(value?.updatedAt ? { updatedAt: value.updatedAt } : {}),
    };
  });

  return flags;
}

export function normalizeClientConfigEnvironment(
  value?: string,
): ClientConfigEnvironment {
  const normalized = (value || "").trim().toLowerCase();

  if (normalized === "prod" || normalized === "production") {
    return "production";
  }

  if (normalized === "gray" || normalized === "grayscale") {
    return "gray";
  }

  if (normalized === "audit" || normalized === "review") {
    return "review";
  }

  if (normalized === "staging" || normalized === "stage") {
    return "staging";
  }

  return "dev";
}

export function isFeatureEnabled(
  config: ConfigGetClientResponse | undefined | null,
  key: ClientFeatureFlagKey,
): boolean {
  const normalized = normalizeClientFeatureConfig(config);

  return normalized.featureFlags[key].enabled === true;
}

export function getClosedFeatureEntryNodeNames(
  config: ConfigGetClientResponse | undefined | null,
): string[] {
  const normalized = normalizeClientFeatureConfig(config);
  const nodeNames = new Set<string>();

  CLIENT_FEATURE_FLAG_KEYS.forEach((key) => {
    if (normalized.featureFlags[key].enabled) {
      return;
    }

    CLIENT_FEATURE_ENTRY_NODE_NAMES[key].forEach((name) => {
      nodeNames.add(name);
    });
  });

  if (!isSettlementReminderTemplateReady(normalized)) {
    CLIENT_FEATURE_ENTRY_NODE_NAMES.subscribe.forEach((name) => {
      nodeNames.add(name);
    });
  }

  return [...nodeNames];
}

function isSettlementReminderTemplateReady(
  config: ConfigGetClientResponse,
): boolean {
  const reminder = config.subscribe.settlementReminder;

  return (
    config.featureFlags.subscribe.enabled === true &&
    reminder.templateStatus === "ready" &&
    Boolean(reminder.templateId)
  );
}

let requestCounter = 0;

export function nextRequestId(prefix = "mock"): string {
  requestCounter += 1;
  return `${prefix}_${Date.now()}_${requestCounter}`;
}

export function okResponse<T>(data: T, requestId = nextRequestId()): ApiResponse<T> {
  return {
    ok: true,
    data,
    requestId,
  };
}

export function errorResponse<T>(
  errorCode: SharedErrorCode,
  message: string,
  requestId = nextRequestId(),
): ApiResponse<T> {
  return {
    ok: false,
    errorCode,
    message,
    requestId,
  };
}
