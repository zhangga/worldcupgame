import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildW0ExternalReadinessCurrentness,
  writeW0ExternalReadinessCurrentness,
} from "./w0-external-readiness-currentness.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/w0-external-readiness-currentness.json",
);
const scriptPath = path.join(__dirname, "w0-external-readiness-currentness.mjs");
const execFileAsync = promisify(execFile);

async function writeJson(root, relativePath, value) {
  const absolutePath = path.join(root, relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(value, null, 2)}\n`);
}

async function writeFixtureRepo({
  snapshotCheckedAt,
  snapshotReviewDate,
  blockedTasks,
  completionAuditStatus = "not_complete",
}) {
  const root = await mkdtemp(path.join(os.tmpdir(), "w0-currentness-"));

  await writeJson(root, "ops/release/w0-external-readiness-snapshot.json", {
    version: "w0-external-readiness-snapshot-test",
    status:
      blockedTasks.length > 0
        ? "blocked_missing_external_inputs"
        : "ready_for_external_runs",
    freshness: {
      checkedAt: snapshotCheckedAt,
      currentReviewDate: snapshotReviewDate,
      ownerProbeRequiredBeforeLiveCommands: true,
      ownerProbeCommand:
        "node tools/release/w0-external-readiness-snapshot.mjs --print",
    },
    blockedTasks,
    readyTasks: blockedTasks.length > 0 ? [] : [
      {
        id: "W0-01",
        status: "ready_for_live_smoke",
        missingEnv: [],
      },
      {
        id: "W0-02",
        status: "ready_for_live_sample",
        missingEnv: [],
      },
    ],
  });
  await writeJson(root, "ops/release/v1-launch-completion-audit.json", {
    version: "v1-launch-completion-audit-test",
    status: completionAuditStatus,
    canMarkGoalComplete: false,
    canEnterProductionRc: false,
    canExpandFullGray: false,
    blockingRequirementIds:
      blockedTasks.length > 0
        ? ["cloudbase_live_smoke", "data_source_live_sample"]
        : [],
  });

  return root;
}

async function main() {
  const currentness = await writeW0ExternalReadinessCurrentness({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, currentness);
  assert.equal(currentness.version, "w0-external-readiness-currentness-20260524");
  assert.equal(currentness.project, "夏日足球杯");
  assert.equal(currentness.releaseDate, "2026-06-11");
  assert.equal(currentness.generatedAt, "2026-05-24T12:00:00.000+08:00");
  assert.equal(currentness.checkedAt, "2026-05-24T12:00:00+08:00");
  assert.equal(currentness.owner, "C/D owners");
  assert.equal(currentness.status, "external_probe_current_but_blocked");
  assert.equal(currentness.policy.redactedProbeOnly, true);
  assert.equal(currentness.policy.rawCredentialCommitted, false);
  assert.equal(currentness.policy.rawProviderPayloadCommitted, false);
  assert.equal(currentness.policy.generatedReportsAreNotEvidence, true);
  assert.equal(currentness.policy.doesNotCloseRequirements, true);
  assert.equal(
    currentness.policy.sourceOfTruth,
    "ops/release/w0-external-readiness-snapshot.json",
  );
  assert.equal(currentness.summary.persistedSnapshotCheckedAt, "2026-05-24T12:00:00+08:00");
  assert.equal(currentness.summary.persistedSnapshotReviewDate, "2026-05-24");
  assert.equal(currentness.summary.currentReviewDate, "2026-05-24");
  assert.equal(currentness.summary.ownerProbeStaleForCurrentReviewDate, false);
  assert.equal(currentness.summary.ownerProbeRequiredBeforeLiveCommands, true);
  assert.deepEqual(currentness.summary.blockedTaskIds, ["W0-01", "W0-02"]);
  assert.deepEqual(currentness.summary.missingEnv, [
    "API_FOOTBALL_KEY",
    "FOOTBALL_DATA_TOKEN",
    "TCB_ENV",
  ]);
  assert.equal(currentness.summary.canRunW0LiveCommands, false);
  assert.equal(currentness.summary.canCloseW0External, false);
  assert.equal(currentness.summary.stillNoGo, true);
  assert.deepEqual(currentness.blockedRequirementIds, [
    "cloudbase_live_smoke",
    "data_source_live_sample",
  ]);
  assert.equal(
    currentness.nextCommands.includes(
      "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print",
    ),
    true,
  );
  assert.equal(
    currentness.nextCommands.includes(
      "TCB_ENV=<dev-or-staging-env> node tools/seed/w0-01-cloudbase-live-smoke-preflight.mjs",
    ),
    true,
  );
  assert.equal(
    JSON.stringify(currentness).includes("API_FOOTBALL_KEY="),
    false,
    "currentness report should never include credential assignments",
  );

  const currentProbeRoot = await writeFixtureRepo({
    snapshotCheckedAt: "2026-05-22T09:00:00+08:00",
    snapshotReviewDate: "2026-05-22",
    blockedTasks: [],
  });
  try {
    const currentProbe = await buildW0ExternalReadinessCurrentness({
      repoRoot: currentProbeRoot,
      checkedAt: "2026-05-22T12:00:00+08:00",
    });
    assert.equal(currentProbe.status, "external_probe_current_ready_for_live_commands");
    assert.equal(currentProbe.summary.ownerProbeStaleForCurrentReviewDate, false);
    assert.equal(currentProbe.summary.canRunW0LiveCommands, true);
    assert.equal(currentProbe.summary.canCloseW0External, false);
  } finally {
    await rm(currentProbeRoot, { recursive: true, force: true });
  }

  const staleProbeRoot = await writeFixtureRepo({
    snapshotCheckedAt: "2026-05-21T23:00:00+08:00",
    snapshotReviewDate: "2026-05-21",
    blockedTasks: [
      {
        id: "W0-01",
        status: "blocked_missing_environment",
        missingEnv: ["TCB_ENV"],
      },
    ],
  });
  try {
    const staleProbe = await buildW0ExternalReadinessCurrentness({
      repoRoot: staleProbeRoot,
      checkedAt: "2026-05-22T12:00:00+08:00",
    });
    assert.equal(staleProbe.status, "external_probe_recheck_required");
    assert.equal(staleProbe.summary.ownerProbeStaleForCurrentReviewDate, true);
    assert.deepEqual(staleProbe.summary.blockedTaskIds, ["W0-01"]);
  } finally {
    await rm(staleProbeRoot, { recursive: true, force: true });
  }

  const { stdout } = await execFileAsync(process.execPath, [
    scriptPath,
    "--print",
  ]);
  const printed = JSON.parse(stdout);
  assert.equal(printed.status, currentness.status);
  assert.equal(
    printed.summary.ownerProbeStaleForCurrentReviewDate,
    currentness.summary.ownerProbeStaleForCurrentReviewDate,
  );

  console.log("W0 external readiness currentness passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
