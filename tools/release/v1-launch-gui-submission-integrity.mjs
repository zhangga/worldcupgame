#!/usr/bin/env node

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildUxGameFeelReviewIntakeContract,
  validateUxGameFeelReview,
} from "./ux-game-feel-review-intake.mjs";
import {
  buildW1CoreFlowReviewIntakeContract,
  validateW1CoreFlowReview,
} from "./w1-core-flow-review-intake.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-gui-submission-integrity.json";
const DRAFT_PACK_PATH = "ops/release/v1-launch-gui-review-draft-pack.json";
const CLOSURE_READINESS_PATH = "ops/release/v1-launch-gui-closure-readiness.json";
const W1_CONTRACT_PATH = "ops/release/w1-core-flow-review-intake-contract.json";
const UX_CONTRACT_PATH = "ops/release/ux-game-feel-review-intake-contract.json";
const REQUIREMENT_ORDER = ["wave1_gui_evidence", "ux_game_feel_review"];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

async function readOptionalJson(repoRoot, relativePath) {
  try {
    return {
      exists: true,
      value: await readJson(repoRoot, relativePath),
    };
  } catch (error) {
    if (error?.code === "ENOENT") {
      return {
        exists: false,
        value: null,
      };
    }

    throw error;
  }
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

function digest(value) {
  return createHash("sha256").update(stableStringify(value)).digest("hex");
}

function closeFlagForRequirement(requirementId) {
  return requirementId === "wave1_gui_evidence"
    ? "canCloseGuiGate"
    : "canCloseUxGate";
}

function validateReport({ requirementId, review, reviewPath, contract }) {
  if (requirementId === "wave1_gui_evidence") {
    return validateW1CoreFlowReview({
      review,
      reviewPath,
      contract,
    });
  }

  return validateUxGameFeelReview({
    review,
    reviewPath,
    contract,
  });
}

async function contractForRequirement({ repoRoot, requirementId }) {
  return requirementId === "wave1_gui_evidence"
    ? buildW1CoreFlowReviewIntakeContract({ repoRoot })
    : buildUxGameFeelReviewIntakeContract({ repoRoot });
}

function readOverrideOrFile({
  repoRoot,
  relativePath,
  requirementId,
  overrides,
}) {
  if (Object.hasOwn(overrides, requirementId)) {
    return Promise.resolve({
      exists: true,
      value: overrides[requirementId],
      source: "override",
    });
  }

  return readOptionalJson(repoRoot, relativePath).then((result) => ({
    ...result,
    source: "file",
  }));
}

function statusForSubmission({
  reportExists,
  resultExists,
  validatorResult,
  resultMatchesReport,
  canCloseRequirement,
}) {
  if (!reportExists) {
    return "blocked_missing_owner_report";
  }

  if (validatorResult.status === "blocked_unsafe_review_record") {
    return "blocked_unsafe_owner_report";
  }

  if (!resultExists) {
    return "blocked_missing_generated_result";
  }

  if (!resultMatchesReport) {
    return "blocked_result_mismatch";
  }

  if (!canCloseRequirement) {
    return "blocked_partial_owner_report";
  }

  return "candidate_report_and_result_match";
}

function blockingReasonsForSubmission({
  reportExists,
  resultExists,
  validatorResult,
  resultMatchesReport,
  status,
}) {
  const reasons = [];

  if (!reportExists) {
    reasons.push("missing owner report blocks result trust");
  }

  if (reportExists) {
    reasons.push(...(validatorResult.blockingReasons || []));
  }

  if (reportExists && !resultExists) {
    reasons.push("missing validator-generated intake result");
  }

  if (
    reportExists &&
    resultExists &&
    resultMatchesReport === false &&
    status !== "blocked_unsafe_owner_report"
  ) {
    reasons.push("intake result does not match validator output for report");
  }

  return unique(reasons);
}

async function buildSubmission({
  repoRoot,
  draft,
  reportOverrides,
  resultOverrides,
}) {
  const requirementId = draft.requirementId;
  const closeFlag = closeFlagForRequirement(requirementId);
  const [reportRead, resultRead, contract] = await Promise.all([
    readOverrideOrFile({
      repoRoot,
      relativePath: draft.reportPath,
      requirementId,
      overrides: reportOverrides,
    }),
    readOverrideOrFile({
      repoRoot,
      relativePath: draft.resultPath,
      requirementId,
      overrides: resultOverrides,
    }),
    contractForRequirement({ repoRoot, requirementId }),
  ]);
  const validatorResult = reportRead.exists
    ? validateReport({
        requirementId,
        review: reportRead.value,
        reviewPath: draft.reportPath,
        contract,
      })
    : null;
  const expectedResultDigest = validatorResult ? digest(validatorResult) : null;
  const providedResultDigest = resultRead.exists ? digest(resultRead.value) : null;
  const resultMatchesReport =
    reportRead.exists && resultRead.exists
      ? expectedResultDigest === providedResultDigest
      : false;
  const canCloseRequirement =
    validatorResult?.canUpdateEvidenceIndex === true &&
    validatorResult?.[closeFlag] === true &&
    validatorResult?.status === "accepted_for_owner_review" &&
    resultMatchesReport === true;
  const status = statusForSubmission({
    reportExists: reportRead.exists,
    resultExists: resultRead.exists,
    validatorResult: validatorResult || { status: "missing" },
    resultMatchesReport,
    canCloseRequirement,
  });

  return {
    requirementId,
    owner: "E",
    reportPath: draft.reportPath,
    resultPath: draft.resultPath,
    contractPath: draft.contractPath,
    reportExists: reportRead.exists,
    resultExists: resultRead.exists,
    reportSource: reportRead.source,
    resultSource: resultRead.source,
    status,
    validatorStatus: validatorResult?.status || "missing",
    canUpdateEvidenceIndex: validatorResult?.canUpdateEvidenceIndex === true,
    canCloseRequirement,
    resultMatchesReport,
    expectedResultDigest,
    providedResultDigest,
    evidenceSummary: validatorResult?.evidenceSummary || null,
    blockingReasons: blockingReasonsForSubmission({
      reportExists: reportRead.exists,
      resultExists: resultRead.exists,
      validatorResult: validatorResult || { blockingReasons: [] },
      resultMatchesReport,
      status,
    }),
    candidateUpdateCount: canCloseRequirement
      ? (validatorResult?.indexUpdates || []).filter(
          (update) => update.status === "candidate_evidence_ready",
        ).length
      : 0,
    nextCommand: draft.validateCommand,
    recordOnly: draft.recordOnly || [],
    doNotRecord: draft.doNotRecord || [],
  };
}

function buildSummary(submissions) {
  const missingReportCount = submissions.filter(
    (submission) => !submission.reportExists,
  ).length;
  const missingResultCount = submissions.filter(
    (submission) => !submission.resultExists,
  ).length;
  const resultMismatchCount = submissions.filter(
    (submission) => submission.status === "blocked_result_mismatch",
  ).length;
  const unsafeReportCount = submissions.filter(
    (submission) => submission.status === "blocked_unsafe_owner_report",
  ).length;
  const candidateRequirementIds = submissions
    .filter(
      (submission) => submission.status === "candidate_report_and_result_match",
    )
    .map((submission) => submission.requirementId);
  const blockedRequirementIds = submissions
    .filter(
      (submission) => submission.status !== "candidate_report_and_result_match",
    )
    .map((submission) => submission.requirementId);

  return {
    submissionCount: submissions.length,
    missingReportCount,
    missingResultCount,
    resultMismatchCount,
    unsafeReportCount,
    acceptedSubmissionCount: candidateRequirementIds.length,
    candidateRequirementIds,
    blockedRequirementIds,
    canProceedToClosureReadiness:
      submissions.length > 0 && blockedRequirementIds.length === 0,
    canProceedToEvidenceIndexWriteback: false,
    stillNoGo: true,
  };
}

function statusFromSummary(summary) {
  if (summary.missingReportCount > 0) {
    return "blocked_missing_owner_reports";
  }

  if (
    summary.resultMismatchCount > 0 ||
    summary.unsafeReportCount > 0 ||
    summary.missingResultCount > 0 ||
    summary.blockedRequirementIds.length > 0
  ) {
    return "blocked_submission_integrity_failed";
  }

  return "candidate_submissions_ready_for_closure_readiness";
}

export async function buildV1LaunchGuiSubmissionIntegrity({
  repoRoot = repoRootDefault,
  reportOverrides = {},
  resultOverrides = {},
} = {}) {
  const [draftPack, closureReadiness] = await Promise.all([
    readJson(repoRoot, DRAFT_PACK_PATH),
    readJson(repoRoot, CLOSURE_READINESS_PATH),
  ]);
  const drafts = REQUIREMENT_ORDER.map((requirementId) =>
    (draftPack.drafts || []).find((draft) => draft.requirementId === requirementId),
  );

  if (drafts.some((draft) => !draft)) {
    throw new Error("GUI review draft pack is missing a required draft");
  }

  const submissions = [];

  for (const draft of drafts) {
    submissions.push(
      await buildSubmission({
        repoRoot,
        draft,
        reportOverrides,
        resultOverrides,
      }),
    );
  }

  const summary = buildSummary(submissions);

  return {
    version: "v1-launch-gui-submission-integrity-20260520",
    project: draftPack.project,
    releaseDate: draftPack.releaseDate,
    generatedAt: "2026-05-20T17:00:00.000+08:00",
    status: statusFromSummary(summary),
    owner: "E",
    policy: {
      redactedSubmissionGuardOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      validatesResultMatchesReport: true,
      canApplyAutomatically: false,
    },
    generatedFrom: [
      DRAFT_PACK_PATH,
      CLOSURE_READINESS_PATH,
      W1_CONTRACT_PATH,
      UX_CONTRACT_PATH,
      ...submissions.flatMap((submission) => [
        submission.reportPath,
        submission.resultPath,
      ]),
    ],
    sourceDraftPack: {
      version: draftPack.version,
      status: draftPack.status,
      draftCount: draftPack.summary?.draftCount,
      allDraftSkeletonsBlocked:
        draftPack.summary?.allDraftSkeletonsBlocked === true,
    },
    sourceClosureReadiness: {
      version: closureReadiness.version,
      status: closureReadiness.status,
      stillNoGo: closureReadiness.summary?.stillNoGo === true,
    },
    summary,
    submissions,
    nextCommands: unique([
      "node tools/release/v1-launch-gui-review-draft-pack.mjs --print",
      ...submissions.map((submission) => submission.nextCommand),
      "node tools/release/v1-launch-gui-submission-integrity.mjs --print",
      "node tools/release/v1-launch-gui-closure-readiness.mjs --print",
    ]),
  };
}

async function writeIntegrity(repoRoot, outputPath = OUTPUT_PATH) {
  const integrity = await buildV1LaunchGuiSubmissionIntegrity({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(integrity, null, 2)}\n`);

  return integrity;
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
  const integrity = args.print
    ? await buildV1LaunchGuiSubmissionIntegrity({ repoRoot: repoRootDefault })
    : await writeIntegrity(repoRootDefault, args.output);

  process.stdout.write(`${JSON.stringify(integrity, null, 2)}\n`);
}
