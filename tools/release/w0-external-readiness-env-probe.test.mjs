import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildW0ExternalReadinessSnapshot } from "./w0-external-readiness-snapshot.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");
const snapshotCliPath = path.join(
  repoRoot,
  "tools/release/w0-external-readiness-snapshot.mjs",
);

const allInputsReadyEnv = {
  TCB_ENV: "summer-cup-staging",
  API_FOOTBALL_KEY: "api-football-secret-value",
  FOOTBALL_DATA_TOKEN: "football-data-secret-value",
};

const readySnapshot = buildW0ExternalReadinessSnapshot({
  env: allInputsReadyEnv,
  generatedAt: "2026-05-19T12:30:00.000Z",
});

assert.equal(readySnapshot.status, "ready_for_external_runs");
assert.deepEqual(readySnapshot.blockedTasks, []);
assert.deepEqual(
  readySnapshot.readyTasks.map((task) => task.id),
  ["W0-01", "W0-02"],
);

const readyCloudBaseTask = readySnapshot.readyTasks.find(
  (task) => task.id === "W0-01",
);
assert.equal(readyCloudBaseTask.status, "ready");
assert.deepEqual(readyCloudBaseTask.missingEnv, []);
assert.equal(readyCloudBaseTask.redactedEnv.TCB_ENV, "summer-cup-staging");

const readyDataSourceTask = readySnapshot.readyTasks.find(
  (task) => task.id === "W0-02",
);
assert.equal(readyDataSourceTask.status, "ready_for_live_sample");
assert.deepEqual(readyDataSourceTask.missingEnv, []);
assert.deepEqual(readyDataSourceTask.availableProviders, [
  "api_football",
  "football_data_org",
]);
assert.deepEqual(readyDataSourceTask.missingProviders, []);

const serializedReadySnapshot = JSON.stringify(readySnapshot);
assert.doesNotMatch(serializedReadySnapshot, /api-football-secret-value/);
assert.doesNotMatch(serializedReadySnapshot, /football-data-secret-value/);
assert.doesNotMatch(serializedReadySnapshot, /Bearer\s+\S+/i);

const partialInputSnapshot = buildW0ExternalReadinessSnapshot({
  env: {
    TCB_ENV: "summer-cup-dev",
    API_FOOTBALL_KEY: "api-football-partial-secret",
  },
  generatedAt: "2026-05-19T12:45:00.000Z",
});

assert.equal(partialInputSnapshot.status, "blocked_missing_external_inputs");
assert.deepEqual(
  partialInputSnapshot.readyTasks.map((task) => task.id),
  ["W0-01"],
);

const partialDataSourceTask = partialInputSnapshot.blockedTasks.find(
  (task) => task.id === "W0-02",
);
assert.equal(partialDataSourceTask.status, "blocked_partial_credentials");
assert.deepEqual(partialDataSourceTask.availableProviders, ["api_football"]);
assert.deepEqual(partialDataSourceTask.missingProviders, [
  "football_data_org",
]);
assert.deepEqual(partialDataSourceTask.missingEnv, ["FOOTBALL_DATA_TOKEN"]);
assert.doesNotMatch(
  JSON.stringify(partialInputSnapshot),
  /api-football-partial-secret/,
);

const currentEnvironmentSnapshot = buildW0ExternalReadinessSnapshot({
  env: process.env,
  generatedAt: "2026-05-19T13:00:00.000Z",
});
const serializedCurrentSnapshot = JSON.stringify(currentEnvironmentSnapshot);

assert.equal(currentEnvironmentSnapshot.policy.redactedSnapshotOnly, true);
assert.equal(currentEnvironmentSnapshot.policy.rawCredentialCommitted, false);
assert.equal(currentEnvironmentSnapshot.policy.rawProviderPayloadCommitted, false);
assert.equal(currentEnvironmentSnapshot.policy.rawCloudBasePayloadCommitted, false);
assert.doesNotMatch(serializedCurrentSnapshot, /ops\/playtest\/.*\/evidence\//i);

if (process.env.API_FOOTBALL_KEY) {
  assert.equal(serializedCurrentSnapshot.includes(process.env.API_FOOTBALL_KEY), false);
}

if (process.env.FOOTBALL_DATA_TOKEN) {
  assert.equal(
    serializedCurrentSnapshot.includes(process.env.FOOTBALL_DATA_TOKEN),
    false,
  );
}

const printedSnapshot = JSON.parse(
  execFileSync(
    process.execPath,
    [
      snapshotCliPath,
      "--print",
      "--generated-at",
      "2026-05-19T14:00:00.000Z",
    ],
    {
      cwd: repoRoot,
      env: {
        ...process.env,
        ...allInputsReadyEnv,
      },
      encoding: "utf8",
    },
  ),
);

assert.equal(printedSnapshot.status, "ready_for_external_runs");
assert.equal(printedSnapshot.generatedAt, "2026-05-19T14:00:00.000Z");
assert.equal(printedSnapshot.readyTasks.length, 2);
assert.equal(
  JSON.stringify(printedSnapshot).includes("api-football-secret-value"),
  false,
);
assert.equal(
  JSON.stringify(printedSnapshot).includes("football-data-secret-value"),
  false,
);

console.log("W0 external readiness env probe passed");
