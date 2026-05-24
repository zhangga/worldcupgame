#!/usr/bin/env node

import { pathToFileURL } from "node:url";
import indexManifest from "../../cloudbase/database/m05-indexes.json" with { type: "json" };

const REQUIRED_ENV = ["TCB_ENV"];

const LIVE_SMOKE_COMMANDS = [
  "node cloudbase/database/w0-01-index-manifest.test.mjs",
  "M05_STORE_MODE=cloudbase TCB_ENV={TCB_ENV} node cloudbase/functions/m05-cloudbase-smoke.test.mjs",
  "M06_LIVE_CLOUDBASE=1 TCB_ENV={TCB_ENV} node tools/seed/m06-cloudbase-idempotency.test.mjs",
];

const REQUIRED_LOCAL_GATES = [
  {
    id: "W0-03:config-freeze",
    command:
      "npm exec --yes --package=tsx -- tsx cloudbase/functions/config/w0-03-client-config-freeze.test.mjs",
    covers: ["remoteConfigs", "review/gray/production feature flags"],
  },
  {
    id: "W0-04:admin-settlement-ops",
    command:
      "npm exec --yes --package=tsx -- tsx cloudbase/functions/admin/w0-04-admin-settlement-ops.test.mjs",
    covers: ["adminAuditLogs", "adminCompensationRecords", "retrySettlement"],
  },
  {
    id: "W2-02:auth-session",
    command:
      "npm exec --yes --package=tsx -- tsx cloudbase/functions/auth/w2-02-auth-session.test.mjs",
    covers: ["users", "wechatSessions", "auth.login code2Session session storage"],
  },
  {
    id: "W2-04:leaderboard-cache",
    command:
      "npm exec --yes --package=tsx -- tsx cloudbase/functions/leaderboard/w2-04-cached-recalculation.test.mjs",
    covers: ["leaderboards", "rankScore cache", "predictionScore cache"],
  },
  {
    id: "W3-03:data-source-delay",
    command:
      "npm exec --yes --package=tsx -- tsx cloudbase/functions/settlement/w3-03-data-source-delay.test.mjs",
    covers: ["SETTLEMENT_NOT_READY", "no reward before final score"],
  },
  {
    id: "W3-03:ad-disaster",
    command:
      "npm exec --yes --package=tsx -- tsx cloudbase/functions/ad/w3-03-ad-disaster.test.mjs",
    covers: ["adRewardWatches", "adRewardGrants", "ad failure fallback"],
  },
  {
    id: "W3-03:poster-disaster",
    command:
      "npm exec --yes --package=tsx -- tsx cloudbase/functions/poster/w3-03-poster-disaster.test.mjs",
    covers: ["posterMetas", "poster save fallback"],
  },
  {
    id: "W3-03:leaderboard-disaster",
    command:
      "npm exec --yes --package=tsx -- tsx cloudbase/functions/leaderboard/w3-03-leaderboard-disaster.test.mjs",
    covers: ["leaderboards", "leaderboard unavailable fallback"],
  },
];

const LIVE_COVERAGE_REQUIREMENTS = [
  {
    id: "core-prediction-settlement-growth",
    functions: [
      "prediction.submit",
      "admin.setMatchResult",
      "settlement.settleMatch",
      "settlement.claim",
      "player.upgrade",
    ],
    collections: [
      "matches",
      "predictions",
      "settlements",
      "rewards",
      "inventories",
      "players",
    ],
    evidence: "M05 cloudbase smoke command exits 0 and cleans smoke data",
  },
  {
    id: "idempotency-and-transactions",
    functions: [
      "prediction.submit",
      "settlement.settleMatch",
      "settlement.claim",
      "player.upgrade",
    ],
    collections: ["predictions", "settlements", "rewards", "inventories"],
    evidence: "M06 live CloudBase idempotency command exits 0",
  },
  {
    id: "remote-configs",
    functions: ["config.getClientConfig"],
    collections: ["remoteConfigs"],
    evidence:
      "client:review/client:gray/client:production documents readable, payment/pass forced false",
  },
  {
    id: "auth-session-and-group-context",
    functions: ["auth.login", "social.resolveGroupContext"],
    collections: ["users", "wechatSessions"],
    evidence:
      "auth.login with a real wx.login code completes code2Session, refreshes wechatSessions, response hides session key, and group context decrypt uses encryptedData/iv",
  },
  {
    id: "admin-audit-and-compensation",
    functions: [
      "admin.setMatchResult",
      "admin.retrySettlement",
      "admin.recordCompensationAction",
    ],
    collections: ["adminAuditLogs", "adminCompensationRecords", "matches"],
    evidence:
      "admin audit rows include requestId/operator/reason and compensation records are audit-only",
  },
  {
    id: "ad-reward-grants",
    functions: ["ad.verifyReward", "ad.grantReward"],
    collections: ["adRewardWatches", "adRewardGrants", "inventories"],
    evidence:
      "complete watch grants once; duplicate grant returns already_granted; failure keeps retryable message",
  },
  {
    id: "poster-metas",
    functions: ["poster.renderConfig", "poster.savePosterMeta"],
    collections: ["posterMetas"],
    evidence:
      "render returns share payload; save is idempotent or returns retryable fallback with requestId",
  },
  {
    id: "leaderboard-cache",
    functions: ["leaderboard.recalculateDailyAll", "leaderboard.getDaily"],
    collections: ["leaderboards", "players", "predictions"],
    evidence:
      "system/admin can write rankScore and predictionScore daily cache; client reads cached result",
  },
  {
    id: "settlement-disaster-paths",
    functions: ["settlement.settleMatch", "admin.retrySettlement"],
    collections: ["matches", "predictions", "settlements", "rewards"],
    evidence:
      "data-source delay, needs_review, and partial failure paths have requestId and retry/degrade notes",
  },
];

export function buildCloudBaseLiveSmokePreflight({ env = process.env } = {}) {
  const missingEnv = REQUIRED_ENV.filter((name) => !env[name]);
  const redactedEnv = redactLiveSmokeEnv(env);
  const envValue = env.TCB_ENV || "<dev-or-staging-env>";

  return {
    ok: missingEnv.length === 0,
    status:
      missingEnv.length === 0 ? "ready" : "blocked_missing_environment",
    missingEnv,
    redactedEnv,
    indexManifest: {
      version: indexManifest.version,
      updatedAt: indexManifest.updatedAt,
      collectionCount: indexManifest.collections.length,
    },
    uniqueIndexChecks: getUniqueIndexChecks(),
    requiredLocalGates: REQUIRED_LOCAL_GATES,
    liveCoverageRequirements: LIVE_COVERAGE_REQUIREMENTS,
    commands: LIVE_SMOKE_COMMANDS.map((command) =>
      command.replaceAll("{TCB_ENV}", envValue),
    ),
    notes: [
      "Run these commands from the repository root after creating indexes from cloudbase/database/m05-indexes.json.",
      "Do not commit CloudBase credentials, raw request tokens, or live payload dumps.",
      "If a command fails, record collection/index/requestId/error and use review or gray feature flags to degrade risky entrypoints.",
    ],
  };
}

export function redactLiveSmokeEnv(env = process.env) {
  const output = {};

  for (const name of ["TCB_ENV", "CLOUDBASE_ENV"]) {
    if (env[name]) {
      output[name] = env[name];
    }
  }

  return output;
}

function getUniqueIndexChecks() {
  return indexManifest.collections.flatMap((collection) =>
    collection.indexes
      .filter((index) => index.unique === true)
      .map((index) => ({
        collection: collection.name,
        indexName: index.name,
        fields: index.fields,
        unique: true,
      })),
  );
}

async function main() {
  const result = buildCloudBaseLiveSmokePreflight();

  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.ok ? 0 : 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
