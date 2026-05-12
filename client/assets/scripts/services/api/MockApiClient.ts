import {
  errorResponse,
  normalizeClientConfigEnvironment,
  normalizeClientFeatureConfig,
  okResponse,
  type ApiClient,
} from "./ApiClient";
import type {
  AuthGetProfileResponse,
  AuthGetProfileRequest,
  AuthLoginResponse,
  AuthLoginRequest,
  ConfigGetClientRequest,
  ConfigGetClientResponse,
  InventoryDto,
  MatchDto,
  MatchGetDetailResponse,
  MatchGetDetailRequest,
  MatchGetTodayResponse,
  MatchGetTodayRequest,
  PlayerCreateResponse,
  PlayerCreateRequest,
  PlayerAttributeMap,
  PlayerAttributeName,
  PlayerDto,
  PlayerGetMineResponse,
  PlayerRank,
  PlayerUpgradeResponse,
  PlayerUpgradeRequest,
  PredictionDto,
  PredictionListMineResponse,
  PredictionListMineRequest,
  PredictionSubmitResponse,
  PredictionSubmitRequest,
  RewardDto,
  RewardItemDto,
  SettlementDto,
  SettlementClaimResponse,
  SettlementClaimRequest,
  SettlementListMineResponse,
  SettlementListMineRequest,
  UserDto,
} from "./ApiTypes";

const MOCK_NOW = "2026-04-28T10:00:00.000Z";
const PLAYER_ATTRIBUTE_NAMES: readonly PlayerAttributeName[] = [
  "attack",
  "defense",
  "technique",
  "stamina",
  "mentality",
];
const PLAYER_ATTRIBUTE_MAX = 99;
const PLAYER_RANK_DEFINITIONS: readonly {
  rank: PlayerRank;
  minRankScore: number;
  minOverallAttributes: number;
}[] = [
  {
    rank: "training_camp",
    minRankScore: 0,
    minOverallAttributes: 0,
  },
  {
    rank: "reserve",
    minRankScore: 300,
    minOverallAttributes: 80,
  },
  {
    rank: "starter",
    minRankScore: 800,
    minOverallAttributes: 120,
  },
  {
    rank: "core",
    minRankScore: 1600,
    minOverallAttributes: 170,
  },
  {
    rank: "legend",
    minRankScore: 3000,
    minOverallAttributes: 230,
  },
  {
    rank: "king",
    minRankScore: 5000,
    minOverallAttributes: 300,
  },
];

function minutesFromNow(minutes: number): string {
  return new Date(new Date(MOCK_NOW).getTime() + minutes * 60 * 1000).toISOString();
}

function lockAt(kickoffAt: string): string {
  return new Date(new Date(kickoffAt).getTime() - 15 * 60 * 1000).toISOString();
}

export class MockApiClient implements ApiClient {
  public config = {
    getClientConfig: async (request: ConfigGetClientRequest) => {
      const environment = normalizeClientConfigEnvironment(request.environment);
      const isReview = environment === "review";

      return okResponse<ConfigGetClientResponse>(
        normalizeClientFeatureConfig({
          environment,
          version: isReview ? "mock-m13-review" : "mock-m13-default",
          featureFlags: {
            payment: {
              enabled: false,
              owner: "合规/支付负责人",
            },
            pass: {
              enabled: false,
              owner: "商业化负责人",
            },
            ad: {
              enabled: !isReview,
              owner: "商业化负责人",
            },
            poster: {
              enabled: true,
              owner: "社交传播负责人",
            },
            groupShare: {
              enabled: !isReview,
              owner: "社交传播负责人",
            },
            leaderboard: {
              enabled: !isReview,
              owner: "社交传播负责人",
            },
          },
          maintenance: {
            enabled: false,
          },
          fetchedAt: MOCK_NOW,
        }),
      );
    },
  };

  private user: UserDto = {
    id: "user_mock_001",
    openid: "openid_mock_001",
    profile: {
      nickname: "测试用户",
      countryCode: "CN",
    },
    onboardingCompleted: false,
    status: "active",
    createdAt: MOCK_NOW,
    updatedAt: MOCK_NOW,
    lastLoginAt: MOCK_NOW,
  };

  private currentPlayer?: PlayerDto;

  private currentInventory?: InventoryDto;

  private readonly matches: MatchDto[] = [
    this.createMatch("match_mock_001", "海港城", "山谷队", minutesFromNow(180)),
    this.createMatch("match_mock_002", "晨星队", "绿茵城", minutesFromNow(330)),
  ];

  private predictions: PredictionDto[] = [];

  private settlements: SettlementDto[] = [];

  private rewards: RewardDto[] = [];

  public auth = {
    login: async (request: AuthLoginRequest) => {
      this.user = {
        ...this.user,
        profile: {
          ...this.user.profile,
          ...request.profile,
        },
        playerId: this.currentPlayer?.id,
        onboardingCompleted: Boolean(this.currentPlayer),
        lastLoginAt: MOCK_NOW,
        updatedAt: MOCK_NOW,
      };

      return okResponse<AuthLoginResponse>({
        user: this.user,
        playerId: this.currentPlayer?.id,
        onboardingCompleted: this.user.onboardingCompleted,
        serverTime: MOCK_NOW,
      });
    },
    getProfile: async (_request: AuthGetProfileRequest) =>
      okResponse<AuthGetProfileResponse>({
        user: this.user,
        player: this.currentPlayer,
        inventory: this.currentInventory,
      }),
  };

  public player = {
    create: async (request: PlayerCreateRequest) => {
      if (this.currentPlayer) {
        return errorResponse<PlayerCreateResponse>(
          "PLAYER_ALREADY_EXISTS",
          "用户已创建球员",
        );
      }

      if (!request.name || request.name.trim().length < 2) {
        return errorResponse<PlayerCreateResponse>(
          "PLAYER_NAME_INVALID",
          "球员名称不符合规则",
        );
      }

      const now = MOCK_NOW;
      this.currentPlayer = {
        id: "player_mock_001",
        userId: this.user.id,
        name: request.name.trim(),
        templateId: request.templateId,
        appearance: {
          templateId: request.templateId,
          hairId: request.appearance?.hairId,
          uniformColorId: request.appearance?.uniformColorId,
          countryCode: request.appearance?.countryCode,
        },
        attributes: {
          attack: 12,
          defense: 10,
          technique: 14,
          stamina: 11,
          mentality: 13,
        },
        rank: "training_camp",
        rankScore: 0,
        totalTrainingPointsSpent: 0,
        createdAt: now,
        updatedAt: now,
      };

      this.currentInventory = {
        id: "inventory_mock_001",
        userId: this.user.id,
        balances: {
          training_point: 0,
          coin: 0,
          equipment_token: 1,
        },
        itemIds: ["boots_basic", "guard_basic", "gloves_basic"],
        createdAt: now,
        updatedAt: now,
      };
      this.ensureStarterSettlementReward(now);

      this.user = {
        ...this.user,
        playerId: this.currentPlayer.id,
        onboardingCompleted: true,
        updatedAt: now,
      };

      return okResponse<PlayerCreateResponse>({
        player: this.currentPlayer,
        inventory: this.currentInventory,
      });
    },
    getMine: async (_request: Record<string, never>) => {
      if (!this.currentPlayer) {
        return okResponse<PlayerGetMineResponse>({
          player: undefined,
          inventory: undefined,
        });
      }

      return okResponse<PlayerGetMineResponse>({
        player: this.currentPlayer,
        inventory: this.currentInventory,
      });
    },
    upgrade: async (request: PlayerUpgradeRequest) => {
      if (!this.currentPlayer || this.currentPlayer.id !== request.playerId) {
        return errorResponse<PlayerUpgradeResponse>(
          "PLAYER_NOT_FOUND",
          "球员不存在",
        );
      }

      if (!this.currentInventory) {
        return errorResponse<PlayerUpgradeResponse>(
          "INVENTORY_NOT_FOUND",
          "库存不存在",
        );
      }

      if (PLAYER_ATTRIBUTE_NAMES.indexOf(request.attribute) < 0) {
        return errorResponse<PlayerUpgradeResponse>(
          "ATTRIBUTE_INVALID",
          "属性不符合规则",
        );
      }

      const levels = request.levels ?? 1;

      if (
        !Number.isInteger(levels) ||
        levels < 1 ||
        levels > PLAYER_ATTRIBUTE_MAX
      ) {
        return errorResponse<PlayerUpgradeResponse>(
          "ATTRIBUTE_INVALID",
          "升级等级不符合规则",
        );
      }

      const currentValue = this.currentPlayer.attributes[request.attribute];
      const nextValue = currentValue + levels;

      if (nextValue > PLAYER_ATTRIBUTE_MAX) {
        return errorResponse<PlayerUpgradeResponse>(
          "ATTRIBUTE_INVALID",
          "属性已达到上限",
        );
      }

      const spentTrainingPoints = getAttributeUpgradeCost(currentValue, levels);
      const trainingPoints =
        this.currentInventory.balances.training_point ?? 0;

      if (trainingPoints < spentTrainingPoints) {
        return errorResponse<PlayerUpgradeResponse>(
          "INSUFFICIENT_RESOURCE",
          "训练点不足",
        );
      }

      const oldAttributes = {
        ...this.currentPlayer.attributes,
      };
      const oldRank = this.currentPlayer.rank;
      const oldRankScore = this.currentPlayer.rankScore;
      const newAttributes = {
        ...this.currentPlayer.attributes,
        [request.attribute]: nextValue,
      };
      const newRankScore = oldRankScore + spentTrainingPoints;
      const newRank = getRankByProgress(newRankScore, newAttributes);

      this.currentInventory = {
        ...this.currentInventory,
        balances: {
          ...this.currentInventory.balances,
          training_point: trainingPoints - spentTrainingPoints,
        },
        updatedAt: MOCK_NOW,
      };
      this.currentPlayer = {
        ...this.currentPlayer,
        attributes: newAttributes,
        rank: newRank,
        rankScore: newRankScore,
        totalTrainingPointsSpent:
          this.currentPlayer.totalTrainingPointsSpent + spentTrainingPoints,
        updatedAt: MOCK_NOW,
      };

      return okResponse<PlayerUpgradeResponse>({
        player: this.currentPlayer,
        inventory: this.currentInventory,
        oldRank,
        newRank,
        oldRankScore,
        newRankScore,
        oldAttributes,
        newAttributes,
        spentTrainingPoints,
        promoted: oldRank !== newRank,
      });
    },
  };

  public match = {
    getToday: async (_request: MatchGetTodayRequest) =>
      okResponse<MatchGetTodayResponse>({
        matches: this.matches,
        serverTime: MOCK_NOW,
      }),
    getDetail: async (request: MatchGetDetailRequest) => {
      const match = this.matches.find((item) => item.id === request.matchId);

      if (!match) {
        return errorResponse<MatchGetDetailResponse>(
          "MATCH_NOT_FOUND",
          "比赛不存在",
        );
      }

      const myPredictions = this.predictions.filter(
        (prediction) => prediction.matchId === request.matchId,
      );

      return okResponse<MatchGetDetailResponse>({
        match,
        myPredictions,
        serverTime: MOCK_NOW,
        canSubmitPrediction: new Date(MOCK_NOW) < new Date(match.lockAt),
      });
    },
  };

  public prediction = {
    submit: async (request: PredictionSubmitRequest) => {
      const match = this.matches.find((item) => item.id === request.matchId);

      if (!match) {
        return errorResponse<PredictionSubmitResponse>(
          "MATCH_NOT_FOUND",
          "比赛不存在",
        );
      }

      if (new Date(MOCK_NOW) >= new Date(match.lockAt)) {
        return errorResponse<PredictionSubmitResponse>(
          "MATCH_LOCKED",
          "比赛已锁盘",
        );
      }

      if (!this.currentPlayer || this.currentPlayer.id !== request.playerId) {
        return errorResponse<PredictionSubmitResponse>(
          "PLAYER_NOT_FOUND",
          "球员不存在",
        );
      }

      const duplicate = this.predictions.find(
        (item) =>
          item.matchId === request.matchId &&
          item.playerId === request.playerId &&
          item.level === request.level,
      );

      if (duplicate) {
        return errorResponse<PredictionSubmitResponse>(
          "PREDICTION_DUPLICATE",
          "该比赛已提交预测",
        );
      }

      const now = MOCK_NOW;
      const prediction: PredictionDto = {
        id: `prediction_mock_${this.predictions.length + 1}`,
        userId: this.user.id,
        playerId: request.playerId,
        matchId: request.matchId,
        level: request.level,
        pick: request.pick,
        ...(request.sourceGroupKey
          ? { sourceGroupKey: request.sourceGroupKey }
          : {}),
        status: "submitted",
        submittedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      this.predictions = [...this.predictions, prediction];

      return okResponse<PredictionSubmitResponse>({
        prediction,
      });
    },
    listMine: async (request: PredictionListMineRequest) =>
      okResponse<PredictionListMineResponse>({
        predictions: request.matchId
          ? this.predictions.filter((item) => item.matchId === request.matchId)
          : this.predictions,
      }),
  };

  public settlement = {
    listMine: async (request: SettlementListMineRequest) => {
      const settlements = request.matchId
        ? this.settlements.filter((item) => item.matchId === request.matchId)
        : this.settlements;
      const settlementIds = new Set(settlements.map((item) => item.id));

      return okResponse<SettlementListMineResponse>({
        settlements,
        rewards: this.rewards.filter((reward) =>
          settlementIds.has(reward.sourceId),
        ),
      });
    },
    claim: async (request: SettlementClaimRequest) => {
      const reward = this.rewards.find((item) => item.id === request.rewardId);

      if (!reward) {
        return errorResponse<SettlementClaimResponse>(
          "SETTLEMENT_NOT_READY",
          "奖励不存在或尚不可领取",
        );
      }

      if (reward.status === "claimed") {
        return errorResponse<SettlementClaimResponse>(
          "REWARD_ALREADY_CLAIMED",
          "奖励已领取",
        );
      }

      if (reward.status !== "pending") {
        return errorResponse<SettlementClaimResponse>(
          "SETTLEMENT_NOT_READY",
          "奖励尚不可领取",
        );
      }

      if (!this.currentInventory) {
        return errorResponse<SettlementClaimResponse>(
          "INVENTORY_NOT_FOUND",
          "库存不存在",
        );
      }

      const claimedAt = MOCK_NOW;
      this.currentInventory = applyRewardItems(
        this.currentInventory,
        reward.items,
        claimedAt,
      );
      reward.status = "claimed";
      reward.claimedAt = claimedAt;
      reward.updatedAt = claimedAt;
      this.settlements = this.settlements.map((settlement) =>
        settlement.id === reward.sourceId
          ? {
              ...settlement,
              status: "claimed",
              claimedAt,
              updatedAt: claimedAt,
            }
          : settlement,
      );

      return okResponse<SettlementClaimResponse>({
        reward,
        inventory: this.currentInventory,
      });
    },
  };

  private createMatch(
    id: string,
    homeName: string,
    awayName: string,
    kickoffAt: string,
  ): MatchDto {
    return {
      id,
      stage: "group",
      roundName: "小组赛",
      homeTeam: {
        id: `${id}_home`,
        name: homeName,
      },
      awayTeam: {
        id: `${id}_away`,
        name: awayName,
      },
      kickoffAt,
      lockAt: lockAt(kickoffAt),
      status: "scheduled",
      source: {
        provider: "mock",
        sourceMatchId: id,
        lastSyncedAt: MOCK_NOW,
      },
      createdAt: MOCK_NOW,
      updatedAt: MOCK_NOW,
    };
  }

  private ensureStarterSettlementReward(now: string): void {
    if (!this.currentPlayer || this.rewards.length > 0) {
      return;
    }

    const settlementId = "settlement_mock_pending_001";
    const rewardItems: RewardItemDto[] = [
      {
        resourceType: "training_point",
        amount: 18,
      },
    ];

    this.settlements = [
      ...this.settlements,
      {
        id: settlementId,
        userId: this.user.id,
        playerId: this.currentPlayer.id,
        matchId: "match_mock_001",
        predictionId: "prediction_mock_settled_001",
        status: "settled",
        rewardSummary: {
          trainingPoint: 18,
        },
        idempotencyKey: "settlement:match_mock_001:prediction_mock_settled_001",
        settledAt: now,
        createdAt: now,
        updatedAt: now,
      },
    ];
    this.rewards = [
      ...this.rewards,
      {
        id: "reward_mock_pending_001",
        userId: this.user.id,
        sourceType: "prediction_settlement",
        sourceId: settlementId,
        items: rewardItems,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      },
    ];
  }
}

function applyRewardItems(
  inventory: InventoryDto,
  rewardItems: readonly RewardItemDto[],
  updatedAt: string,
): InventoryDto {
  const balances = {
    ...inventory.balances,
  };
  const itemIds = [...inventory.itemIds];

  rewardItems.forEach((item) => {
    if (item.itemId) {
      itemIds.push(item.itemId);
      return;
    }

    balances[item.resourceType] =
      (balances[item.resourceType] ?? 0) + item.amount;
  });

  return {
    ...inventory,
    balances,
    itemIds,
    updatedAt,
  };
}

function getAttributeUpgradeCost(currentValue: number, levels: number): number {
  let amount = 0;

  for (let index = 0; index < levels; index += 1) {
    const normalizedValue = Math.max(1, Math.floor(currentValue + index));
    amount += 5 + Math.floor(normalizedValue / 10) * 3;
  }

  return amount;
}

function calculateOverallAttributes(attributes: PlayerAttributeMap): number {
  return PLAYER_ATTRIBUTE_NAMES.reduce(
    (total, attributeName) => total + (attributes[attributeName] ?? 0),
    0,
  );
}

function getRankByProgress(
  rankScore: number,
  attributes: PlayerAttributeMap,
): PlayerRank {
  let resolvedRank: PlayerRank = "training_camp";
  const overallAttributes = calculateOverallAttributes(attributes);

  for (const definition of PLAYER_RANK_DEFINITIONS) {
    if (
      rankScore >= definition.minRankScore &&
      overallAttributes >= definition.minOverallAttributes
    ) {
      resolvedRank = definition.rank;
    }
  }

  return resolvedRank;
}
