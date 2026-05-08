import type {
  ApiResponse,
  AuthGetProfileRequest,
  AuthGetProfileResponse,
  AuthLoginRequest,
  AuthLoginResponse,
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
  PredictionListMineRequest,
  PredictionListMineResponse,
  PredictionSubmitRequest,
  PredictionSubmitResponse,
  SettlementClaimRequest,
  SettlementClaimResponse,
  SettlementListMineRequest,
  SettlementListMineResponse,
  SharedErrorCode,
} from "./ApiTypes";

export interface ApiClient {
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
