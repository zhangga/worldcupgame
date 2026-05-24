import {
  errorResponse,
  type ApiClient,
} from "./ApiClient";
import type {
  ApiResponse,
  AuthGetProfileRequest,
  AuthGetProfileResponse,
  AuthLoginRequest,
  AuthLoginResponse,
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
  SocialGetGroupRankRequest,
  SocialGetGroupRankResponse,
  SocialResolveGroupContextRequest,
  SocialResolveGroupContextResponse,
  SubscribeGetSettlementReminderConfigRequest,
  SubscribeGetSettlementReminderConfigResponse,
  SubscribeRecordSettlementReminderPreferenceRequest,
  SubscribeRecordSettlementReminderPreferenceResponse,
} from "./ApiTypes";

type WxCloudApi = {
  callFunction(options: {
    name: string;
    data?: unknown;
    success?: (result: { result?: unknown }) => void;
    fail?: (error: unknown) => void;
  }): void;
};

type WxGlobal = {
  cloud?: WxCloudApi;
};

function getWx(): WxGlobal | undefined {
  return (globalThis as { wx?: WxGlobal }).wx;
}

export class CloudBaseApiClient implements ApiClient {
  public config = {
    getClientConfig: (request: ConfigGetClientRequest) =>
      this.call<ConfigGetClientResponse>("config", "getClientConfig", request),
  };

  public auth = {
    login: (request: AuthLoginRequest) =>
      this.call<AuthLoginResponse>("auth", "login", request),
    getProfile: (request: AuthGetProfileRequest) =>
      this.call<AuthGetProfileResponse>("auth", "getProfile", request),
  };

  public player = {
    create: (request: PlayerCreateRequest) =>
      this.call<PlayerCreateResponse>("player", "create", request),
    getMine: (request: PlayerGetMineRequest) =>
      this.call<PlayerGetMineResponse>("player", "getMine", request),
    upgrade: (request: PlayerUpgradeRequest) =>
      this.call<PlayerUpgradeResponse>("player", "upgrade", request),
  };

  public match = {
    getToday: (request: MatchGetTodayRequest) =>
      this.call<MatchGetTodayResponse>("match", "getToday", request),
    getDetail: (request: MatchGetDetailRequest) =>
      this.call<MatchGetDetailResponse>("match", "getDetail", request),
  };

  public prediction = {
    submit: (request: PredictionSubmitRequest) =>
      this.call<PredictionSubmitResponse>("prediction", "submit", request),
    listMine: (request: PredictionListMineRequest) =>
      this.call<PredictionListMineResponse>("prediction", "listMine", request),
  };

  public settlement = {
    listMine: (request: SettlementListMineRequest) =>
      this.call<SettlementListMineResponse>("settlement", "listMine", request),
    claim: (request: SettlementClaimRequest) =>
      this.call<SettlementClaimResponse>("settlement", "claim", request),
  };

  public subscribe = {
    getSettlementReminderConfig: (
      request: SubscribeGetSettlementReminderConfigRequest,
    ) =>
      this.call<SubscribeGetSettlementReminderConfigResponse>(
        "subscribe",
        "getSettlementReminderConfig",
        request,
      ),
    recordSettlementReminderPreference: (
      request: SubscribeRecordSettlementReminderPreferenceRequest,
    ) =>
      this.call<SubscribeRecordSettlementReminderPreferenceResponse>(
        "subscribe",
        "recordSettlementReminderPreference",
        request,
      ),
  };

  public poster = {
    renderConfig: (request: PosterRenderConfigRequest) =>
      this.call<PosterRenderConfigResponse>("poster", "renderConfig", request),
    savePosterMeta: (request: PosterSaveMetaRequest) =>
      this.call<PosterSaveMetaResponse>("poster", "savePosterMeta", request),
  };

  public social = {
    resolveGroupContext: (request: SocialResolveGroupContextRequest) =>
      this.call<SocialResolveGroupContextResponse>(
        "social",
        "resolveGroupContext",
        request,
      ),
    getGroupRank: (request: SocialGetGroupRankRequest) =>
      this.call<SocialGetGroupRankResponse>("social", "getGroupRank", request),
  };

  public leaderboard = {
    getDaily: (request: LeaderboardGetDailyRequest) =>
      this.call<LeaderboardGetDailyResponse>(
        "leaderboard",
        "getDaily",
        request,
      ),
  };

  public pk = {
    listOpponentCandidates: (request: PkListOpponentCandidatesRequest) =>
      this.call<PkListOpponentCandidatesResponse>(
        "pk",
        "listOpponentCandidates",
        request,
      ),
    simulate: (request: PkSimulateRequest) =>
      this.call<PkSimulateResponse>("pk", "simulate", request),
  };

  private async call<T>(
    moduleName: string,
    action: string,
    request: unknown,
  ): Promise<ApiResponse<T>> {
    const wx = getWx();

    if (!wx?.cloud) {
      return errorResponse<T>("INTERNAL_ERROR", "CloudBase runtime unavailable");
    }

    return new Promise<ApiResponse<T>>((resolve) => {
      wx.cloud?.callFunction({
        name: moduleName,
        data: {
          action,
          ...((request as Record<string, unknown>) ?? {}),
        },
        success: (result) => {
          resolve(result.result as ApiResponse<T>);
        },
        fail: () => {
          resolve(errorResponse<T>("INTERNAL_ERROR", "CloudBase call failed"));
        },
      });
    });
  }
}
