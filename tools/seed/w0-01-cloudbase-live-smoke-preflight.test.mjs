import assert from "node:assert/strict";

const {
  buildCloudBaseLiveSmokePreflight,
  redactLiveSmokeEnv,
} = await import("./w0-01-cloudbase-live-smoke-preflight.mjs");

const blocked = buildCloudBaseLiveSmokePreflight({
  env: {},
});

assert.equal(blocked.ok, false);
assert.equal(blocked.status, "blocked_missing_environment");
assert.deepEqual(blocked.missingEnv, ["TCB_ENV"]);
assert.equal(blocked.indexManifest.version, "w0-01-live-indexes-v1");
assert.equal(
  blocked.commands.some((command) =>
    command.includes("M05_STORE_MODE=cloudbase TCB_ENV=<dev-or-staging-env>"),
  ),
  true,
);
assert.equal(
  blocked.commands.some((command) =>
    command.includes("M06_LIVE_CLOUDBASE=1 TCB_ENV=<dev-or-staging-env>"),
  ),
  true,
);

const ready = buildCloudBaseLiveSmokePreflight({
  env: {
    TCB_ENV: "summer-cup-dev",
    API_SECRET: "should_not_leak",
    TCB_SECRET_KEY: "should_not_leak",
  },
});

assert.equal(ready.ok, true);
assert.equal(ready.status, "ready");
assert.deepEqual(ready.missingEnv, []);
assert.deepEqual(ready.redactedEnv, {
  TCB_ENV: "summer-cup-dev",
});
assert.equal(JSON.stringify(ready).includes("should_not_leak"), false);
assert.equal(
  ready.commands.includes(
    "M05_STORE_MODE=cloudbase TCB_ENV=summer-cup-dev node cloudbase/functions/m05-cloudbase-smoke.test.mjs",
  ),
  true,
);
assert.equal(
  ready.commands.includes(
    "M06_LIVE_CLOUDBASE=1 TCB_ENV=summer-cup-dev node tools/seed/m06-cloudbase-idempotency.test.mjs",
  ),
  true,
);

const localGateIds = ready.requiredLocalGates.map((item) => item.id);
assert.equal(localGateIds.includes("W0-03:config-freeze"), true);
assert.equal(localGateIds.includes("W0-04:admin-settlement-ops"), true);
assert.equal(localGateIds.includes("W2-02:auth-session"), true);
assert.equal(localGateIds.includes("W2-04:leaderboard-cache"), true);
assert.equal(localGateIds.includes("W3-03:ad-disaster"), true);
assert.equal(localGateIds.includes("W3-03:poster-disaster"), true);
assert.equal(localGateIds.includes("W3-03:data-source-delay"), true);

const liveCoverageIds = ready.liveCoverageRequirements.map((item) => item.id);
assert.equal(liveCoverageIds.includes("auth-session-and-group-context"), true);
assert.equal(liveCoverageIds.includes("remote-configs"), true);
assert.equal(liveCoverageIds.includes("admin-audit-and-compensation"), true);
assert.equal(liveCoverageIds.includes("ad-reward-grants"), true);
assert.equal(liveCoverageIds.includes("poster-metas"), true);
assert.equal(liveCoverageIds.includes("leaderboard-cache"), true);
assert.equal(liveCoverageIds.includes("settlement-disaster-paths"), true);
assert.equal(
  JSON.stringify(ready.liveCoverageRequirements).includes("TCB_SECRET_KEY"),
  false,
);
assert.equal(
  JSON.stringify(ready.liveCoverageRequirements).includes("WECHAT_APP_SECRET"),
  false,
);

const authGroupCoverage = ready.liveCoverageRequirements.find(
  (item) => item.id === "auth-session-and-group-context",
);
assert.deepEqual(authGroupCoverage.functions, [
  "auth.login",
  "social.resolveGroupContext",
]);
assert.deepEqual(authGroupCoverage.collections, ["users", "wechatSessions"]);
assert.equal(authGroupCoverage.evidence.includes("code2Session"), true);

assert.deepEqual(
  ready.uniqueIndexChecks.filter((item) =>
    [
      "remoteConfigs",
      "adRewardGrants",
      "predictions",
      "settlements",
      "rewards",
      "wechatSessions",
    ].includes(
      item.collection,
    ),
  ).map((item) => [item.collection, item.fields.join(","), item.unique]),
  [
    ["predictions", "userId,matchId,level", true],
    ["settlements", "idempotencyKey", true],
    ["settlements", "predictionId", true],
    ["rewards", "sourceType,sourceId,userId", true],
    ["remoteConfigs", "id", true],
    ["adRewardGrants", "idempotencyKey", true],
    ["wechatSessions", "openid", true],
  ],
);

assert.deepEqual(
  redactLiveSmokeEnv({
    TCB_ENV: "summer-cup-staging",
    CLOUDBASE_ENV: "fallback-env",
    SECRET_TOKEN: "private",
  }),
  {
    TCB_ENV: "summer-cup-staging",
    CLOUDBASE_ENV: "fallback-env",
  },
);

console.log("W0-01 CloudBase live smoke preflight passed");
