#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-gui-tooling-currentness.json";
const GUI_TOOLING_READINESS_PATH =
  "ops/release/v1-launch-gui-tooling-readiness.json";
const COMPLETION_AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const DEFAULT_CHECKED_AT = "2026-05-23T20:05:00+08:00";
const DEFAULT_GENERATED_AT = "2026-05-23T20:05:00.000+08:00";
const GUI_TOOLING_READINESS_CHECKED_AT = "2026-05-23T11:35:00+08:00";
const GUI_REQUIREMENT_IDS = ["wave1_gui_evidence", "ux_game_feel_review"];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function datePart(value) {
  const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2})/);

  return match ? match[1] : "";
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

function statusFor({ toolingProbeStaleForCurrentReviewDate, summary }) {
  if (toolingProbeStaleForCurrentReviewDate) {
    return "gui_tooling_recheck_required";
  }

  if (summary.readyForManualGuiCapture === true) {
    return "gui_tooling_current_ready_for_manual_capture";
  }

  return "gui_tooling_current_but_blocked";
}

export async function buildV1LaunchGuiToolingCurrentness({
  repoRoot = repoRootDefault,
  checkedAt = DEFAULT_CHECKED_AT,
} = {}) {
  const [readiness, completionAudit] = await Promise.all([
    readJson(repoRoot, GUI_TOOLING_READINESS_PATH),
    readJson(repoRoot, COMPLETION_AUDIT_PATH),
  ]);
  const readinessSummary = readiness.summary || {};
  const persistedToolingGeneratedAt = readiness.generatedAt || "";
  const persistedToolingReviewDate = datePart(persistedToolingGeneratedAt);
  const currentReviewDate = datePart(checkedAt);
  const toolingProbeStaleForCurrentReviewDate =
    persistedToolingReviewDate !== currentReviewDate;
  const auditBlockingRequirementIds = getBlockingRequirementIds(completionAudit);
  const blockedRequirementIds = GUI_REQUIREMENT_IDS.filter((id) =>
    auditBlockingRequirementIds.includes(id),
  );
  const stillNoGo =
    completionAudit.status !== "complete" ||
    completionAudit.canMarkGoalComplete !== true ||
    completionAudit.canEnterProductionRc !== true ||
    completionAudit.canExpandFullGray !== true;
  const mustRerunToolingProbeBeforeManualCapture =
    toolingProbeStaleForCurrentReviewDate;

  return {
    version: "v1-launch-gui-tooling-currentness-20260523",
    project: "夏日足球杯",
    releaseDate: "2026-06-11",
    generatedAt: DEFAULT_GENERATED_AT,
    checkedAt,
    owner: "E",
    status: statusFor({
      toolingProbeStaleForCurrentReviewDate,
      summary: readinessSummary,
    }),
    policy: {
      redactedLocalProbeOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      recordsApplicationNamesOnly: true,
      sourceOfTruth: GUI_TOOLING_READINESS_PATH,
    },
    generatedFrom: [GUI_TOOLING_READINESS_PATH, COMPLETION_AUDIT_PATH],
    sourceGuiToolingReadiness: {
      version: readiness.version,
      status: readiness.status,
      generatedAt: readiness.generatedAt,
      owner: readiness.owner,
      readyForManualGuiCapture:
        readinessSummary.readyForManualGuiCapture === true,
      projectConfigReady: readinessSummary.projectConfigReady === true,
      cocosAppAvailable: readinessSummary.cocosAppAvailable === true,
      wechatDevToolsAvailable: readinessSummary.wechatDevToolsAvailable === true,
      blockingProjectIds: readinessSummary.blockingProjectIds || [],
      blockingToolIds: readinessSummary.blockingToolIds || [],
    },
    sourceCompletionAudit: {
      version: completionAudit.version,
      status: completionAudit.status,
      canMarkGoalComplete: completionAudit.canMarkGoalComplete,
      canEnterProductionRc: completionAudit.canEnterProductionRc,
      canExpandFullGray: completionAudit.canExpandFullGray,
    },
    summary: {
      persistedToolingGeneratedAt,
      persistedToolingReviewDate,
      currentReviewDate,
      toolingProbeStaleForCurrentReviewDate,
      readyForManualGuiCapture:
        readinessSummary.readyForManualGuiCapture === true,
      projectConfigReady: readinessSummary.projectConfigReady === true,
      cocosAppAvailable: readinessSummary.cocosAppAvailable === true,
      wechatDevToolsAvailable: readinessSummary.wechatDevToolsAvailable === true,
      blockingProjectIds: readinessSummary.blockingProjectIds || [],
      blockingToolIds: readinessSummary.blockingToolIds || [],
      mustRerunToolingProbeBeforeManualCapture,
      canCloseGuiEvidence: false,
      stillNoGo,
    },
    blockedRequirementIds,
    nextCommands: [
      `node tools/release/v1-launch-gui-tooling-readiness.mjs --checked-at ${GUI_TOOLING_READINESS_CHECKED_AT} --print`,
      "node tools/release/v1-launch-gui-tooling-currentness.mjs --print",
      "node tools/release/v1-launch-gui-evidence-preflight.mjs --print",
      "manual: capture Cocos Preview and WDT 720x1280 evidence only after the current tooling probe is rerun",
      "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json",
      "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
    ],
  };
}

export async function writeV1LaunchGuiToolingCurrentness({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
  checkedAt = DEFAULT_CHECKED_AT,
} = {}) {
  const currentness = await buildV1LaunchGuiToolingCurrentness({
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

  const currentness = await writeV1LaunchGuiToolingCurrentness({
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
