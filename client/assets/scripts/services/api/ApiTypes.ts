export type EntityId = string;
export type IsoDateTimeString = string;

export type ClientConfigEnvironment =
  | "dev"
  | "staging"
  | "review"
  | "gray"
  | "production";

export type ClientFeatureFlagKey =
  | "payment"
  | "pass"
  | "ad"
  | "poster"
  | "groupShare"
  | "leaderboard";

export interface ClientFeatureGateDto {
  enabled: boolean;
  owner?: string;
  reason?: string;
  updatedAt?: IsoDateTimeString;
}

export type ClientFeatureFlagsDto = Record<
  ClientFeatureFlagKey,
  ClientFeatureGateDto
>;

export interface ClientMaintenanceConfigDto {
  enabled: boolean;
  message?: string;
}

export type SharedErrorCode =
  | "AUTH_REQUIRED"
  | "USER_NOT_FOUND"
  | "PLAYER_NOT_FOUND"
  | "PLAYER_ALREADY_EXISTS"
  | "PLAYER_NAME_INVALID"
  | "PLAYER_TEMPLATE_INVALID"
  | "MATCH_NOT_FOUND"
  | "MATCH_LOCKED"
  | "MATCH_NOT_SETTLED"
  | "PREDICTION_INVALID"
  | "PREDICTION_DUPLICATE"
  | "PREDICTION_NOT_FOUND"
  | "SETTLEMENT_ALREADY_DONE"
  | "SETTLEMENT_NOT_READY"
  | "REWARD_ALREADY_CLAIMED"
  | "INVENTORY_NOT_FOUND"
  | "INSUFFICIENT_RESOURCE"
  | "ATTRIBUTE_INVALID"
  | "TEAM_NOT_FOUND"
  | "TEAM_FULL"
  | "REQUEST_INVALID"
  | "INTERNAL_ERROR";

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  errorCode?: SharedErrorCode;
  message?: string;
  requestId: string;
}

export interface UserProfileDto {
  nickname?: string;
  avatarUrl?: string;
  countryCode?: string;
}

export interface UserDto {
  id: EntityId;
  openid: string;
  unionid?: string;
  profile: UserProfileDto;
  playerId?: EntityId;
  currentTeamId?: EntityId;
  onboardingCompleted: boolean;
  status: "active" | "banned" | "deleted";
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
  lastLoginAt?: IsoDateTimeString;
}

export type PlayerAttributeName =
  | "attack"
  | "defense"
  | "technique"
  | "stamina"
  | "mentality";

export type PlayerRank =
  | "training_camp"
  | "reserve"
  | "starter"
  | "core"
  | "legend"
  | "king";

export type PlayerAttributeMap = Record<PlayerAttributeName, number>;

export interface PlayerAppearanceDto {
  templateId: string;
  hairId?: string;
  uniformColorId?: string;
  accessoryIds?: readonly string[];
  countryCode?: string;
}

export interface PlayerDto {
  id: EntityId;
  userId: EntityId;
  name: string;
  templateId: string;
  appearance: PlayerAppearanceDto;
  attributes: PlayerAttributeMap;
  rank: PlayerRank;
  rankScore: number;
  totalTrainingPointsSpent: number;
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export type InventoryResourceType =
  | "training_point"
  | "coin"
  | "rank_score"
  | "equipment_token";

export interface InventoryDto {
  id: EntityId;
  userId: EntityId;
  balances: Partial<Record<InventoryResourceType, number>>;
  itemIds: readonly string[];
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export type MatchStatus =
  | "scheduled"
  | "locked"
  | "live"
  | "finished"
  | "settled"
  | "cancelled"
  | "postponed";

export type MatchStage =
  | "group"
  | "round_of_32"
  | "round_of_16"
  | "quarter_final"
  | "semi_final"
  | "third_place"
  | "final";

export type MatchOutcome = "home_win" | "draw" | "away_win";

export interface FootballTeamSnapshotDto {
  id?: string;
  name: string;
  shortName?: string;
  flagCode?: string;
}

export interface MatchScoreDto {
  home: number;
  away: number;
  outcome: MatchOutcome;
}

export interface MatchDto {
  id: EntityId;
  stage: MatchStage;
  roundName?: string;
  homeTeam: FootballTeamSnapshotDto;
  awayTeam: FootballTeamSnapshotDto;
  kickoffAt: IsoDateTimeString;
  lockAt: IsoDateTimeString;
  status: MatchStatus;
  score?: MatchScoreDto;
  source: {
    provider: "manual" | "api_football" | "backup" | "mock";
    sourceMatchId?: string;
    lastSyncedAt?: IsoDateTimeString;
  };
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export type PredictionLevel = "L1" | "L2" | "L3" | "SUPER";
export type PredictionStatus = "submitted" | "locked" | "settled" | "cancelled";

export interface L1PredictionPickDto {
  level: "L1";
  outcome: MatchOutcome;
}

export interface L2PredictionPickDto {
  level: "L2";
  outcome: MatchOutcome;
  homeScore: number;
  awayScore: number;
}

export interface L3PredictionPickDto {
  level: "L3";
  outcome: MatchOutcome;
  homeScore: number;
  awayScore: number;
  specialEvent: string;
}

export interface SuperPredictionPickDto {
  level: "SUPER";
  outcome: MatchOutcome;
  homeScore: number;
  awayScore: number;
  specialEvent: string;
  confidenceTag?: string;
}

export type PredictionPickDto =
  | L1PredictionPickDto
  | L2PredictionPickDto
  | L3PredictionPickDto
  | SuperPredictionPickDto;

export interface PredictionDto {
  id: EntityId;
  userId: EntityId;
  playerId: EntityId;
  matchId: EntityId;
  level: PredictionLevel;
  pick: PredictionPickDto;
  sourceGroupKey?: EntityId;
  status: PredictionStatus;
  submittedAt: IsoDateTimeString;
  lockedAt?: IsoDateTimeString;
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export interface SettlementDto {
  id: EntityId;
  userId: EntityId;
  playerId: EntityId;
  matchId: EntityId;
  predictionId: EntityId;
  status: "pending" | "settled" | "claimed" | "cancelled";
  rewardSummary?: {
    trainingPoint?: number;
    coin?: number;
  };
  idempotencyKey: string;
  settledAt?: IsoDateTimeString;
  claimedAt?: IsoDateTimeString;
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export interface RewardItemDto {
  resourceType: InventoryResourceType;
  amount: number;
  itemId?: string;
}

export type RewardStatus = "pending" | "claimed" | "expired" | "void";

export interface RewardDto {
  id: EntityId;
  userId: EntityId;
  sourceType: "prediction_settlement" | "starter_grant" | "admin_adjustment";
  sourceId: EntityId;
  items: RewardItemDto[];
  status: RewardStatus;
  claimedAt?: IsoDateTimeString;
  expiresAt?: IsoDateTimeString;
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export interface AuthLoginRequest {
  profile?: UserProfileDto;
}

export interface AuthLoginResponse {
  user: UserDto;
  playerId?: EntityId;
  onboardingCompleted: boolean;
  serverTime: IsoDateTimeString;
}

export type AuthGetProfileRequest = Record<string, never>;

export interface AuthGetProfileResponse {
  user: UserDto;
  player?: PlayerDto;
  inventory?: InventoryDto;
}

export interface PlayerCreateRequest {
  name: string;
  templateId: string;
  appearance?: {
    hairId?: string;
    uniformColorId?: string;
    countryCode?: string;
  };
}

export interface PlayerCreateResponse {
  player: PlayerDto;
  inventory: InventoryDto;
}

export type PlayerGetMineRequest = Record<string, never>;

export interface PlayerGetMineResponse {
  player?: PlayerDto;
  inventory?: InventoryDto;
}

export interface PlayerUpgradeRequest {
  playerId: EntityId;
  attribute: PlayerAttributeName;
  levels?: number;
}

export interface PlayerUpgradeResponse {
  player: PlayerDto;
  inventory: InventoryDto;
  oldRank: PlayerRank;
  newRank: PlayerRank;
  oldRankScore: number;
  newRankScore: number;
  oldAttributes: PlayerAttributeMap;
  newAttributes: PlayerAttributeMap;
  spentTrainingPoints: number;
  promoted: boolean;
}

export interface MatchGetTodayRequest {
  timezone?: string;
}

export interface MatchGetTodayResponse {
  matches: MatchDto[];
  serverTime: IsoDateTimeString;
}

export interface MatchGetDetailRequest {
  matchId: EntityId;
}

export interface MatchGetDetailResponse {
  match: MatchDto;
  myPredictions: PredictionDto[];
  serverTime: IsoDateTimeString;
  canSubmitPrediction: boolean;
}

export interface PredictionSubmitRequest {
  matchId: EntityId;
  playerId: EntityId;
  level: PredictionLevel;
  pick: PredictionPickDto;
  sourceGroupKey?: EntityId;
}

export interface PredictionSubmitResponse {
  prediction: PredictionDto;
}

export interface PredictionListMineRequest {
  matchId?: EntityId;
}

export interface PredictionListMineResponse {
  predictions: PredictionDto[];
}

export interface SettlementListMineRequest {
  matchId?: EntityId;
}

export interface SettlementListMineResponse {
  settlements: SettlementDto[];
  rewards: RewardDto[];
}

export interface SettlementClaimRequest {
  rewardId: EntityId;
}

export interface SettlementClaimResponse {
  reward: RewardDto;
  inventory: InventoryDto;
}

export interface ConfigGetClientRequest {
  environment?: string;
  clientVersion?: string;
  channel?: string;
}

export interface ConfigGetClientResponse {
  environment: ClientConfigEnvironment;
  version: string;
  featureFlags: ClientFeatureFlagsDto;
  maintenance: ClientMaintenanceConfigDto;
  fetchedAt: IsoDateTimeString;
}
