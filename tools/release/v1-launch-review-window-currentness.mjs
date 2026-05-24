#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-review-window-currentness.json";
const REVIEW_SNAPSHOT_PATH = "ops/release/w4-02-review-snapshot.json";
const COMPLETION_AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const DEFAULT_CHECKED_AT = "2026-05-24T09:00:00+08:00";
const DEFAULT_GENERATED_AT = "2026-05-24T09:00:00.000+08:00";

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function datePart(value) {
  const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2})T/);
  return match ? match[1] : "";
}

function addDays(yyyyMmDd, days) {
  const [year, month, day] = yyyyMmDd.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return date.toISOString().slice(0, 10);
}

function nextReviewSlotForCheckedAt(checkedAt) {
  const checkedDate = datePart(checkedAt);
  const sameDayReviewAt = `${checkedDate}T18:00:00+08:00`;

  if (Date.parse(sameDayReviewAt) > Date.parse(checkedAt)) {
    return sameDayReviewAt;
  }

  return `${addDays(checkedDate, 1)}T18:00:00+08:00`;
}

function getPriorRecommendedNextReviewAt(reviewSnapshot) {
  return (
    reviewSnapshot.reviewWindowStaleness?.recommendedNextReviewAt ||
    reviewSnapshot.rollover?.nextReviewAt ||
    reviewSnapshot.reviewWindow?.nextReviewAt ||
    ""
  );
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

export async function buildV1LaunchReviewWindowCurrentness({
  repoRoot = repoRootDefault,
  checkedAt = DEFAULT_CHECKED_AT,
} = {}) {
  const reviewSnapshot = await readJson(repoRoot, REVIEW_SNAPSHOT_PATH);
  const completionAudit = await readJson(repoRoot, COMPLETION_AUDIT_PATH);
  const priorRecommendedNextReviewAt =
    getPriorRecommendedNextReviewAt(reviewSnapshot);
  const priorRecommendationElapsed =
    Date.parse(priorRecommendedNextReviewAt) <= Date.parse(checkedAt);
  const stillNoGo =
    completionAudit.status !== "complete" ||
    completionAudit.canMarkGoalComplete !== true ||
    completionAudit.canEnterProductionRc !== true ||
    completionAudit.canExpandFullGray !== true;
  const recommendedNextReviewAt = priorRecommendationElapsed
    ? nextReviewSlotForCheckedAt(checkedAt)
    : priorRecommendedNextReviewAt;
  const status = stillNoGo
    ? priorRecommendationElapsed
      ? "review_window_recheck_required"
      : "review_window_active_no_go"
    : "review_window_not_required";

  return {
    version: "v1-launch-review-window-currentness-20260524",
    project: "夏日足球杯",
    releaseDate: "2026-06-11",
    generatedAt: DEFAULT_GENERATED_AT,
    owner: "release owner",
    status,
    policy: {
      redactedScheduleOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      keepsNoGoUntilEvidenceOrDowngrade: stillNoGo,
      sourceOfTruth: REVIEW_SNAPSHOT_PATH,
    },
    generatedFrom: [REVIEW_SNAPSHOT_PATH, COMPLETION_AUDIT_PATH],
    sourceReviewSnapshot: {
      version: reviewSnapshot.version,
      reviewAt: reviewSnapshot.reviewAt,
      reviewWindow: reviewSnapshot.reviewWindow,
      rollover: reviewSnapshot.rollover,
      reviewWindowStaleness: reviewSnapshot.reviewWindowStaleness,
    },
    sourceCompletionAudit: {
      version: completionAudit.version,
      status: completionAudit.status,
      canMarkGoalComplete: completionAudit.canMarkGoalComplete,
      canEnterProductionRc: completionAudit.canEnterProductionRc,
      canExpandFullGray: completionAudit.canExpandFullGray,
    },
    summary: {
      checkedAt,
      priorRecommendedNextReviewAt,
      priorRecommendationElapsed,
      recommendedNextReviewAt,
      canMarkGoalComplete: completionAudit.canMarkGoalComplete === true,
      canEnterProductionRc: completionAudit.canEnterProductionRc === true,
      canExpandFullGray: completionAudit.canExpandFullGray === true,
      keepsNoGo: true,
      stillNoGo,
    },
    blockedRequirementIds: getBlockingRequirementIds(completionAudit),
    nextCommands: [
      `manual: schedule release owner no-go review at ${recommendedNextReviewAt} before go/no-go or downgrade decision`,
      "node tools/release/w4-02-review-snapshot.mjs --print",
      "node tools/release/w4-02-release-decision-guard.mjs --print",
      "node tools/release/v1-launch-completion-audit.mjs --print",
      "node tools/release/v1-launch-review-window-currentness.mjs --print",
    ],
  };
}

export async function writeV1LaunchReviewWindowCurrentness({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
  checkedAt = DEFAULT_CHECKED_AT,
} = {}) {
  const currentness = await buildV1LaunchReviewWindowCurrentness({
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

  const currentness = await writeV1LaunchReviewWindowCurrentness({
    outputPath,
    checkedAt,
  });

  if (print) {
    process.stdout.write(`${JSON.stringify(currentness, null, 2)}\n`);
  } else {
    process.stdout.write(`${currentness.status}\n`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
