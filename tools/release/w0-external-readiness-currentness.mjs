#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/w0-external-readiness-currentness.json";
const W0_SNAPSHOT_PATH = "ops/release/w0-external-readiness-snapshot.json";
const COMPLETION_AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const DEFAULT_CHECKED_AT = "2026-05-24T12:00:00+08:00";
const DEFAULT_GENERATED_AT = "2026-05-24T12:00:00.000+08:00";
const W0_SNAPSHOT_CHECKED_AT = "2026-05-24T12:00:00+08:00";
const W0_BLOCKING_REQUIREMENT_IDS = [
  "cloudbase_live_smoke",
  "data_source_live_sample",
];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function datePart(value) {
  const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))].sort();
}

function getBlockingRequirementIds(completionAudit) {
  if (Array.isArray(completionAudit.blockingRequirementIds)) {
    return completionAudit.blockingRequirementIds;
  }

  return (completionAudit.requirements || [])
    .filter(
      (requirement) =>
        requirement.requiredForGoal === true && requirement.status !== "pass",
    )
    .map((requirement) => requirement.id);
}

function missingEnvFromTasks(tasks) {
  return uniqueSorted(
    tasks.flatMap((task) =>
      Array.isArray(task.missingEnv) ? task.missingEnv : [],
    ),
  );
}

function buildStatus({
  ownerProbeStaleForCurrentReviewDate,
  blockedTaskIds,
}) {
  if (ownerProbeStaleForCurrentReviewDate) {
    return "external_probe_recheck_required";
  }

  if (blockedTaskIds.length > 0) {
    return "external_probe_current_but_blocked";
  }

  return "external_probe_current_ready_for_live_commands";
}

export async function buildW0ExternalReadinessCurrentness({
  repoRoot = repoRootDefault,
  checkedAt = DEFAULT_CHECKED_AT,
} = {}) {
  const snapshot = await readJson(repoRoot, W0_SNAPSHOT_PATH);
  const completionAudit = await readJson(repoRoot, COMPLETION_AUDIT_PATH);
  const blockedTasks = Array.isArray(snapshot.blockedTasks)
    ? snapshot.blockedTasks
    : [];
  const readyTasks = Array.isArray(snapshot.readyTasks)
    ? snapshot.readyTasks
    : [];
  const blockedTaskIds = blockedTasks.map((task) => task.id).filter(Boolean);
  const persistedSnapshotCheckedAt =
    snapshot.freshness?.checkedAt || snapshot.generatedAt || "";
  const persistedSnapshotReviewDate =
    snapshot.freshness?.currentReviewDate ||
    datePart(persistedSnapshotCheckedAt);
  const currentReviewDate = datePart(checkedAt);
  const ownerProbeStaleForCurrentReviewDate =
    persistedSnapshotReviewDate !== currentReviewDate;
  const ownerProbeRequiredBeforeLiveCommands =
    snapshot.freshness?.ownerProbeRequiredBeforeLiveCommands !== false;
  const missingEnv = missingEnvFromTasks(blockedTasks);
  const canRunW0LiveCommands =
    !ownerProbeStaleForCurrentReviewDate && blockedTaskIds.length === 0;
  const auditBlockingRequirementIds = getBlockingRequirementIds(completionAudit);
  const blockedRequirementIds = W0_BLOCKING_REQUIREMENT_IDS.filter((id) =>
    auditBlockingRequirementIds.includes(id),
  );
  const stillNoGo =
    completionAudit.status !== "complete" ||
    completionAudit.canMarkGoalComplete !== true ||
    completionAudit.canEnterProductionRc !== true ||
    completionAudit.canExpandFullGray !== true;

  return {
    version: "w0-external-readiness-currentness-20260524",
    project: "夏日足球杯",
    releaseDate: "2026-06-11",
    generatedAt: DEFAULT_GENERATED_AT,
    checkedAt,
    owner: "C/D owners",
    status: buildStatus({
      ownerProbeStaleForCurrentReviewDate,
      blockedTaskIds,
    }),
    policy: {
      redactedProbeOnly: true,
      rawCredentialCommitted: false,
      rawProviderPayloadCommitted: false,
      rawCloudBasePayloadCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      sourceOfTruth: W0_SNAPSHOT_PATH,
    },
    generatedFrom: [W0_SNAPSHOT_PATH, COMPLETION_AUDIT_PATH],
    sourceW0ExternalReadinessSnapshot: {
      version: snapshot.version,
      status: snapshot.status,
      generatedAt: snapshot.generatedAt,
      freshness: snapshot.freshness,
      blockedTaskIds,
      readyTaskIds: readyTasks.map((task) => task.id).filter(Boolean),
    },
    sourceCompletionAudit: {
      version: completionAudit.version,
      status: completionAudit.status,
      canMarkGoalComplete: completionAudit.canMarkGoalComplete,
      canEnterProductionRc: completionAudit.canEnterProductionRc,
      canExpandFullGray: completionAudit.canExpandFullGray,
    },
    summary: {
      persistedSnapshotCheckedAt,
      persistedSnapshotReviewDate,
      currentReviewDate,
      ownerProbeStaleForCurrentReviewDate,
      ownerProbeRequiredBeforeLiveCommands,
      blockedTaskIds,
      missingEnv,
      canRunW0LiveCommands,
      canCloseW0External: false,
      stillNoGo,
    },
    blockedRequirementIds,
    nextCommands: [
      "node tools/release/w0-external-readiness-currentness.mjs --print",
      `node tools/release/w0-external-readiness-snapshot.mjs --checked-at ${W0_SNAPSHOT_CHECKED_AT} --print`,
      "TCB_ENV=<dev-or-staging-env> node tools/seed/w0-01-cloudbase-live-smoke-preflight.mjs",
      "TCB_ENV=<dev-or-staging-env> node tools/seed/w0-01-cloudbase-live-smoke-suite.mjs --output ops/release/w0-01-cloudbase-live-smoke-report.<env>.json",
      "node tools/seed/w0-02-live-sample.mjs --output ops/data-source/w0-02-live-sample-report.json",
      "node tools/release/w0-01-live-smoke-report-intake.mjs --validate ops/release/w0-01-cloudbase-live-smoke-report.<env>.json --output ops/release/w0-01-live-smoke-report-intake-result.<env>.json",
      "node tools/release/w0-02-live-sample-report-intake.mjs --validate ops/data-source/w0-02-live-sample-report.json --output ops/data-source/w0-02-live-sample-report-intake-result.json",
    ],
  };
}

export async function writeW0ExternalReadinessCurrentness({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
  checkedAt = DEFAULT_CHECKED_AT,
} = {}) {
  const currentness = await buildW0ExternalReadinessCurrentness({
    repoRoot,
    checkedAt,
  });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(currentness, null, 2)}\n`);

  return currentness;
}

async function main() {
  const args = process.argv.slice(2);
  let print = false;
  let outputPath = OUTPUT_PATH;
  let checkedAt = DEFAULT_CHECKED_AT;

  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];

    if (value === "--print") {
      print = true;
    } else if (value === "--output") {
      outputPath = args[index + 1];
      index += 1;
    } else if (value === "--checked-at") {
      checkedAt = args[index + 1];
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${value}`);
    }
  }

  const currentness = await writeW0ExternalReadinessCurrentness({
    outputPath,
    checkedAt,
  });

  if (print) {
    process.stdout.write(`${JSON.stringify(currentness, null, 2)}\n`);
  } else {
    process.stdout.write(`${currentness.status}\n`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
