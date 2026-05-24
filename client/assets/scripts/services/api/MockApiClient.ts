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
  LeaderboardEntryDto,
  LeaderboardGetDailyRequest,
  LeaderboardGetDailyResponse,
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
  PkListOpponentCandidatesRequest,
  PkListOpponentCandidatesResponse,
  PkOpponentCandidateDto,
  PkSimulateRequest,
  PkSimulateResponse,
  PosterMetaDto,
  PosterRenderConfigRequest,
  PosterRenderConfigResponse,
  PosterSaveMetaRequest,
  PosterSaveMetaResponse,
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
  SocialGetGroupRankRequest,
  SocialGetGroupRankResponse,
  SocialResolveGroupContextRequest,
  SocialResolveGroupContextResponse,
  SubscribeGetSettlementReminderConfigResponse,
  SubscribeRecordSettlementReminderPreferenceResponse,
  UserDto,
} from "./ApiTypes";

const MOCK_NOW = "2026-04-28T10:00:00.000Z";
const MOCK_MINI_PROGRAM_CODE_PROMPT = "扫码回到夏日足球杯";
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
            pk: {
              enabled: !isReview,
              owner: "社交传播负责人",
            },
            leaderboard: {
              enabled: !isReview,
              owner: "社交传播负责人",
            },
            subscribe: {
              enabled: !isReview,
              owner: "召回负责人",
            },
          },
          subscribe: {
            settlementReminder: {
              templateStatus: "missing",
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

  private posterMetas: PosterMetaDto[] = [];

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

  public subscribe = {
    getSettlementReminderConfig: async () =>
      okResponse<SubscribeGetSettlementReminderConfigResponse>({
        scene: "settlement_result_ready",
        available: false,
        templateStatus: "missing",
        hiddenReason: "template_missing",
        requestedAt: MOCK_NOW,
      }),
    recordSettlementReminderPreference: async () =>
      okResponse<SubscribeRecordSettlementReminderPreferenceResponse>({
        preferenceKey: "subscribe_mock_user_mock_001_settlement_result_ready",
        templateId: "mock_template_missing",
        matchId: "mock_match_missing",
        status: "denied",
        shouldRequestAgain: false,
        message: "已关闭赛后提醒，不再打扰",
        recordedAt: MOCK_NOW,
      }),
  };

  public poster = {
    renderConfig: async (request: PosterRenderConfigRequest) => {
      const validTemplateIds = new Set([
        "poster_promotion_static",
        "poster_magic_hit_static",
        "poster_pk_report_static",
      ]);

      if (!validTemplateIds.has(request.templateId)) {
        return errorResponse<PosterRenderConfigResponse>(
          "REQUEST_INVALID",
          "海报生成失败，请稍后重试",
        );
      }

      const now = MOCK_NOW;
      const posterData = {
        projectName: "夏日足球杯",
        playerName: "晴空前锋",
        rankLabel: "预备队",
        hitResultText: "从训练营冲到预备队",
        miniProgramCodePlaceholder: MOCK_MINI_PROGRAM_CODE_PROMPT,
        ...(request.posterData ?? {}),
      };
      const sourceScene = request.sourceScene || "promotion";
      const posterMetaId = makePosterMetaId(
        this.user.id,
        request.templateId,
        sourceScene,
        posterData,
      );
      const imagePath = `cloud://poster-runtime/${this.user.id}/${posterMetaId}.png`;
      const posterMeta: PosterMetaDto = {
        id: posterMetaId,
        userId: this.user.id,
        templateId: request.templateId,
        templateType: toPosterTemplateType(request.templateId),
        sourceScene,
        status: "rendered",
        imagePath,
        posterData,
        renderVersion: "mock-poster-runtime-v1",
        createdAt: now,
        updatedAt: now,
      };

      return okResponse<PosterRenderConfigResponse>({
        template: {
          id: request.templateId,
          name: getMockPosterTemplateName(request.templateId),
          type: posterMeta.templateType,
          package: "art-social",
          fields: Object.keys(posterData),
        },
        renderConfig: {
          canvas: {
            width: 1080,
            height: 1440,
          },
          fields: Object.keys(posterData),
          assetIds: {
            background: `${request.templateId}_1080x1440`,
          },
        },
        imagePath,
        posterMeta,
        sharePayload: {
          title: `夏日足球杯 · ${getMockPosterTemplateName(request.templateId)}`,
          imagePath,
          query: {
            source: "poster_share",
            templateId: request.templateId,
            posterId: posterMeta.id,
          },
        },
      });
    },
    savePosterMeta: async (request: PosterSaveMetaRequest) => {
      const existing = this.posterMetas.find(
        (item) => item.id === request.posterMeta.id && item.status === "saved",
      );
      const savedAt = MOCK_NOW;
      const savedPosterMeta: PosterMetaDto = {
        ...request.posterMeta,
        status: "saved",
        updatedAt: savedAt,
        savedAt,
      };

      if (!existing) {
        this.posterMetas.push(savedPosterMeta);
      }

      return okResponse<PosterSaveMetaResponse>({
        posterMeta: existing ?? savedPosterMeta,
        idempotent: Boolean(existing),
      });
    },
  };

  public social = {
    resolveGroupContext: async (request: SocialResolveGroupContextRequest) => {
      if (request.sourceGroupKey && isValidMockGroupKey(request.sourceGroupKey)) {
        return okResponse<SocialResolveGroupContextResponse>({
          sourceGroupKey: request.sourceGroupKey,
          groupKeyMode: request.sourceGroupKey.startsWith("mock_")
            ? "mock"
            : "provided",
          resolved: true,
          resolvedAt: MOCK_NOW,
        });
      }

      if (request.decryptedGroupId) {
        return okResponse<SocialResolveGroupContextResponse>({
          sourceGroupKey: `wxgrp_${hashString(request.decryptedGroupId)}`,
          groupKeyMode: "wechat_group",
          resolved: true,
          resolvedAt: MOCK_NOW,
        });
      }

      return okResponse<SocialResolveGroupContextResponse>({
        sourceGroupKey: "mock_group_summer_cup",
        groupKeyMode: "mock",
        resolved: false,
        fallbackReason: request.shareTicket
          ? "group_decrypt_unavailable"
          : "share_ticket_missing",
        resolvedAt: MOCK_NOW,
      });
    },
    getGroupRank: async (request: SocialGetGroupRankRequest) =>
      okResponse<SocialGetGroupRankResponse>({
        matchId: request.matchId,
        sourceGroupKey: request.sourceGroupKey,
        groupKeyMode: request.sourceGroupKey.startsWith("mock_")
          ? "mock"
          : "provided",
        rankSource: "mock_fallback",
        entries: [
          {
            rank: 1,
            userId: "mock_group_user_1",
            playerId: "mock_group_player_1",
            playerName: "晴空前锋",
            score: 4,
            predictionCount: 1,
            bestLevel: "SUPER",
            hitText: "SUPER 趣味预测 4分",
          },
          {
            rank: 2,
            userId: "mock_group_user_2",
            playerId: "mock_group_player_2",
            playerName: "海风铁卫",
            score: 3,
            predictionCount: 1,
            bestLevel: "L3",
            hitText: "L3 趣味预测 3分",
          },
          {
            rank: 3,
            userId: "mock_group_user_3",
            playerId: "mock_group_player_3",
            playerName: "绿茵新人",
            score: 2,
            predictionCount: 1,
            bestLevel: "L2",
            hitText: "L2 趣味预测 2分",
          },
        ],
        updatedAt: MOCK_NOW,
      }),
  };

  public leaderboard = {
    getDaily: async (request: LeaderboardGetDailyRequest) => {
      const scoreType = request.scoreType || "rankScore";
      const dateKey = request.dateKey || MOCK_NOW.slice(0, 10);
      const rows = buildMockLeaderboardRows(scoreType);
      const currentPlayerEntry = this.currentPlayer
        ? {
            rank: scoreType === "predictionScore" ? 8 : 6,
            userId: this.user.id,
            playerId: this.currentPlayer.id,
            displayName: this.currentPlayer.name,
            playerName: this.currentPlayer.name,
            score:
              scoreType === "predictionScore"
                ? this.predictions.length * 2
                : this.currentPlayer.rankScore,
            rankLabel: getMockRankLabel(this.currentPlayer.rank),
            predictionCount: this.predictions.length,
            profileMode: "authorized" as const,
            avatarFallback: "avatar_current_player",
            updatedAt: MOCK_NOW,
          }
        : undefined;

      return okResponse<LeaderboardGetDailyResponse>({
        boardId: `leaderboard_${request.scope || "world"}_${scoreType}_${dateKey}`,
        scope: request.scope || "world",
        scoreType,
        dateKey,
        timezone: "Asia/Shanghai",
        entries: rows,
        myEntry: currentPlayerEntry,
        totalCount: rows.length + (currentPlayerEntry ? 1 : 0),
        filteredCount: 0,
        rankSource: "mock_unavailable",
        emptyText: "今日榜单还在热身，完成预测或升级后再来看",
        updatedAt: MOCK_NOW,
      });
    },
  };

  public pk = {
    listOpponentCandidates: async (request: PkListOpponentCandidatesRequest) => {
      if (!this.currentPlayer || this.currentPlayer.id !== request.playerId) {
        return errorResponse<PkListOpponentCandidatesResponse>(
          "PLAYER_NOT_FOUND",
          "PK 球员不存在",
        );
      }

      const sourceGroupKey = request.sourceGroupKey?.trim();
      const limit = clampMockPkLimit(request.limit);
      const candidates = buildMockPkOpponentCandidates(sourceGroupKey).slice(
        0,
        limit,
      );

      return okResponse<PkListOpponentCandidatesResponse>({
        playerId: this.currentPlayer.id,
        sourceGroupKey,
        candidates,
        fallbackText:
          "微信好友链未就绪时，先用群内预测和全服榜单推荐 PK 对手",
        updatedAt: MOCK_NOW,
      });
    },
    simulate: async (request: PkSimulateRequest) => {
      const leftPlayer =
        this.currentPlayer?.id === request.leftPlayerId
          ? this.currentPlayer
          : null;
      const rightCandidate = buildMockPkOpponentCandidates(
        "mock_group_summer_cup",
      ).find((candidate) => candidate.playerId === request.rightPlayerId);

      if (!leftPlayer || !rightCandidate) {
        return errorResponse<PkSimulateResponse>(
          "PLAYER_NOT_FOUND",
          "PK 球员不存在",
        );
      }

      return okResponse<PkSimulateResponse>(
        buildMockPkSimulationReport(leftPlayer, rightCandidate, request.seed),
      );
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

function toPosterTemplateType(templateId: string): string {
  if (templateId === "poster_magic_hit_static") {
    return "magic_hit";
  }

  if (templateId === "poster_pk_report_static") {
    return "pk_report";
  }

  return "promotion";
}

function getMockPosterTemplateName(templateId: string): string {
  if (templateId === "poster_magic_hit_static") {
    return "神预测命中卡";
  }

  if (templateId === "poster_pk_report_static") {
    return "PK 战报";
  }

  return "晋升卡";
}

function isValidMockGroupKey(value: string): boolean {
  return /^[A-Za-z0-9_-]{3,64}$/.test(value);
}

function buildMockPkOpponentCandidates(
  sourceGroupKey?: string,
): PkOpponentCandidateDto[] {
  const groupCandidate: PkOpponentCandidateDto = {
    playerId: "player_mock_group_top",
    userId: "user_mock_group_top",
    playerName: "群内强敌",
    rank: "starter",
    rankLabel: "主力",
    rankScore: 1200,
    overallPower: 82,
    source: sourceGroupKey ? "group" : "leaderboard",
    reason: sourceGroupKey ? "来自同一群预测入口" : "来自全服段位榜候选",
  };

  return [
    groupCandidate,
    {
      playerId: "player_mock_world_top",
      userId: "user_mock_world_top",
      playerName: "全服高手",
      rank: "starter",
      rankLabel: "主力",
      rankScore: 1400,
      overallPower: 88,
      source: "leaderboard",
      reason: "来自全服段位榜候选",
    },
    {
      playerId: "player_mock_ai_keeper",
      userId: "user_mock_ai_keeper",
      playerName: "AI 门将",
      rank: "reserve",
      rankLabel: "预备队",
      rankScore: 720,
      overallPower: 74,
      source: "ai",
      reason: "好友链不可用时的练习对手",
    },
  ];
}

function buildMockLeaderboardRows(
  scoreType: "rankScore" | "predictionScore",
): LeaderboardEntryDto[] {
  const isPredictionBoard = scoreType === "predictionScore";

  return [
    {
      rank: 1,
      userId: "user_mock_world_top",
      playerId: "player_mock_world_top",
      displayName: isPredictionBoard ? "神预测队长" : "全服高手",
      playerName: isPredictionBoard ? "神预测队长" : "全服高手",
      score: isPredictionBoard ? 18 : 1400,
      rankLabel: isPredictionBoard ? "SUPER 连中" : "主力",
      predictionCount: isPredictionBoard ? 6 : 3,
      profileMode: "fallback",
      avatarFallback: "avatar_gold",
      updatedAt: MOCK_NOW,
    },
    {
      rank: 2,
      userId: "user_mock_group_top",
      playerId: "player_mock_group_top",
      displayName: isPredictionBoard ? "比分狙击手" : "群内强敌",
      playerName: isPredictionBoard ? "比分狙击手" : "群内强敌",
      score: isPredictionBoard ? 15 : 1200,
      rankLabel: isPredictionBoard ? "L3 稳定命中" : "主力",
      predictionCount: isPredictionBoard ? 5 : 2,
      profileMode: "fallback",
      avatarFallback: "avatar_silver",
      updatedAt: MOCK_NOW,
    },
    {
      rank: 3,
      userId: "user_mock_ai_keeper",
      playerId: "player_mock_ai_keeper",
      displayName: isPredictionBoard ? "赛程研究员" : "AI 门将",
      playerName: isPredictionBoard ? "赛程研究员" : "AI 门将",
      score: isPredictionBoard ? 12 : 720,
      rankLabel: isPredictionBoard ? "L2 连胜" : "预备队",
      predictionCount: isPredictionBoard ? 4 : 1,
      profileMode: "fallback",
      avatarFallback: "avatar_bronze",
      updatedAt: MOCK_NOW,
    },
  ];
}

function buildMockPkSimulationReport(
  leftPlayer: PlayerDto,
  rightCandidate: PkOpponentCandidateDto,
  seed?: string,
): PkSimulateResponse {
  const resolvedSeed = seed || `${leftPlayer.id}:${rightCandidate.playerId}`;

  return {
    reportId: `pk_mock_${hashString(resolvedSeed)}`,
    seed: resolvedSeed,
    simulatedAt: MOCK_NOW,
    leftPlayer: {
      id: leftPlayer.id,
      userId: leftPlayer.userId,
      name: leftPlayer.name,
      rank: leftPlayer.rank,
      rankLabel: getMockRankLabel(leftPlayer.rank),
      rankScore: leftPlayer.rankScore,
      overallPower: calculateOverallAttributes(leftPlayer.attributes),
    },
    rightPlayer: {
      id: rightCandidate.playerId,
      userId: rightCandidate.userId,
      name: rightCandidate.playerName,
      rank: rightCandidate.rank,
      rankLabel: rightCandidate.rankLabel,
      rankScore: rightCandidate.rankScore,
      overallPower: rightCandidate.overallPower,
    },
    score: {
      left: 2,
      right: 1,
    },
    scoreText: "2 : 1",
    winner: "left",
    winnerPlayerId: leftPlayer.id,
    events: [
      {
        minute: 18,
        type: "goal",
        side: "left",
        playerId: leftPlayer.id,
        playerName: leftPlayer.name,
        text: `18' ${leftPlayer.name} 抓住空当破门`,
      },
      {
        minute: 57,
        type: "save",
        side: "right",
        playerId: rightCandidate.playerId,
        playerName: rightCandidate.playerName,
        text: `57' ${rightCandidate.playerName} 门前完成扑救`,
      },
      {
        minute: 79,
        type: "counter",
        side: "left",
        playerId: leftPlayer.id,
        playerName: leftPlayer.name,
        text: `79' ${leftPlayer.name} 快速反击打穿边路`,
      },
    ],
    posterTemplateId: "poster_pk_report_static",
  };
}

function getMockRankLabel(rank: string): string {
  if (rank === "training_camp") {
    return "训练营";
  }

  if (rank === "reserve") {
    return "预备队";
  }

  if (rank === "starter") {
    return "主力";
  }

  if (rank === "core") {
    return "核心";
  }

  if (rank === "legend") {
    return "传奇";
  }

  if (rank === "king") {
    return "球王";
  }

  return rank;
}

function clampMockPkLimit(value?: number): number {
  const numberValue = Number(value);

  if (!Number.isFinite(numberValue)) {
    return 5;
  }

  return Math.max(1, Math.min(5, Math.floor(numberValue)));
}

function makePosterMetaId(
  userId: string,
  templateId: string,
  sourceScene: string,
  posterData: Record<string, string>,
): string {
  return `poster_${hashString(
    JSON.stringify({
      userId,
      templateId,
      sourceScene,
      posterData,
    }),
  )}`;
}

function hashString(value: string): string {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash.toString(36);
}
