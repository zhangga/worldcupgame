import assert from "node:assert/strict";
import { setImmediate as waitImmediate } from "node:timers/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adminFunction = require("../../cloudbase/functions/admin/index.js");
const predictionFunction = require("../../cloudbase/functions/prediction/index.js");
const settlementFunction = require("../../cloudbase/functions/settlement/index.js");
const playerFunction = require("../../cloudbase/functions/player/index.js");
const {
  STORE_MODE_CLOUDBASE,
  createStore,
} = require("../../cloudbase/functions/_shared/store.js");

const useLiveCloudBase =
  process.env.M06_LIVE_CLOUDBASE === "1" ||
  process.env.M06_STORE_MODE === "cloudbase";
let fakeDb;
let context;
let store;

const matchId = "match_m06_idempotency";
const openid = "openid_m06_idempotency";
const adminOpenid = "openid_m06_admin";
const userId = `user_${openid}`;
const playerId = "player_m06_idempotency";
const beforeLock = "2026-05-14T01:00:00.000Z";
const afterLock = "2026-05-14T05:00:00.000Z";
const eventBase = {
  __store: STORE_MODE_CLOUDBASE,
  __mockOpenid: openid,
};

const summary = [];

async function main() {
  fakeDb = useLiveCloudBase ? undefined : new FakeCloudBaseDb();
  context = {
    requestId: useLiveCloudBase
      ? "req_m06_cloudbase_live"
      : "req_m06_cloudbase_fake",
    ...(fakeDb ? { __cloudbaseDb: fakeDb } : {}),
  };
  store = createStore(
    {
      __store: STORE_MODE_CLOUDBASE,
    },
    context,
  );

  let passed = false;

  try {
    await cleanup();
    await seedBaseState();
    await assertDuplicateSubmitIsIdempotent();
    await recordMatchResult();
    const reward = await assertRepeatedSettlementIsIdempotent();
    await assertRepeatedClaimIsIdempotent(reward);
    await assertConcurrentUpgradeIsAtomic();
    passed = true;
  } finally {
    await cleanup();
  }

  if (passed) {
    summary.push(["cleanup", "pass"]);
    console.table(
      summary.map(([caseName, status]) => ({
        case: caseName,
        status,
      })),
    );
    console.log(
      `M06 ${useLiveCloudBase ? "live CloudBase" : "fake CloudBase"} idempotency transaction passed`,
    );
  }
}

async function seedBaseState() {
  await store.upsertMatch({
    id: matchId,
    stage: "group",
    roundName: "M06 idempotency",
    homeTeam: {
      id: "m06_home",
      name: "Summer Red",
      shortName: "RED",
    },
    awayTeam: {
      id: "m06_away",
      name: "Harbor Blue",
      shortName: "BLU",
    },
    kickoffAt: "2026-05-14T02:30:00.000Z",
    lockAt: "2026-05-14T02:15:00.000Z",
    status: "scheduled",
    source: {
      provider: useLiveCloudBase ? "m06-live-smoke" : "m06-fake-cloudbase",
      sourceMatchId: matchId,
    },
    createdAt: beforeLock,
    updatedAt: beforeLock,
  });

  await store.upsertPlayer({
    id: playerId,
    userId,
    name: "M06 Idempotency",
    templateId: "balanced_rookie",
    appearance: {
      templateId: "balanced_rookie",
    },
    attributes: {
      attack: 9,
      defense: 18,
      technique: 17,
      stamina: 17,
      mentality: 18,
    },
    rank: "training_camp",
    rankScore: 295,
    totalTrainingPointsSpent: 0,
    createdAt: beforeLock,
    updatedAt: beforeLock,
  });

  await store.upsertInventory({
    id: `inventory_${userId}`,
    userId,
    balances: {
      training_point: 0,
      coin: 0,
      rank_score: 0,
      equipment_token: 0,
    },
    items: [],
    createdAt: beforeLock,
    updatedAt: beforeLock,
  });
}

async function assertDuplicateSubmitIsIdempotent() {
  const firstEvent = {
    ...eventBase,
    __mockNow: beforeLock,
    action: "submit",
    matchId,
    playerId,
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
  };
  const duplicateEvent = {
    ...firstEvent,
    pick: {
      level: "L1",
      outcome: "away_win",
    },
  };
  const responses = await Promise.all([
    predictionFunction.main(firstEvent, context),
    predictionFunction.main(duplicateEvent, context),
  ]);
  const { okResponse, failedResponse } = splitOneSuccessOneFailure(
    responses,
    "PREDICTION_DUPLICATE",
    "duplicate prediction submit",
  );
  const predictions = await store.listPredictionsForMatch(matchId);

  assert.equal(predictions.length, 1);
  assert.equal(predictions[0].id, okResponse.data.prediction.id);
  assert.equal(predictions[0].pick.outcome, "home_win");
  assert.equal(failedResponse.errorCode, "PREDICTION_DUPLICATE");
  summary.push(["duplicate submit", "pass"]);
}

async function recordMatchResult() {
  const result = await adminFunction.main(
    {
      ...eventBase,
      __mockAdmin: true,
      __mockOpenid: adminOpenid,
      __mockNow: afterLock,
      action: "setMatchResult",
      matchId,
      finalScore: {
        home: 2,
        away: 1,
      },
      outcome: "home_win",
      firstGoalSide: "home",
      specialEvents: ["red_card"],
      reviewEvidence: ["M06 idempotency test"],
      resultSource: "manual_admin",
    },
    context,
  );

  assert.equal(result.ok, true);
  assert.equal(result.data.match.status, "finished");
}

async function assertRepeatedSettlementIsIdempotent() {
  const settleEvent = {
    ...eventBase,
    __mockAdmin: true,
    __mockOpenid: adminOpenid,
    __mockNow: afterLock,
    action: "settleMatch",
    matchId,
  };
  const responses = await Promise.all([
    settlementFunction.main(settleEvent, context),
    settlementFunction.main(settleEvent, context),
  ]);

  assert.equal(responses.every((response) => response.ok), true);
  assert.equal(
    responses.reduce((total, response) => total + response.data.settledCount, 0),
    1,
  );
  assert.equal(
    responses.reduce((total, response) => total + response.data.rewardCount, 0),
    1,
  );

  const repeated = await settlementFunction.main(settleEvent, context);
  assert.equal(repeated.ok, true);
  assert.equal(repeated.data.settledCount, 0);
  assert.equal(repeated.data.skippedCount, 1);

  const settlements = await store.listSettlementsForUser(userId, { matchId });
  const rewards = await store.listRewardsForUser(userId);
  const predictions = await store.listPredictionsForMatch(matchId);

  assert.equal(settlements.length, 1);
  assert.equal(rewards.length, 1);
  assert.equal(rewards[0].sourceId, settlements[0].id);
  assert.equal(predictions[0].status, "settled");
  summary.push(["duplicate settlement", "pass"]);
  return rewards[0];
}

async function assertRepeatedClaimIsIdempotent(reward) {
  const claimEvent = {
    ...eventBase,
    __mockNow: afterLock,
    action: "claim",
    rewardId: reward.id,
  };
  const responses = await Promise.all([
    settlementFunction.main(claimEvent, context),
    settlementFunction.main(claimEvent, context),
  ]);
  const { okResponse } = splitOneSuccessOneFailure(
    responses,
    "REWARD_ALREADY_CLAIMED",
    "duplicate reward claim",
  );
  const inventory = await store.findInventory(userId);
  const rewards = await store.listRewardsForUser(userId);
  const rewardAmount = reward.items.reduce(
    (total, item) =>
      item.resourceType === "training_point" ? total + item.amount : total,
    0,
  );

  assert.equal(okResponse.data.inventory.balances.training_point, rewardAmount);
  assert.equal(inventory.balances.training_point, rewardAmount);
  assert.equal(rewards[0].status, "claimed");

  const repeated = await settlementFunction.main(claimEvent, context);
  assert.equal(repeated.ok, false);
  assert.equal(repeated.errorCode, "REWARD_ALREADY_CLAIMED");
  summary.push(["duplicate claim", "pass"]);
}

async function assertConcurrentUpgradeIsAtomic() {
  await store.upsertInventory({
    id: `inventory_${userId}`,
    userId,
    balances: {
      training_point: 5,
      coin: 0,
      rank_score: 0,
      equipment_token: 0,
    },
    items: [],
    createdAt: afterLock,
    updatedAt: afterLock,
  });

  const upgradeEvent = {
    ...eventBase,
    __mockNow: afterLock,
    action: "upgrade",
    playerId,
    attribute: "attack",
  };
  const responses = await Promise.all([
    playerFunction.main(upgradeEvent, context),
    playerFunction.main(upgradeEvent, context),
  ]);
  const { okResponse } = splitOneSuccessOneFailure(
    responses,
    "INSUFFICIENT_RESOURCE",
    "concurrent player upgrade",
  );
  const inventory = await store.findInventory(userId);
  const player = await store.findPlayer(userId, playerId);

  assert.equal(okResponse.data.inventory.balances.training_point, 0);
  assert.equal(inventory.balances.training_point, 0);
  assert.equal(player.attributes.attack, 10);
  assert.equal(player.totalTrainingPointsSpent, 5);
  assert.equal(inventory.balances.training_point >= 0, true);
  summary.push(["concurrent upgrade", "pass"]);
}

async function cleanup() {
  await store.deleteSmokeData({
    matchId,
    userId,
    playerId,
  });
}

function splitOneSuccessOneFailure(responses, errorCode, label) {
  const successes = responses.filter((response) => response.ok);
  const failures = responses.filter((response) => !response.ok);

  assert.equal(
    successes.length,
    1,
    `${label} should have exactly one success`,
  );
  assert.equal(
    failures.length,
    1,
    `${label} should have exactly one failure`,
  );
  assert.equal(failures[0].errorCode, errorCode);

  return {
    okResponse: successes[0],
    failedResponse: failures[0],
  };
}

class FakeCloudBaseDb {
  constructor(collections = new Map(), sequence = { value: 0 }) {
    this.collections = collections;
    this.sequence = sequence;
  }

  collection(name) {
    if (!this.collections.has(name)) {
      this.collections.set(name, new Map());
    }

    return new FakeCollection(this, name);
  }

  async runTransaction(operation) {
    return operation(new FakeCloudBaseDb(this.collections, this.sequence));
  }
}

class FakeCollection {
  constructor(db, name, query = {}, limitValue = 100) {
    this.db = db;
    this.name = name;
    this.query = query;
    this.limitValue = limitValue;
  }

  where(query) {
    return new FakeCollection(this.db, this.name, query, this.limitValue);
  }

  limit(limitValue) {
    return new FakeCollection(this.db, this.name, this.query, limitValue);
  }

  async get() {
    await waitImmediate();
    return {
      data: this.#matchingDocs()
        .slice(0, this.limitValue)
        .map(([, doc]) => clone(doc)),
    };
  }

  async add({ data }) {
    await waitImmediate();
    const collection = this.#collection();
    const doc = clone(data);
    const id = doc._id || `fake_${this.name}_${this.db.sequence.value++}`;

    if (collection.has(id)) {
      const error = new Error(`duplicate key: ${id}`);
      error.code = "DUPLICATE_KEY";
      throw error;
    }

    collection.set(id, {
      ...doc,
      _id: id,
    });

    return {
      _id: id,
      id,
    };
  }

  async update({ data }) {
    await waitImmediate();
    const collection = this.#collection();
    let updated = 0;

    for (const [id, doc] of this.#matchingDocs()) {
      collection.set(id, {
        ...doc,
        ...clone(data),
        _id: doc._id,
      });
      updated += 1;
    }

    return {
      updated,
      stats: {
        updated,
        updatedCount: updated,
      },
    };
  }

  async remove() {
    await waitImmediate();
    const collection = this.#collection();
    let removed = 0;

    for (const [id] of this.#matchingDocs()) {
      collection.delete(id);
      removed += 1;
    }

    return {
      deleted: removed,
      stats: {
        removed,
      },
    };
  }

  #collection() {
    return this.db.collections.get(this.name);
  }

  #matchingDocs() {
    return [...this.#collection().entries()].filter(([, doc]) =>
      matchesQuery(doc, this.query),
    );
  }
}

function matchesQuery(doc, query) {
  return Object.entries(query || {}).every(
    ([key, expected]) => deepEqual(readPath(doc, key), expected),
  );
}

function readPath(value, path) {
  return path.split(".").reduce(
    (current, part) =>
      current && Object.prototype.hasOwnProperty.call(current, part)
        ? current[part]
        : undefined,
    value,
  );
}

function deepEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

await main();
