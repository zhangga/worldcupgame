#!/usr/bin/env node

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildCloudBaseLiveSmokePreflight } from "../seed/w0-01-cloudbase-live-smoke-preflight.mjs";
import { resolveCredentialStatus } from "../seed/w0-02-live-sample.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const SNAPSHOT_PATH = "ops/release/w0-external-readiness-snapshot.json";
const DEFAULT_CHECKED_AT = "2026-05-24T12:00:00+08:00";
const GUI_EVIDENCE_PREFLIGHT_COMMAND =
  "node tools/release/v1-launch-gui-evidence-preflight.mjs --print";
const GUI_EVIDENCE_PREFLIGHT_OUTPUT =
  "ops/release/v1-launch-gui-evidence-preflight.json";

const W0_01_OUTPUT_REFS = [
  "ops/release/w0-01-cloudbase-live-evidence-index.json",
  "ops/release/w0-01-live-smoke-report-intake-contract.json",
  "ops/release/w0-01-live-smoke-report-intake-result.<env>.json",
  "ops/release/w0-01-cloudbase-live-review-intake-contract.json",
  "ops/release/w0-01-cloudbase-live-review-intake-result.json",
  "ops/release/w4-02-rc-checklist.json",
];

const W0_02_OUTPUT_REFS = [
  "ops/data-source/w0-02-live-sample-report.json",
  "ops/data-source/w0-02-live-sample-report-intake-result.json",
  "ops/release/w0-02-data-source-live-evidence-index.json",
  "ops/release/w0-02-live-sample-report-intake-contract.json",
  "ops/release/w0-02-data-source-live-review-intake-contract.json",
  "ops/release/w0-02-data-source-live-review-intake-result.json",
  "ops/release/w4-02-rc-checklist.json",
];

const DO_NOT_RECORD = [
  "raw credential",
  "raw provider payload",
  "raw CloudBase payload",
  "database export",
  "raw evidence file",
  "private identity",
];

function cloudBaseTask({ preflight }) {
  return {
    id: "W0-01",
    name: "CloudBase Live Smoke & Indexes",
    owner: "C",
    status: preflight.status,
    missingEnv: preflight.missingEnv,
    redactedEnv: preflight.redactedEnv,
    requiredEvidence: [
      "dev or staging TCB_ENV",
      "index deployment summary",
      "M05 live smoke command exit 0",
      "M06 live idempotency command exit 0",
      "owner review with cleanup accepted",
    ],
    commands: [
      "TCB_ENV=<dev-or-staging-env> node tools/seed/w0-01-cloudbase-live-smoke-preflight.mjs",
      "TCB_ENV=<dev-or-staging-env> node tools/seed/w0-01-cloudbase-live-smoke-suite.mjs --output ops/release/w0-01-cloudbase-live-smoke-report.<env>.json",
      "node tools/release/w0-01-live-smoke-report-intake.mjs --validate ops/release/w0-01-cloudbase-live-smoke-report.<env>.json --output ops/release/w0-01-live-smoke-report-intake-result.<env>.json",
      "node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json",
      ...preflight.commands,
    ],
    coverageRequirements: preflight.liveCoverageRequirements.map((item) => item.id),
    outputRefs: W0_01_OUTPUT_REFS,
    allowedRecordOnly: [
      "environment name",
      "evidence id",
      "requestId summary",
      "collection/index summary",
      "owner conclusion",
      "fallback decision",
    ],
    doNotRecord: DO_NOT_RECORD,
    fallbackDecision:
      "Keep production no-go; use review/gray feature flags to disable risky entrypoints until live evidence is accepted.",
  };
}

function dataSourceStatus(credentialStatus) {
  if (credentialStatus.ok) {
    return "ready_for_live_sample";
  }

  if (credentialStatus.partial) {
    return "blocked_partial_credentials";
  }

  return "blocked_missing_credentials";
}

function dataSourceTask({ credentialStatus }) {
  return {
    id: "W0-02",
    name: "Data Source Live Sample",
    owner: "D",
    status: dataSourceStatus(credentialStatus),
    missingEnv: credentialStatus.missingEnv,
    availableProviders: credentialStatus.availableProviders,
    missingProviders: credentialStatus.missingProviders,
    requiredEvidence: [
      "API-Football live sample",
      "football-data.org live sample",
      "required field coverage",
      "needs_review fallback decision",
      "quota and rate-limit owner conclusion",
    ],
    commands: [
      "with provider env set: node tools/seed/w0-02-live-sample.mjs --output ops/data-source/w0-02-live-sample-report.json",
      "node tools/release/w0-02-live-sample-report-intake.mjs --validate ops/data-source/w0-02-live-sample-report.json --output ops/data-source/w0-02-live-sample-report-intake-result.json",
      "node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json",
    ],
    outputRefs: W0_02_OUTPUT_REFS,
    allowedRecordOnly: [
      "sanitized report id",
      "provider status",
      "field coverage summary",
      "missing field list",
      "owner conclusion",
      "fallback decision",
      "quota plan conclusion",
    ],
    doNotRecord: DO_NOT_RECORD,
    fallbackDecision:
      "Keep data source live gate blocked; use manual result entry or mock/staging fixtures until provider evidence is accepted.",
  };
}

function unblockedLocalFallbacks() {
  const uxGuiCommand =
    "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json";
  const w1GuiCommand =
    "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json";

  return [
    {
      id: "UX-GUI",
      name: "UX Game-Feel GUI Review",
      owner: "UX owner / release owner",
      status: "ready_for_manual_review",
      command: uxGuiCommand,
      commands: [GUI_EVIDENCE_PREFLIGHT_COMMAND, uxGuiCommand],
      outputRefs: [
        GUI_EVIDENCE_PREFLIGHT_OUTPUT,
        "ops/release/ux-game-feel-evidence-index.json",
        "ops/release/ux-game-feel-review-intake-contract.json",
        "ops/release/ux-game-feel-review-intake-result.json",
      ],
    },
    {
      id: "W1-GUI",
      name: "Wave 1 Core Flow GUI Review",
      owner: "release owner",
      status: "ready_for_manual_review",
      command: w1GuiCommand,
      commands: [GUI_EVIDENCE_PREFLIGHT_COMMAND, w1GuiCommand],
      outputRefs: [
        GUI_EVIDENCE_PREFLIGHT_OUTPUT,
        "ops/release/w1-core-flow-gui-evidence-index.json",
        "ops/release/w1-core-flow-review-intake-contract.json",
        "ops/release/w1-core-flow-review-intake-result.json",
      ],
    },
    {
      id: "OPS-01",
      name: "M17 Mapping Review",
      owner: "ZZQ / A",
      status: "ready_for_redacted_review_intake",
      command:
        "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
      outputRefs: [
        "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
        "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
        "ops/playtest/m17-gray-rollout/m17-dryrun-report.md",
      ],
    },
  ];
}

function datePart(timestamp) {
  const match = String(timestamp || "").match(/^(\d{4}-\d{2}-\d{2})/);

  return match ? match[1] : "";
}

function compactDate(timestamp) {
  return datePart(timestamp).replaceAll("-", "");
}

function generatedAtFromCheckedAt(timestamp) {
  const checkedAt = String(timestamp || DEFAULT_CHECKED_AT);
  const match = checkedAt.match(
    /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
  );

  if (!match) {
    throw new Error(`Invalid checkedAt timestamp: ${checkedAt}`);
  }

  return `${match[1]}.000${match[2]}`;
}

function ownerProbeCommand(checkedAt) {
  return `node tools/release/w0-external-readiness-snapshot.mjs --checked-at ${checkedAt} --print`;
}

function buildFreshness({ generatedAt, checkedAt }) {
  const persistedSnapshotDate = datePart(generatedAt);
  const currentReviewDate = datePart(checkedAt);
  const isPersistedSnapshotStale =
    persistedSnapshotDate !== currentReviewDate;

  return {
    checkedAt,
    persistedGeneratedAt: generatedAt,
    persistedSnapshotDate,
    currentReviewDate,
    isPersistedSnapshotStale,
    ownerProbeRequiredBeforeLiveCommands: true,
    ownerProbeCommand: ownerProbeCommand(checkedAt),
    action: isPersistedSnapshotStale
      ? "rerun_owner_probe_before_live_commands"
      : "rerun_owner_probe_if_env_changed_before_live_commands",
  };
}

export function buildW0ExternalReadinessSnapshot({
  env = process.env,
  checkedAt = DEFAULT_CHECKED_AT,
  generatedAt = generatedAtFromCheckedAt(checkedAt),
} = {}) {
  const cloudBasePreflight = buildCloudBaseLiveSmokePreflight({ env });
  const dataSourceCredentials = resolveCredentialStatus(env);
  const tasks = [
    cloudBaseTask({ preflight: cloudBasePreflight }),
    dataSourceTask({ credentialStatus: dataSourceCredentials }),
  ];
  const blockedTasks = tasks.filter((task) => task.status.startsWith("blocked"));

  return {
    version: `w0-external-readiness-snapshot-${compactDate(generatedAt)}`,
    project: "夏日足球杯",
    generatedAt,
    freshness: buildFreshness({ generatedAt, checkedAt }),
    status:
      blockedTasks.length > 0
        ? "blocked_missing_external_inputs"
        : "ready_for_external_runs",
    policy: {
      redactedSnapshotOnly: true,
      rawCredentialCommitted: false,
      rawProviderPayloadCommitted: false,
      rawCloudBasePayloadCommitted: false,
    },
    blockedTasks,
    readyTasks: tasks.filter((task) => !task.status.startsWith("blocked")),
    unblockedLocalFallbacks: unblockedLocalFallbacks(),
    nextActions: [
      "Provide TCB_ENV for a dev or staging CloudBase environment, then run the W0-01 live smoke suite with a redacted output report.",
      "Provide API_FOOTBALL_KEY and FOOTBALL_DATA_TOKEN, then run the W0-02 live sample tool with a redacted output report.",
      "While external inputs are unavailable, continue UX-GUI, W1-GUI, and OPS-01 redacted review work without recording raw evidence files.",
    ],
    generatedFrom: [
      "tools/seed/w0-01-cloudbase-live-smoke-preflight.mjs",
      "tools/seed/w0-02-live-sample.mjs",
      "docs/project-progress-board.md",
      "docs/plans/v1-launch-product-plan.md",
    ],
  };
}

async function writeSnapshot({
  repoRoot = repoRootDefault,
  outputPath = SNAPSHOT_PATH,
  env = process.env,
  checkedAt = DEFAULT_CHECKED_AT,
  generatedAt = generatedAtFromCheckedAt(checkedAt),
} = {}) {
  const snapshot = buildW0ExternalReadinessSnapshot({
    env,
    generatedAt,
    checkedAt,
  });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(snapshot, null, 2)}\n`);
}

function cliOptionValue(name) {
  const index = process.argv.indexOf(name);

  return index >= 0 ? process.argv[index + 1] : undefined;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputPath = cliOptionValue("--output") || SNAPSHOT_PATH;
  const checkedAt = cliOptionValue("--checked-at") || DEFAULT_CHECKED_AT;
  const generatedAt =
    cliOptionValue("--generated-at") || generatedAtFromCheckedAt(checkedAt);

  if (process.argv.includes("--print")) {
    const snapshot = buildW0ExternalReadinessSnapshot({
      env: process.env,
      generatedAt,
      checkedAt,
    });

    console.log(JSON.stringify(snapshot, null, 2));
  } else {
    await writeSnapshot({ outputPath, generatedAt, checkedAt });
  }
}
