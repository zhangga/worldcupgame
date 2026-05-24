#!/usr/bin/env node

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";

const require = createRequire(import.meta.url);
const adminFunction = require("../../cloudbase/functions/admin/index.js");
const settlementFunction = require("../../cloudbase/functions/settlement/index.js");
const {
  memoryState,
  resetMemoryStore,
} = require("../../cloudbase/functions/_shared/store.js");

const DEFAULT_PREDICTION_COUNT = 10_000;
const DEFAULT_RECOVERABLE_FAILURE_COUNT = 37;
const DEFAULT_CLAIM_SAMPLE_COUNT = 64;
const LOADTEST_PROFILES = {
  default: {
    predictions: DEFAULT_PREDICTION_COUNT,
    failures: DEFAULT_RECOVERABLE_FAILURE_COUNT,
    claimSample: DEFAULT_CLAIM_SAMPLE_COUNT,
    acceptanceTarget: "m16_10k_predictions",
    liveRequired: false,
  },
  "hot-match-100k": {
    predictions: 100_000,
    failures: 370,
    claimSample: 256,
    acceptanceTarget: "hot_match_100k_predictions",
    liveRequired: true,
  },
};
const LIVE_STAGING_MUST_VERIFY = [
  "settlements.idempotencyKey unique index",
  "settlements.predictionId unique index",
  "rewards.sourceType/sourceId/userId unique index",
  "CloudBase transaction and retry behavior",
  "duplicate settlement trigger creates 0 extra rewards",
];
const beforeLock = "2026-05-29T00:30:00.000Z";
const afterLock = "2026-05-29T04:30:00.000Z";
const finalResult = {
  finalScore: {
    home: 2,
    away: 1,
  },
  outcome: "home_win",
  firstGoalSide: "home",
  specialEvents: [
    {
      type: "red_card",
      side: "away",
      minute: 67,
    },
    {
      type: "late_goal",
      side: "home",
      minute: 86,
    },
  ],
};

const profile = readStringOption("profile", "default");
const profileDefaults = resolveLoadtestProfile(profile);
const options = {
  profile,
  dryRun: hasFlag("dry-run"),
  predictions: readNumberOption("predictions", profileDefaults.predictions),
  failures: readNumberOption("failures", profileDefaults.failures),
  claimSample: readNumberOption("claim-sample", profileDefaults.claimSample),
  acceptanceTarget: profileDefaults.acceptanceTarget,
  liveRequired: profileDefaults.liveRequired,
};

assert.ok(
  options.predictions >= 10_000,
  "M16 acceptance requires at least 10k generated predictions",
);
assert.ok(
  options.failures >= 0 && options.failures < options.predictions,
  "--failures must be >= 0 and lower than --predictions",
);
assert.ok(options.claimSample >= 0, "--claim-sample must be >= 0");

if (options.dryRun) {
  console.log(JSON.stringify(buildDryRunSummary(options), null, 2));
  process.exit(0);
}

const rows = [];

await runDataSourceDelayScenario();
await runResultConflictScenario();
const bulkSummary = await runBulkSettlementScenario();

console.log("\nM16 Settlement Load Test Summary");
console.table(rows);
console.log(
  JSON.stringify(
    {
      generatedPredictions: options.predictions,
      recoverableFailures: options.failures,
      claimSample: Math.min(options.claimSample, options.predictions),
      ...bulkSummary,
    },
    null,
    2,
  ),
);
console.log("M16 settlement load test passed");

async function runDataSourceDelayScenario() {
  const matchId = "match_m16_delay";

  resetMemoryStore();
  seedMatch({ matchId });
  seedPredictions({
    matchId,
    count: 128,
    recoverableFailures: 0,
  });

  const delayed = await timeOperation(() => settleMatch(matchId));

  assert.equal(delayed.response.ok, false);
  assert.equal(delayed.response.errorCode, "SETTLEMENT_NOT_READY");
  assert.equal(memoryState.settlements.length, 0);
  assert.equal(memoryState.rewards.length, 0);

  await markMatchFinished(matchId, "M16 data source delay resolved");
  const resolved = await timeOperation(() => settleMatch(matchId));

  assert.equal(resolved.response.ok, true);
  assert.equal(resolved.response.data.settledCount, 128);
  assert.equal(resolved.response.data.failedCount, 0);
  assert.equal(countDuplicateRewards().duplicateRewardCount, 0);

  rows.push({
    scenario: "data_source_delay",
    predictions: 128,
    durationMs: delayed.durationMs + resolved.durationMs,
    failedCount: 0,
    retrySettled: 128,
    duplicateRewardCount: 0,
    result: "settlement gated until final score",
  });
}

async function runResultConflictScenario() {
  const matchId = "match_m16_conflict";

  resetMemoryStore();
  seedMatch({ matchId });
  seedPredictions({
    matchId,
    count: 128,
    recoverableFailures: 0,
  });

  const primary = await adminFunction.main(
    makeSetResultEvent({
      matchId,
      result: finalResult,
      evidence: "M16 primary source",
    }),
    makeContext("req_m16_conflict_primary"),
  );
  const backupConflict = await adminFunction.main(
    makeSetResultEvent({
      matchId,
      result: {
        ...finalResult,
        finalScore: {
          home: 1,
          away: 1,
        },
        outcome: "draw",
        firstGoalSide: "none",
        specialEvents: [],
      },
      evidence: "M16 backup source conflict",
    }),
    makeContext("req_m16_conflict_backup"),
  );

  assert.equal(primary.ok, true);
  assert.equal(backupConflict.ok, false);
  assert.equal(backupConflict.errorCode, "MATCH_RESULT_CONFLICT");
  assert.equal(memoryState.settlements.length, 0);
  assert.equal(memoryState.rewards.length, 0);

  rows.push({
    scenario: "result_conflict",
    predictions: 128,
    durationMs: 0,
    failedCount: 0,
    retrySettled: 0,
    duplicateRewardCount: 0,
    result: "needs_review before settlement",
  });
}

async function runBulkSettlementScenario() {
  const matchId = "match_m16_bulk";

  resetMemoryStore();
  seedMatch({ matchId });
  seedPredictions({
    matchId,
    count: options.predictions,
    recoverableFailures: options.failures,
  });
  await markMatchFinished(matchId, "M16 10k bulk settlement");

  const first = await timeOperation(() => settleMatch(matchId));

  assert.equal(first.response.ok, true);
  assert.equal(first.response.data.settledCount, options.predictions - options.failures);
  assert.equal(first.response.data.failedCount, options.failures);
  assert.equal(first.response.data.rewardCount, options.predictions - options.failures);
  assert.equal(first.response.data.pendingCount, options.failures);

  repairRecoverablePredictions(matchId);

  const retry = await timeOperation(() => settleMatch(matchId));

  assert.equal(retry.response.ok, true);
  assert.equal(retry.response.data.settledCount, options.failures);
  assert.equal(retry.response.data.failedCount, 0);
  assert.equal(retry.response.data.rewardCount, options.failures);
  assert.equal(retry.response.data.pendingCount, 0);

  const repeated = await timeOperation(() => settleMatch(matchId));

  assert.equal(repeated.response.ok, true);
  assert.equal(repeated.response.data.settledCount, 0);
  assert.equal(repeated.response.data.skippedCount, options.predictions);
  assert.equal(repeated.response.data.rewardCount, 0);
  assert.equal(repeated.response.data.failedCount, 0);

  const duplicateRewardCount = countDuplicateRewards().duplicateRewardCount;
  const duplicateSettlementCount = countDuplicateSettlements().duplicateSettlementCount;
  const claimSummary = await claimRewardSample({
    sampleCount: Math.min(options.claimSample, memoryState.rewards.length),
  });

  assert.equal(memoryState.settlements.length, options.predictions);
  assert.equal(memoryState.rewards.length, options.predictions);
  assert.equal(duplicateRewardCount, 0);
  assert.equal(duplicateSettlementCount, 0);
  assert.equal(claimSummary.duplicateClaimGrantCount, 0);

  rows.push({
    scenario: "bulk_partial_failure_retry",
    predictions: options.predictions,
    durationMs: first.durationMs,
    failedCount: first.response.data.failedCount,
    retrySettled: retry.response.data.settledCount,
    duplicateRewardCount,
    result: `${first.response.data.settledCount} settled, ${options.failures} retried`,
  });
  rows.push({
    scenario: "duplicate_trigger",
    predictions: options.predictions,
    durationMs: repeated.durationMs,
    failedCount: repeated.response.data.failedCount,
    retrySettled: repeated.response.data.settledCount,
    duplicateRewardCount,
    result: `${repeated.response.data.skippedCount} skipped`,
  });
  rows.push({
    scenario: "claim_idempotency_sample",
    predictions: claimSummary.sampledRewards,
    durationMs: claimSummary.durationMs,
    failedCount: claimSummary.repeatedClaimFailures,
    retrySettled: 0,
    duplicateRewardCount: claimSummary.duplicateClaimGrantCount,
    result: "repeat claim rejected without extra inventory grant",
  });

  return {
    firstSettlementMs: first.durationMs,
    retryMs: retry.durationMs,
    duplicateTriggerMs: repeated.durationMs,
    totalSettlementDocs: memoryState.settlements.length,
    totalRewardDocs: memoryState.rewards.length,
    duplicateSettlementCount,
    duplicateRewardCount,
    claimSample: claimSummary,
  };
}

function seedMatch({ matchId }) {
  memoryState.matches.push({
    id: matchId,
    stage: "group",
    roundName: "M16 load test",
    homeTeam: {
      id: "m16_home",
      name: "Summer Red",
      shortName: "RED",
    },
    awayTeam: {
      id: "m16_away",
      name: "Harbor Blue",
      shortName: "BLU",
    },
    kickoffAt: "2026-05-29T02:30:00.000Z",
    lockAt: "2026-05-29T02:15:00.000Z",
    status: "scheduled",
    source: {
      provider: "m16-loadtest",
      sourceMatchId: matchId,
    },
    createdAt: beforeLock,
    updatedAt: beforeLock,
  });
}

function seedPredictions({ matchId, count, recoverableFailures }) {
  const startedAt = performance.now();
  const failureStart = Math.max(0, count - recoverableFailures);

  for (let index = 0; index < count; index += 1) {
    const level = levelForIndex(index);
    const userId = `user_openid_m16_${String(index).padStart(5, "0")}`;

    memoryState.predictions.push({
      id: `prediction_${matchId}_${String(index).padStart(5, "0")}_${level}`,
      userId,
      playerId: `player_m16_${String(index).padStart(5, "0")}`,
      matchId,
      level,
      pick: index >= failureStart ? null : makePick(index, level),
      status: "submitted",
      submittedAt: beforeLock,
      createdAt: beforeLock,
      updatedAt: beforeLock,
    });
  }

  return Math.round(performance.now() - startedAt);
}

async function markMatchFinished(matchId, evidence) {
  const response = await adminFunction.main(
    makeSetResultEvent({
      matchId,
      result: finalResult,
      evidence,
    }),
    makeContext(`req_m16_set_result_${matchId}`),
  );

  assert.equal(response.ok, true);
  assert.equal(response.data.match.status, "finished");
  return response.data.match;
}

function makeSetResultEvent({ matchId, result, evidence }) {
  return {
    __store: "memory",
    __mockAdmin: true,
    __mockOpenid: "openid_m16_admin",
    __mockNow: afterLock,
    action: "setMatchResult",
    matchId,
    finalScore: result.finalScore,
    outcome: result.outcome,
    firstGoalSide: result.firstGoalSide,
    specialEvents: result.specialEvents,
    reviewEvidence: [evidence],
    resultSource: "m16_loadtest",
  };
}

async function settleMatch(matchId) {
  return settlementFunction.main(
    {
      __store: "memory",
      __mockSystem: true,
      __mockOpenid: "openid_m16_system",
      __mockNow: afterLock,
      action: "settleMatch",
      matchId,
    },
    makeContext(`req_m16_settle_${matchId}`),
  );
}

function repairRecoverablePredictions(matchId) {
  let repaired = 0;

  for (const prediction of memoryState.predictions) {
    if (prediction.matchId !== matchId || prediction.status !== "submitted") {
      continue;
    }

    prediction.pick = makePick(repaired, prediction.level);
    prediction.updatedAt = afterLock;
    repaired += 1;
  }

  assert.equal(repaired, options.failures);
}

async function claimRewardSample({ sampleCount }) {
  const rewards = memoryState.rewards.slice(0, sampleCount);
  const startedAt = performance.now();
  let repeatedClaimFailures = 0;
  let duplicateClaimGrantCount = 0;

  for (const reward of rewards) {
    const openid = reward.userId.replace(/^user_/, "");
    const firstClaim = await claimReward(openid, reward.id);

    assert.equal(firstClaim.ok, true);

    const inventoryAfterFirstClaim = clone(
      memoryState.inventories.find((inventory) => inventory.userId === reward.userId),
    );
    const repeatedClaim = await claimReward(openid, reward.id);

    assert.equal(repeatedClaim.ok, false);
    assert.equal(repeatedClaim.errorCode, "REWARD_ALREADY_CLAIMED");
    repeatedClaimFailures += 1;

    const inventoryAfterRepeatedClaim = memoryState.inventories.find(
      (inventory) => inventory.userId === reward.userId,
    );

    if (
      JSON.stringify(inventoryAfterRepeatedClaim?.balances) !==
      JSON.stringify(inventoryAfterFirstClaim?.balances)
    ) {
      duplicateClaimGrantCount += 1;
    }
  }

  return {
    sampledRewards: rewards.length,
    repeatedClaimFailures,
    duplicateClaimGrantCount,
    durationMs: Math.round(performance.now() - startedAt),
  };
}

async function claimReward(openid, rewardId) {
  return settlementFunction.main(
    {
      __store: "memory",
      __mockOpenid: openid,
      __mockNow: afterLock,
      action: "claim",
      rewardId,
    },
    makeContext(`req_m16_claim_${rewardId}`),
  );
}

function countDuplicateRewards() {
  return countDuplicates(
    memoryState.rewards,
    (reward) => `${reward.sourceType}:${reward.sourceId}:${reward.userId}`,
    "duplicateRewardCount",
  );
}

function countDuplicateSettlements() {
  return countDuplicates(
    memoryState.settlements,
    (settlement) => settlement.idempotencyKey,
    "duplicateSettlementCount",
  );
}

function countDuplicates(items, toKey, fieldName) {
  const seen = new Set();
  let count = 0;

  for (const item of items) {
    const key = toKey(item);

    if (seen.has(key)) {
      count += 1;
      continue;
    }

    seen.add(key);
  }

  return {
    [fieldName]: count,
  };
}

function levelForIndex(index) {
  const levels = ["L1", "L2", "L3", "SUPER"];
  return levels[index % levels.length];
}

function makePick(index, level) {
  if (level === "L1") {
    return {
      level,
      outcome: index % 3 === 0 ? "away_win" : "home_win",
    };
  }

  if (level === "L2") {
    return index % 4 === 0
      ? {
          level,
          outcome: "home_win",
          homeScore: 2,
          awayScore: 1,
        }
      : {
          level,
          outcome: "draw",
          homeScore: 1,
          awayScore: 1,
        };
  }

  if (level === "L3") {
    return index % 5 === 0
      ? {
          level,
          outcome: "home_win",
          homeScore: 2,
          awayScore: 1,
          specialEvent: "red_card",
        }
      : {
          level,
          outcome: "home_win",
          homeScore: 2,
          awayScore: 1,
          specialEvent: "clean_sheet",
        };
  }

  return index % 7 === 0
    ? {
        level,
        outcome: "home_win",
        homeScore: 2,
        awayScore: 1,
        specialEvent: "late_goal",
        confidenceTag: "last_10_minutes",
      }
    : {
        level,
        outcome: "away_win",
        homeScore: 1,
        awayScore: 2,
        specialEvent: "red_card",
        confidenceTag: "away_momentum",
      };
}

async function timeOperation(operation) {
  const startedAt = performance.now();
  const response = await operation();

  return {
    response,
    durationMs: Math.round(performance.now() - startedAt),
  };
}

function readNumberOption(name, fallback) {
  const arg = process.argv.find((item) => item.startsWith(`--${name}=`));
  const envName = `M16_${name.toUpperCase().replaceAll("-", "_")}`;
  const rawValue = arg ? arg.split("=").slice(1).join("=") : process.env[envName];

  if (!rawValue) {
    return fallback;
  }

  const parsed = Number.parseInt(rawValue, 10);

  if (!Number.isFinite(parsed)) {
    throw new Error(`--${name} must be an integer`);
  }

  return parsed;
}

function readStringOption(name, fallback) {
  const arg = process.argv.find((item) => item.startsWith(`--${name}=`));
  const envName = `M16_${name.toUpperCase().replaceAll("-", "_")}`;
  const rawValue = arg ? arg.split("=").slice(1).join("=") : process.env[envName];

  return rawValue ? String(rawValue).trim() : fallback;
}

function hasFlag(name) {
  const envName = `M16_${name.toUpperCase().replaceAll("-", "_")}`;
  return process.argv.includes(`--${name}`) || process.env[envName] === "1";
}

function resolveLoadtestProfile(profileName) {
  const profileConfig = LOADTEST_PROFILES[profileName];

  if (!profileConfig) {
    throw new Error(
      `Unsupported loadtest profile: ${profileName}. Supported profiles: ${Object.keys(
        LOADTEST_PROFILES,
      ).join(", ")}`,
    );
  }

  return profileConfig;
}

function buildDryRunSummary(input) {
  return {
    ok: true,
    mode: "dry_run",
    profile: input.profile,
    predictions: input.predictions,
    failures: input.failures,
    claimSample: input.claimSample,
    acceptanceTarget: input.acceptanceTarget,
    liveRequired: input.liveRequired,
    mustVerify: LIVE_STAGING_MUST_VERIFY,
    command: [
      "npm exec --yes --package=tsx -- tsx tools/loadtest/m16-settlement-loadtest.mjs",
      `--profile=${input.profile}`,
      `--predictions=${input.predictions}`,
      `--failures=${input.failures}`,
      `--claim-sample=${input.claimSample}`,
    ].join(" "),
  };
}

function makeContext(requestId) {
  return {
    requestId,
  };
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}
