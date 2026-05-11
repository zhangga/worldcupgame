const {
  addPrediction,
  addSettlementJob,
  findDuplicatePrediction,
  findMatch,
  findSettlementJob,
  getDateKey,
  getPayload,
  listMatchesByDate,
  listPredictionsForMatch,
  listPredictionsForUser,
  makeSettlementJobId,
  resetMockStore,
  state,
} = require("../match/mock-store");
const {
  applyRewardItems,
  createEmptyInventory,
  ensureInventoryBalances,
} = require("./inventory");

const STORE_MODE_MEMORY = "memory";
const STORE_MODE_CLOUDBASE = "cloudbase";

function createStore(event = {}, context = {}) {
  const mode = resolveStoreMode(event, context);

  if (mode === STORE_MODE_CLOUDBASE) {
    return new CloudBaseStore({
      db: resolveInjectedCloudBaseDatabase(context),
    });
  }

  return new MemoryStore();
}

function resetMemoryStore() {
  resetMockStore();
}

function resolveInjectedCloudBaseDatabase(context) {
  return context?.__cloudbaseDb;
}

function resolveStoreMode(event, context) {
  const payload = getPayload(event);
  const explicitMode = payload.__store || payload.__storeMode;

  if (explicitMode === STORE_MODE_MEMORY || explicitMode === STORE_MODE_CLOUDBASE) {
    return explicitMode;
  }

  if (
    process.env.CLOUDBASE_STORE === STORE_MODE_CLOUDBASE ||
    process.env.M05_STORE_MODE === STORE_MODE_CLOUDBASE
  ) {
    return STORE_MODE_CLOUDBASE;
  }

  if (
    payload.__mockOpenid ||
    payload.__mockNow ||
    payload.__mockAdmin ||
    payload.__mockSystem
  ) {
    return STORE_MODE_MEMORY;
  }

  if (
    process.env.TCB_ENV ||
    process.env.SCF_NAMESPACE ||
    process.env.TENCENTCLOUD_RUNENV
  ) {
    return STORE_MODE_CLOUDBASE;
  }

  return STORE_MODE_MEMORY;
}

class MemoryStore {
  constructor() {
    this.kind = STORE_MODE_MEMORY;
    this.strictPlayerOwnership = false;
    this.createInventoryOnClaim = true;
  }

  async listMatchesByDate(dateKey, timezone) {
    return listMatchesByDate(dateKey, timezone);
  }

  async findMatch(matchId) {
    return findMatch(matchId) || null;
  }

  async updateMatch(matchId, patch) {
    const match = findMatch(matchId);

    if (!match) {
      return null;
    }

    Object.assign(match, clone(patch));
    return match;
  }

  async upsertMatch(match) {
    const existingIndex = state.matches.findIndex((item) => item.id === match.id);
    const nextMatch = clone(match);

    if (existingIndex >= 0) {
      state.matches[existingIndex] = nextMatch;
      return nextMatch;
    }

    state.matches.push(nextMatch);
    return nextMatch;
  }

  async listPredictionsForUser(userId, matchId, status) {
    return listPredictionsForUser(userId, matchId).filter(
      (prediction) => !status || prediction.status === status,
    );
  }

  async listPredictionsForMatch(matchId) {
    return listPredictionsForMatch(matchId);
  }

  async findDuplicatePrediction(userId, matchId, level) {
    return findDuplicatePrediction(userId, matchId, level) || null;
  }

  async createPrediction(prediction) {
    const duplicate = findDuplicatePrediction(
      prediction.userId,
      prediction.matchId,
      prediction.level,
    );

    if (duplicate) {
      return {
        ok: false,
        errorCode: "PREDICTION_DUPLICATE",
        prediction: duplicate,
      };
    }

    addPrediction(clone(prediction));
    return {
      ok: true,
      prediction,
    };
  }

  async getOrCreateSettlementJob(match, predictions, queuedAt) {
    const existingJob = findSettlementJob(match.id);

    if (existingJob) {
      return existingJob;
    }

    const job = {
      id: makeSettlementJobId(match.id),
      matchId: match.id,
      status: "queued",
      predictionIds: predictions.map((prediction) => prediction.id),
      createdAt: queuedAt,
      updatedAt: queuedAt,
    };

    addSettlementJob(job);
    return job;
  }

  async findSettlementByIdempotencyKey(idempotencyKey) {
    ensureSettlementState();
    return (
      state.settlements.find(
        (settlement) => settlement.idempotencyKey === idempotencyKey,
      ) || null
    );
  }

  async listSettlementsForUser(userId, filters = {}) {
    ensureSettlementState();
    return state.settlements.filter(
      (settlement) =>
        settlement.userId === userId &&
        (!filters.matchId || settlement.matchId === filters.matchId) &&
        (!filters.status || settlement.status === filters.status),
    );
  }

  async listRewardsForUser(userId, filters = {}) {
    ensureSettlementState();
    return state.rewards.filter(
      (reward) =>
        reward.userId === userId &&
        (!filters.status || reward.status === filters.status),
    );
  }

  async createSettlementAndReward({ settlement, reward, prediction, settledAt }) {
    const store = ensureSettlementState();
    const existingSettlement = await this.findSettlementByIdempotencyKey(
      settlement.idempotencyKey,
    );

    if (existingSettlement) {
      return {
        ok: false,
        errorCode: "SETTLEMENT_ALREADY_DONE",
        settlement: existingSettlement,
      };
    }

    const storedPrediction = store.predictions.find(
      (item) => item.id === prediction.id,
    );

    if (storedPrediction) {
      storedPrediction.status = "settled";
      storedPrediction.settlementResult = {
        ...settlement.result,
        settledAt,
      };
      storedPrediction.updatedAt = settledAt;
    }

    store.settlements.push(clone(settlement));
    store.rewards.push(clone(reward));

    return {
      ok: true,
      settlement,
      reward,
    };
  }

  async findReward(rewardId) {
    ensureSettlementState();
    return state.rewards.find((reward) => reward.id === rewardId) || null;
  }

  async claimReward({ rewardId, userId, claimedAt }) {
    const store = ensureSettlementState();
    const reward = store.rewards.find((item) => item.id === rewardId);

    if (!reward || reward.userId !== userId) {
      return failure("SETTLEMENT_NOT_READY", "奖励不存在或尚不可领取");
    }

    if (reward.status === "claimed") {
      return failure("REWARD_ALREADY_CLAIMED", "奖励已领取");
    }

    if (reward.status !== "pending") {
      return failure("SETTLEMENT_NOT_READY", "奖励尚不可领取");
    }

    let inventory = await this.findInventory(userId);

    if (!inventory && this.createInventoryOnClaim) {
      inventory = createEmptyInventory(userId, claimedAt);
      store.inventories.push(inventory);
    }

    if (!inventory) {
      return failure("INVENTORY_NOT_FOUND", "库存不存在");
    }

    applyRewardItems(inventory, reward.items, claimedAt);
    reward.status = "claimed";
    reward.claimedAt = claimedAt;
    reward.updatedAt = claimedAt;
    inventory.updatedAt = claimedAt;

    return {
      ok: true,
      reward,
      inventory,
    };
  }

  async findPlayer(userId, playerId) {
    ensurePlayerState();
    return (
      state.players.find(
        (player) => player.id === playerId && player.userId === userId,
      ) || null
    );
  }

  async upsertPlayer(player) {
    ensurePlayerState();
    const existingIndex = state.players.findIndex((item) => item.id === player.id);
    const nextPlayer = clone(player);

    if (existingIndex >= 0) {
      state.players[existingIndex] = nextPlayer;
      return nextPlayer;
    }

    state.players.push(nextPlayer);
    return nextPlayer;
  }

  async findInventory(userId) {
    ensurePlayerState();
    return state.inventories.find((inventory) => inventory.userId === userId) || null;
  }

  async upsertInventory(inventory) {
    ensurePlayerState();
    const existingIndex = state.inventories.findIndex(
      (item) => item.userId === inventory.userId,
    );
    const nextInventory = ensureInventoryBalances(clone(inventory));

    if (existingIndex >= 0) {
      state.inventories[existingIndex] = nextInventory;
      return nextInventory;
    }

    state.inventories.push(nextInventory);
    return nextInventory;
  }

  async upgradePlayer({ userId, playerId, applyUpgrade }) {
    ensurePlayerState();
    const playerIndex = state.players.findIndex(
      (player) => player.id === playerId && player.userId === userId,
    );
    const inventoryIndex = state.inventories.findIndex(
      (inventory) => inventory.userId === userId,
    );
    const player = playerIndex >= 0 ? clone(state.players[playerIndex]) : null;
    const inventory =
      inventoryIndex >= 0 ? ensureInventoryBalances(clone(state.inventories[inventoryIndex])) : null;
    const result = applyUpgrade({
      player,
      inventory,
    });

    if (!result.ok) {
      return result;
    }

    state.players[playerIndex] = result.player;
    state.inventories[inventoryIndex] = result.inventory;
    return result;
  }

  async deleteSmokeData({ matchId, userId, playerId }) {
    ensureSettlementState();
    ensurePlayerState();
    state.rewards = state.rewards.filter((reward) => reward.userId !== userId);
    state.settlements = state.settlements.filter(
      (settlement) => settlement.matchId !== matchId,
    );
    state.predictions = state.predictions.filter(
      (prediction) => prediction.matchId !== matchId,
    );
    state.inventories = state.inventories.filter(
      (inventory) => inventory.userId !== userId,
    );
    state.players = state.players.filter((player) => player.id !== playerId);
    state.matches = state.matches.filter((match) => match.id !== matchId);
  }
}

class CloudBaseStore {
  constructor(options = {}) {
    this.kind = STORE_MODE_CLOUDBASE;
    this.strictPlayerOwnership = true;
    this.createInventoryOnClaim = false;
    this.db = options.db || createCloudBaseDatabase();
  }

  async listMatchesByDate(dateKey, timezone) {
    const matches = await this._list("matches", {});
    return matches
      .filter((match) => getDateKey(new Date(match.kickoffAt), timezone) === dateKey)
      .sort((left, right) => left.kickoffAt.localeCompare(right.kickoffAt));
  }

  async findMatch(matchId) {
    return this._getOne("matches", {
      id: matchId,
    });
  }

  async updateMatch(matchId, patch) {
    await this._updateWhere(
      "matches",
      {
        id: matchId,
      },
      patch,
    );
    return this.findMatch(matchId);
  }

  async upsertMatch(match) {
    return this._upsertById("matches", match);
  }

  async listPredictionsForUser(userId, matchId, status) {
    const query = {
      userId,
    };

    if (matchId) {
      query.matchId = matchId;
    }

    if (status) {
      query.status = status;
    }

    return this._list("predictions", query);
  }

  async listPredictionsForMatch(matchId) {
    return this._list("predictions", {
      matchId,
    });
  }

  async findDuplicatePrediction(userId, matchId, level) {
    return this._getOne("predictions", {
      userId,
      matchId,
      level,
    });
  }

  async createPrediction(prediction) {
    const duplicate = await this.findDuplicatePrediction(
      prediction.userId,
      prediction.matchId,
      prediction.level,
    );

    if (duplicate) {
      return {
        ok: false,
        errorCode: "PREDICTION_DUPLICATE",
        prediction: duplicate,
      };
    }

    try {
      await this._add("predictions", prediction);
    } catch (error) {
      if (isDuplicateError(error)) {
        return {
          ok: false,
          errorCode: "PREDICTION_DUPLICATE",
        };
      }

      throw error;
    }

    return {
      ok: true,
      prediction,
    };
  }

  async getOrCreateSettlementJob(match, predictions, queuedAt) {
    return {
      id: makeSettlementJobId(match.id),
      matchId: match.id,
      status: "queued",
      predictionIds: predictions.map((prediction) => prediction.id),
      createdAt: queuedAt,
      updatedAt: queuedAt,
    };
  }

  async findSettlementByIdempotencyKey(idempotencyKey) {
    return this._getOne("settlements", {
      idempotencyKey,
    });
  }

  async listSettlementsForUser(userId, filters = {}) {
    const query = {
      userId,
    };

    if (filters.matchId) {
      query.matchId = filters.matchId;
    }

    if (filters.status) {
      query.status = filters.status;
    }

    return this._list("settlements", query);
  }

  async listRewardsForUser(userId, filters = {}) {
    const query = {
      userId,
    };

    if (filters.status) {
      query.status = filters.status;
    }

    return this._list("rewards", query);
  }

  async createSettlementAndReward({ settlement, reward, prediction, settledAt }) {
    return this._withTransaction(async (store) => {
      const existingSettlement = await store.findSettlementByIdempotencyKey(
        settlement.idempotencyKey,
      );

      if (existingSettlement) {
        return {
          ok: false,
          errorCode: "SETTLEMENT_ALREADY_DONE",
          settlement: existingSettlement,
        };
      }

      try {
        await store._add("settlements", settlement);
        await store._add("rewards", reward);
        await store._updateWhere(
          "predictions",
          {
            id: prediction.id,
          },
          {
            status: "settled",
            settlementResult: {
              ...settlement.result,
              settledAt,
            },
            updatedAt: settledAt,
          },
        );
      } catch (error) {
        if (isDuplicateError(error)) {
          return {
            ok: false,
            errorCode: "SETTLEMENT_ALREADY_DONE",
          };
        }

        throw error;
      }

      return {
        ok: true,
        settlement,
        reward,
      };
    });
  }

  async findReward(rewardId) {
    return this._getOne("rewards", {
      id: rewardId,
    });
  }

  async claimReward({ rewardId, userId, claimedAt }) {
    return this._withTransaction(async (store) => {
      const reward = await store._getOne("rewards", {
        id: rewardId,
        userId,
      });

      if (!reward) {
        return failure("SETTLEMENT_NOT_READY", "奖励不存在或尚不可领取");
      }

      if (reward.status === "claimed") {
        return failure("REWARD_ALREADY_CLAIMED", "奖励已领取");
      }

      if (reward.status !== "pending") {
        return failure("SETTLEMENT_NOT_READY", "奖励尚不可领取");
      }

      const inventory = await store.findInventory(userId);

      if (!inventory) {
        return failure("INVENTORY_NOT_FOUND", "库存不存在");
      }

      const nextInventory = ensureInventoryBalances(clone(inventory));
      const nextReward = clone(reward);

      applyRewardItems(nextInventory, nextReward.items, claimedAt);
      nextReward.status = "claimed";
      nextReward.claimedAt = claimedAt;
      nextReward.updatedAt = claimedAt;
      nextInventory.updatedAt = claimedAt;

      const rewardUpdate = await store._updateWhere(
        "rewards",
        {
          id: rewardId,
          userId,
          status: "pending",
        },
        toUpdateData(nextReward),
      );

      if (!hasMatchedUpdate(rewardUpdate)) {
        return failure("REWARD_ALREADY_CLAIMED", "奖励已领取");
      }

      await store._updateWhere(
        "inventories",
        {
          userId,
        },
        toUpdateData(nextInventory),
      );

      return {
        ok: true,
        reward: nextReward,
        inventory: nextInventory,
      };
    });
  }

  async findPlayer(userId, playerId) {
    return this._getOne("players", {
      id: playerId,
      userId,
    });
  }

  async upsertPlayer(player) {
    return this._upsertById("players", player);
  }

  async findInventory(userId) {
    return this._getOne("inventories", {
      userId,
    });
  }

  async upsertInventory(inventory) {
    return this._upsertById("inventories", ensureInventoryBalances(clone(inventory)));
  }

  async upgradePlayer({ userId, playerId, applyUpgrade }) {
    return this._withTransaction(async (store) => {
      const player = await store.findPlayer(userId, playerId);
      const inventory = await store.findInventory(userId);
      const result = applyUpgrade({
        player: player ? clone(player) : null,
        inventory: inventory ? ensureInventoryBalances(clone(inventory)) : null,
      });

      if (!result.ok) {
        return result;
      }

      const inventoryQuery = {
        userId,
      };

      if (typeof inventory?.balances?.training_point === "number") {
        inventoryQuery["balances.training_point"] =
          inventory.balances.training_point;
      }

      const inventoryUpdate = await store._updateWhere(
        "inventories",
        inventoryQuery,
        toUpdateData(result.inventory),
      );

      if (!hasMatchedUpdate(inventoryUpdate)) {
        return failure("INSUFFICIENT_RESOURCE", "训练点不足");
      }

      await store._updateWhere(
        "players",
        {
          id: playerId,
          userId,
        },
        toUpdateData(result.player),
      );

      return result;
    });
  }

  async deleteSmokeData({ matchId, userId, playerId }) {
    await this._removeWhere("rewards", {
      userId,
    });
    await this._removeWhere("settlements", {
      matchId,
    });
    await this._removeWhere("predictions", {
      matchId,
    });
    await this._removeWhere("inventories", {
      userId,
    });
    await this._removeWhere("players", {
      id: playerId,
    });
    await this._removeWhere("matches", {
      id: matchId,
    });
  }

  async _withTransaction(operation) {
    if (this.db && typeof this.db.runTransaction === "function") {
      return this.db.runTransaction(async (transaction) =>
        operation(new CloudBaseStore({ db: transaction })),
      );
    }

    return operation(this);
  }

  async _list(collectionName, query, limit = 100) {
    const response = await this.db.collection(collectionName).where(query).limit(limit).get();
    return response.data || [];
  }

  async _getOne(collectionName, query) {
    const response = await this.db
      .collection(collectionName)
      .where(query)
      .limit(1)
      .get();
    return response.data?.[0] || null;
  }

  async _add(collectionName, doc) {
    return this.db.collection(collectionName).add({
      data: toInsertData(doc),
    });
  }

  async _updateWhere(collectionName, query, data) {
    return this.db.collection(collectionName).where(query).update({
      data: toUpdateData(data),
    });
  }

  async _upsertById(collectionName, doc) {
    const existing = await this._getOne(collectionName, {
      id: doc.id,
    });

    if (existing) {
      await this._updateWhere(
        collectionName,
        {
          id: doc.id,
        },
        doc,
      );
      return doc;
    }

    await this._add(collectionName, doc);
    return doc;
  }

  async _removeWhere(collectionName, query) {
    return this.db.collection(collectionName).where(query).remove();
  }
}

function createCloudBaseDatabase() {
  const cloud = loadCloudBaseSdk();

  if (cloud.__sdkName === "wx-server-sdk") {
    cloud.init({
      env: process.env.TCB_ENV || cloud.DYNAMIC_CURRENT_ENV,
    });
    return cloud.database();
  }

  const app = cloud.init({
    env: process.env.TCB_ENV || process.env.CLOUDBASE_ENV || cloud.SYMBOL_CURRENT_ENV,
  });
  return app.database();
}

function loadCloudBaseSdk() {
  try {
    return require("@cloudbase/node-sdk");
  } catch (cloudbaseError) {
    try {
      const wxCloud = require("wx-server-sdk");
      wxCloud.__sdkName = "wx-server-sdk";
      return wxCloud;
    } catch (wxError) {
      throw new Error(
        "CloudBase store requires @cloudbase/node-sdk or wx-server-sdk in the cloud function runtime",
      );
    }
  }
}

function ensureSettlementState() {
  if (!Array.isArray(state.settlements)) {
    state.settlements = [];
  }

  if (!Array.isArray(state.rewards)) {
    state.rewards = [];
  }

  if (!Array.isArray(state.inventories)) {
    state.inventories = [];
  }

  return state;
}

function ensurePlayerState() {
  if (!Array.isArray(state.players)) {
    state.players = [];
  }

  if (!Array.isArray(state.inventories)) {
    state.inventories = [];
  }

  return state;
}

function failure(errorCode, message) {
  return {
    ok: false,
    errorCode,
    message,
  };
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

function toInsertData(doc) {
  const data = clone(doc);

  if (data && data.id && !data._id) {
    data._id = data.id;
  }

  return data;
}

function toUpdateData(doc) {
  const data = clone(doc);

  if (data && Object.prototype.hasOwnProperty.call(data, "_id")) {
    delete data._id;
  }

  return data;
}

function isDuplicateError(error) {
  const text = `${error?.code || ""} ${error?.message || ""}`.toLowerCase();
  return text.includes("duplicate") || text.includes("already exists");
}

function hasMatchedUpdate(response) {
  const count =
    response?.updated ??
    response?.stats?.updated ??
    response?.stats?.updatedCount ??
    response?.modifiedCount;

  return typeof count === "number" ? count > 0 : true;
}

module.exports = {
  STORE_MODE_CLOUDBASE,
  STORE_MODE_MEMORY,
  createStore,
  memoryState: state,
  resetMemoryStore,
  resolveStoreMode,
};
