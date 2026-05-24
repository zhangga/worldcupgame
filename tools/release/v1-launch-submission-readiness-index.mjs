#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-submission-readiness-index.json";
const GUARD_SPECS = [
  {
    guardId: "gui_submission_integrity",
    sourcePath: "ops/release/v1-launch-gui-submission-integrity.json",
    owner: "E",
    nextCommand:
      "node tools/release/v1-launch-gui-submission-integrity.mjs --print",
  },
  {
    guardId: "w0_external_submission_integrity",
    sourcePath: "ops/release/v1-launch-w0-external-submission-integrity.json",
    owner: "C/D",
    nextCommand:
      "node tools/release/v1-launch-w0-external-submission-integrity.mjs --print",
  },
  {
    guardId: "ops_submission_integrity",
    sourcePath: "ops/release/v1-launch-ops-submission-integrity.json",
    owner: "观测负责人/压测负责人/社交传播负责人",
    nextCommand:
      "node tools/release/v1-launch-ops-submission-integrity.mjs --print",
  },
  {
    guardId: "ops_decision_submission_integrity",
    sourcePath: "ops/release/v1-launch-ops-decision-submission-integrity.json",
    owner: "A/release owner",
    nextCommand:
      "node tools/release/v1-launch-ops-decision-submission-integrity.mjs --print",
  },
];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function asBoolean(value) {
  return value === true;
}

function submissionIsAccepted(submission) {
  return (
    submission.status === "candidate_report_and_result_match" &&
    submission.resultMatchesReport === true &&
    submission.canCloseRequirement === true
  );
}

function submissionIsMismatch(submission) {
  return (
    submission.status === "blocked_result_mismatch" ||
    (submission.reportExists === true &&
      submission.resultExists === true &&
      submission.resultMatchesReport === false)
  );
}

function submissionIsUnsafe(submission) {
  return String(submission.status || "").includes("unsafe");
}

function normalizeSubmission({ spec, guard, submission }) {
  return {
    guardId: spec.guardId,
    guardPath: spec.sourcePath,
    guardStatus: guard.status,
    requirementId: submission.requirementId,
    ...(submission.draftId ? { draftId: submission.draftId } : {}),
    owner: submission.owner || guard.owner || spec.owner,
    reportPath: submission.reportPath,
    resultPath: submission.resultPath,
    contractPath: submission.contractPath,
    reportExists: asBoolean(submission.reportExists),
    resultExists: asBoolean(submission.resultExists),
    reportSource: submission.reportSource || "file",
    resultSource: submission.resultSource || "file",
    status: submission.status || "missing",
    validatorStatus: submission.validatorStatus || "missing",
    canUpdateEvidenceIndex: asBoolean(
      submission.canUpdateEvidenceIndex || submission.canUpdateTarget,
    ),
    canCloseRequirement: asBoolean(submission.canCloseRequirement),
    resultMatchesReport: asBoolean(submission.resultMatchesReport),
    evidenceSummary: submission.evidenceSummary || submission.providerSummary || null,
    candidateUpdateCount: Number(submission.candidateUpdateCount || 0),
    blockingReasons: submission.blockingReasons || [],
    nextCommand: submission.nextCommand,
    recordOnly: submission.recordOnly || [],
    doNotRecord: submission.doNotRecord || [],
    ...(submission.releaseSafetyScanGuard
      ? { releaseSafetyScanGuard: submission.releaseSafetyScanGuard }
      : {}),
    ...(submission.blockingInputRequestFreshnessGuard
      ? {
          blockingInputRequestFreshnessGuard:
            submission.blockingInputRequestFreshnessGuard,
        }
      : {}),
  };
}

function buildGuardSummary(submissions) {
  const acceptedSubmissions = submissions.filter(submissionIsAccepted);
  const blockedSubmissions = submissions.filter(
    (submission) => !submissionIsAccepted(submission),
  );
  const candidateRequirementIds = unique(
    acceptedSubmissions.map((submission) => submission.requirementId),
  );
  const blockedRequirementIds = unique(
    blockedSubmissions.map((submission) => submission.requirementId),
  );

  return {
    submissionCount: submissions.length,
    missingReportCount: submissions.filter((submission) => !submission.reportExists)
      .length,
    missingResultCount: submissions.filter((submission) => !submission.resultExists)
      .length,
    resultMismatchCount: submissions.filter(submissionIsMismatch).length,
    unsafeReportCount: submissions.filter(submissionIsUnsafe).length,
    acceptedSubmissionCount: acceptedSubmissions.length,
    candidateRequirementIds,
    blockedRequirementIds,
    candidateDraftIds: unique(
      acceptedSubmissions.map((submission) => submission.draftId),
    ),
    blockedDraftIds: unique(blockedSubmissions.map((submission) => submission.draftId)),
    canProceedToClosureReadiness:
      submissions.length > 0 && blockedSubmissions.length === 0,
    canProceedToEvidenceIndexWriteback: false,
    stillNoGo: true,
  };
}

function guardStatusFromSummary(summary) {
  if (summary.missingReportCount > 0) {
    return "blocked_missing_submission_reports";
  }

  if (
    summary.missingResultCount > 0 ||
    summary.resultMismatchCount > 0 ||
    summary.unsafeReportCount > 0 ||
    summary.blockedRequirementIds.length > 0
  ) {
    return "blocked_submission_integrity_failed";
  }

  return "candidate_submissions_ready_for_closure_readiness";
}

function buildGuardView({ spec, guard }) {
  const submissions = (guard.submissions || []).map((submission) =>
    normalizeSubmission({ spec, guard, submission }),
  );
  const summary = buildGuardSummary(submissions);
  const releaseSafetyScanGuard =
    guard.sourceReleaseDecisionGuard?.releaseSafetyScanGuard ||
    submissions.find((submission) => submission.releaseSafetyScanGuard)
      ?.releaseSafetyScanGuard;
  const blockingInputRequestFreshnessGuard =
    guard.sourceReleaseDecisionGuard?.blockingInputRequestFreshnessGuard ||
    submissions.find(
      (submission) => submission.blockingInputRequestFreshnessGuard,
    )?.blockingInputRequestFreshnessGuard;

  return {
    guardId: spec.guardId,
    sourcePath: spec.sourcePath,
    owner: guard.owner || spec.owner,
    sourceVersion: guard.version,
    sourceStatus: guard.status,
    status: guardStatusFromSummary(summary),
    nextCommand: spec.nextCommand,
    summary,
    sourceSummary: guard.summary || null,
    ...(releaseSafetyScanGuard ? { releaseSafetyScanGuard } : {}),
    ...(blockingInputRequestFreshnessGuard
      ? { blockingInputRequestFreshnessGuard }
      : {}),
    submissions,
  };
}

function buildReleasePreflightGuards(guards) {
  const sourceGuard = guards.find(
    (guard) =>
      guard.guardId === "ops_decision_submission_integrity" &&
      guard.releaseSafetyScanGuard &&
      guard.blockingInputRequestFreshnessGuard,
  );

  if (!sourceGuard) {
    return null;
  }

  return {
    sourceGuardId: sourceGuard.guardId,
    sourcePath: sourceGuard.sourcePath,
    releaseSafetyScanGuard: sourceGuard.releaseSafetyScanGuard,
    blockingInputRequestFreshnessGuard:
      sourceGuard.blockingInputRequestFreshnessGuard,
    stillNoGo: true,
    canApplyAutomatically: false,
  };
}

function buildSummary(guards, submissions) {
  const acceptedSubmissions = submissions.filter(submissionIsAccepted);
  const blockedSubmissions = submissions.filter(
    (submission) => !submissionIsAccepted(submission),
  );
  const candidateGuards = guards.filter(
    (guard) => guard.status === "candidate_submissions_ready_for_closure_readiness",
  );
  const blockedGuards = guards.filter(
    (guard) => guard.status !== "candidate_submissions_ready_for_closure_readiness",
  );

  return {
    guardCount: guards.length,
    submissionCount: submissions.length,
    missingReportCount: submissions.filter((submission) => !submission.reportExists)
      .length,
    missingResultCount: submissions.filter((submission) => !submission.resultExists)
      .length,
    resultMismatchCount: submissions.filter(submissionIsMismatch).length,
    unsafeReportCount: submissions.filter(submissionIsUnsafe).length,
    acceptedSubmissionCount: acceptedSubmissions.length,
    candidateRequirementIds: unique(
      acceptedSubmissions.map((submission) => submission.requirementId),
    ),
    blockedRequirementIds: unique(
      blockedSubmissions.map((submission) => submission.requirementId),
    ),
    candidateGuardIds: candidateGuards.map((guard) => guard.guardId),
    blockedGuardIds: blockedGuards.map((guard) => guard.guardId),
    canProceedToAnyClosureReadiness: guards.some(
      (guard) => guard.summary.canProceedToClosureReadiness === true,
    ),
    canProceedToAllClosureReadiness:
      guards.length > 0 &&
      guards.every(
        (guard) => guard.summary.canProceedToClosureReadiness === true,
      ),
    canProceedToEvidenceIndexWriteback: false,
    stillNoGo: true,
  };
}

function statusFromSummary(summary) {
  if (summary.missingReportCount > 0) {
    return "blocked_missing_submission_reports";
  }

  if (
    summary.missingResultCount > 0 ||
    summary.resultMismatchCount > 0 ||
    summary.unsafeReportCount > 0 ||
    summary.blockedRequirementIds.length > 0
  ) {
    return "blocked_submission_readiness_failed";
  }

  return "candidate_all_submissions_ready_for_closure_readiness";
}

export async function buildV1LaunchSubmissionReadinessIndex({
  repoRoot = repoRootDefault,
  guardOverrides = {},
} = {}) {
  const sourceGuards = await Promise.all(
    GUARD_SPECS.map(async (spec) =>
      Object.hasOwn(guardOverrides, spec.guardId)
        ? guardOverrides[spec.guardId]
        : readJson(repoRoot, spec.sourcePath),
    ),
  );
  const guards = GUARD_SPECS.map((spec, index) =>
    buildGuardView({ spec, guard: sourceGuards[index] }),
  );
  const submissions = guards.flatMap((guard) => guard.submissions);
  const summary = buildSummary(guards, submissions);
  const releasePreflightGuards = buildReleasePreflightGuards(guards);

  return {
    version: "v1-launch-submission-readiness-index-20260520",
    project: "夏日足球杯",
    releaseDate: "2026-06-11",
    generatedAt: "2026-05-20T21:00:00.000+08:00",
    status: statusFromSummary(summary),
    owner: "release owner",
    policy: {
      redactedReadinessIndexOnly: true,
      rawEvidenceCommitted: false,
      rawPayloadCommitted: false,
      rawMetricsCommitted: false,
      rawPrivateMappingCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      validatesResultMatchesReport: true,
      canApplyAutomatically: false,
    },
    generatedFrom: GUARD_SPECS.map((spec) => spec.sourcePath),
    summary,
    ...(releasePreflightGuards ? { releasePreflightGuards } : {}),
    guards: guards.map((guard) => ({
      guardId: guard.guardId,
      sourcePath: guard.sourcePath,
      owner: guard.owner,
      sourceVersion: guard.sourceVersion,
      sourceStatus: guard.sourceStatus,
      status: guard.status,
      nextCommand: guard.nextCommand,
      summary: guard.summary,
      sourceSummary: guard.sourceSummary,
      ...(guard.releaseSafetyScanGuard
        ? { releaseSafetyScanGuard: guard.releaseSafetyScanGuard }
        : {}),
      ...(guard.blockingInputRequestFreshnessGuard
        ? {
            blockingInputRequestFreshnessGuard:
              guard.blockingInputRequestFreshnessGuard,
          }
        : {}),
    })),
    submissions,
    nextCommands: unique([
      ...GUARD_SPECS.map((spec) => spec.nextCommand),
      ...submissions.map((submission) => submission.nextCommand),
      "node tools/release/v1-launch-submission-readiness-index.mjs --print",
      "node tools/release/v1-launch-submission-readiness-index.test.mjs",
      "node tools/test/mvp-regression.mjs",
    ]),
  };
}

export async function writeV1LaunchSubmissionReadinessIndex({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
} = {}) {
  const index = await buildV1LaunchSubmissionReadinessIndex({ repoRoot });
  const absoluteOutputPath = path.isAbsolute(outputPath)
    ? outputPath
    : path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(index, null, 2)}\n`);

  return index;
}

function parseArgs(argv) {
  const args = {
    output: OUTPUT_PATH,
    print: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];

    if (value === "--output") {
      args.output = argv[index + 1];
      index += 1;
      continue;
    }

    if (value === "--print") {
      args.print = true;
      continue;
    }

    throw new Error(`Unknown argument: ${value}`);
  }

  return args;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const index = args.print
    ? await buildV1LaunchSubmissionReadinessIndex({
        repoRoot: repoRootDefault,
      })
    : await writeV1LaunchSubmissionReadinessIndex({
        repoRoot: repoRootDefault,
        outputPath: args.output,
      });

  process.stdout.write(`${JSON.stringify(index, null, 2)}\n`);
}
