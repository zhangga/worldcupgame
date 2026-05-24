import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildW0ExternalReadinessSnapshot } from "./w0-external-readiness-snapshot.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const snapshotPath = path.join(
  repoRoot,
  "ops/release/w0-external-readiness-snapshot.json",
);

async function main() {
  const snapshot = buildW0ExternalReadinessSnapshot({
    env: {},
  });
  const persisted = JSON.parse(await readFile(snapshotPath, "utf8"));

  assert.deepEqual(persisted, snapshot);
  assert.equal(snapshot.version, "w0-external-readiness-snapshot-20260524");
  assert.equal(snapshot.project, "夏日足球杯");
  assert.equal(snapshot.generatedAt, "2026-05-24T12:00:00.000+08:00");
  assert.deepEqual(snapshot.freshness, {
    checkedAt: "2026-05-24T12:00:00+08:00",
    persistedGeneratedAt: "2026-05-24T12:00:00.000+08:00",
    persistedSnapshotDate: "2026-05-24",
    currentReviewDate: "2026-05-24",
    isPersistedSnapshotStale: false,
    ownerProbeRequiredBeforeLiveCommands: true,
    ownerProbeCommand:
      "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print",
    action: "rerun_owner_probe_if_env_changed_before_live_commands",
  });
  assert.equal(snapshot.status, "blocked_missing_external_inputs");
  assert.equal(snapshot.policy.redactedSnapshotOnly, true);
  assert.equal(snapshot.policy.rawCredentialCommitted, false);
  assert.equal(snapshot.policy.rawProviderPayloadCommitted, false);
  assert.equal(snapshot.policy.rawCloudBasePayloadCommitted, false);

  assert.deepEqual(
    snapshot.blockedTasks.map((task) => task.id),
    ["W0-01", "W0-02"],
  );

  const cloudbase = snapshot.blockedTasks.find((task) => task.id === "W0-01");
  assert.equal(cloudbase.status, "blocked_missing_environment");
  assert.deepEqual(cloudbase.missingEnv, ["TCB_ENV"]);
  assert.equal(cloudbase.owner, "C");
  assert.equal(
    cloudbase.commands.some((command) =>
      command.includes("w0-01-cloudbase-live-smoke-suite.mjs"),
    ),
    true,
  );
  assert.equal(
    cloudbase.commands.some((command) =>
      command.includes("tools/release/w0-01-live-smoke-report-intake.mjs --validate") &&
      command.includes("--output ops/release/w0-01-live-smoke-report-intake-result.<env>.json"),
    ),
    true,
  );
  assert.equal(
    cloudbase.commands.some((command) =>
      command.includes("tools/release/w0-01-cloudbase-live-review-intake.mjs --validate") &&
      command.includes("--output ops/release/w0-01-cloudbase-live-review-intake-result.json"),
    ),
    true,
  );
  assert.equal(
    cloudbase.outputRefs.includes(
      "ops/release/w0-01-cloudbase-live-evidence-index.json",
    ),
    true,
  );
  assert.equal(
    cloudbase.outputRefs.includes(
      "ops/release/w0-01-live-smoke-report-intake-result.<env>.json",
    ),
    true,
  );
  assert.equal(
    cloudbase.outputRefs.includes(
      "ops/release/w0-01-cloudbase-live-review-intake-result.json",
    ),
    true,
  );

  const dataSource = snapshot.blockedTasks.find((task) => task.id === "W0-02");
  assert.equal(dataSource.status, "blocked_missing_credentials");
  assert.deepEqual(dataSource.missingEnv, [
    "API_FOOTBALL_KEY",
    "FOOTBALL_DATA_TOKEN",
  ]);
  assert.deepEqual(dataSource.missingProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.equal(dataSource.owner, "D");
  assert.equal(
    dataSource.commands.some((command) =>
      command.includes("w0-02-live-sample.mjs"),
    ),
    true,
  );
  assert.equal(
    dataSource.commands.some((command) =>
      command.includes("tools/release/w0-02-live-sample-report-intake.mjs --validate") &&
      command.includes("--output ops/data-source/w0-02-live-sample-report-intake-result.json"),
    ),
    true,
  );
  assert.equal(
    dataSource.commands.some((command) =>
      command.includes("tools/release/w0-02-data-source-live-review-intake.mjs --validate") &&
      command.includes("--output ops/release/w0-02-data-source-live-review-intake-result.json"),
    ),
    true,
  );
  assert.equal(
    dataSource.outputRefs.includes(
      "ops/data-source/w0-02-live-sample-report-intake-result.json",
    ),
    true,
  );
  assert.equal(
    dataSource.outputRefs.includes(
      "ops/release/w0-02-data-source-live-review-intake-result.json",
    ),
    true,
  );

  assert.deepEqual(
    snapshot.unblockedLocalFallbacks.map((item) => item.id),
    ["UX-GUI", "W1-GUI", "OPS-01"],
  );
  const opsReview = snapshot.unblockedLocalFallbacks.find(
    (item) => item.id === "OPS-01",
  );
  assert.equal(
    opsReview.command.includes("tools/release/m17-mapping-review-intake.mjs --validate") &&
      opsReview.command.includes(
        "--output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
      ),
    true,
  );
  assert.deepEqual(opsReview.outputRefs, [
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    "ops/playtest/m17-gray-rollout/m17-dryrun-report.md",
  ]);
  const uxReview = snapshot.unblockedLocalFallbacks.find(
    (item) => item.id === "UX-GUI",
  );
  assert.deepEqual(uxReview.commands, [
    "node tools/release/v1-launch-gui-evidence-preflight.mjs --print",
    uxReview.command,
  ]);
  assert.equal(
    uxReview.command.includes("tools/release/ux-game-feel-review-intake.mjs --validate") &&
      uxReview.command.includes(
        "--output ops/release/ux-game-feel-review-intake-result.json",
      ),
    true,
  );
  assert.deepEqual(uxReview.outputRefs, [
    "ops/release/v1-launch-gui-evidence-preflight.json",
    "ops/release/ux-game-feel-evidence-index.json",
    "ops/release/ux-game-feel-review-intake-contract.json",
    "ops/release/ux-game-feel-review-intake-result.json",
  ]);
  const w1Review = snapshot.unblockedLocalFallbacks.find(
    (item) => item.id === "W1-GUI",
  );
  assert.deepEqual(w1Review.commands, [
    "node tools/release/v1-launch-gui-evidence-preflight.mjs --print",
    w1Review.command,
  ]);
  assert.equal(
    w1Review.command.includes("tools/release/w1-core-flow-review-intake.mjs --validate") &&
      w1Review.command.includes(
        "--output ops/release/w1-core-flow-review-intake-result.json",
      ),
    true,
    "W1-GUI local fallback should run the real core-flow review intake CLI",
  );
  assert.deepEqual(w1Review.outputRefs, [
    "ops/release/v1-launch-gui-evidence-preflight.json",
    "ops/release/w1-core-flow-gui-evidence-index.json",
    "ops/release/w1-core-flow-review-intake-contract.json",
    "ops/release/w1-core-flow-review-intake-result.json",
  ]);
  assert.equal(
    snapshot.nextActions[0],
    "Provide TCB_ENV for a dev or staging CloudBase environment, then run the W0-01 live smoke suite with a redacted output report.",
  );
  assert.equal(
    snapshot.nextActions.some((action) =>
      action.includes("API_FOOTBALL_KEY") &&
      action.includes("FOOTBALL_DATA_TOKEN"),
    ),
    true,
  );

  const serialized = JSON.stringify(snapshot);
  assert.doesNotMatch(serialized, /AKIA|SECRET|TOKEN_VALUE|Bearer\s+\S+/i);
  assert.doesNotMatch(serialized, /API_FOOTBALL_KEY=/);
  assert.doesNotMatch(serialized, /FOOTBALL_DATA_TOKEN=/);
  assert.doesNotMatch(serialized, /ops\/playtest\/.*\/evidence\//i);

  const staleSnapshot = buildW0ExternalReadinessSnapshot({
    env: {},
    generatedAt: "2026-05-19T10:00:00.000Z",
    checkedAt: "2026-05-20T22:00:00+08:00",
  });
  assert.equal(staleSnapshot.version, "w0-external-readiness-snapshot-20260519");
  assert.equal(staleSnapshot.freshness.isPersistedSnapshotStale, true);
  assert.equal(
    staleSnapshot.freshness.ownerProbeCommand,
    "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-20T22:00:00+08:00 --print",
  );
}

await main();
