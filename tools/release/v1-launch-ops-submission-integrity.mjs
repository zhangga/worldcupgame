#!/usr/bin/env node

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildW302TelemetryLiveReviewIntakeContract,
  validateW302TelemetryLiveReview,
} from "./w3-02-telemetry-live-review-intake.mjs";
import {
  buildW304StagingLoadReviewIntakeContract,
  validateW304StagingLoadReview,
} from "./w3-04-staging-load-review-intake.mjs";
import {
  buildW402PlatformEvidenceReviewIntakeContract,
  validateW402PlatformEvidenceReview,
} from "./w4-02-platform-evidence-review-intake.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-ops-submission-integrity.json";
const DRAFT_PACK_PATH = "ops/release/v1-launch-ops-review-draft-pack.json";
const CLOSURE_READINESS_PATH =
  "ops/release/v1-launch-ops-closure-readiness.json";
const TELEMETRY_CONTRACT_PATH =
  "ops/release/w3-02-telemetry-live-review-intake-contract.json";
const STAGING_CONTRACT_PATH =
  "ops/release/w3-04-staging-load-review-intake-contract.json";
const PLATFORM_CONTRACT_PATH =
  "ops/release/w4-02-platform-evidence-review-intake-contract.json";
const REQUIREMENT_ORDER = [
  "telemetry_live",
  "staging_load_test",
  "required_platform_flows",
];

const REQUIREMENT_VALIDATORS = {
  telemetry_live: {
    contractPath: TELEMETRY_CONTRACT_PATH,
    closeFlag: "canCloseTelemetryLiveGate",
    contract: buildW302TelemetryLiveReviewIntakeContract,
    validate: ({ value, relativePath, contract }) =>
      validateW302TelemetryLiveReview({
        review: value,
        reviewPath: relativePath,
        contract,
      }),
  },
  staging_load_test: {
    contractPath: STAGING_CONTRACT_PATH,
    closeFlag: "canCloseStagingLoadGate",
    contract: buildW304StagingLoadReviewIntakeContract,
    validate: ({ value, relativePath, contract }) =>
      validateW304StagingLoadReview({
        review: value,
        reviewPath: relativePath,
        contract,
      }),
  },
  required_platform_flows: {
    contractPath: PLATFORM_CONTRACT_PATH,
    closeFlag: "canCloseRequiredProductionFlows",
    contract: buildW402PlatformEvidenceReviewIntakeContract,
    validate: ({ value, relativePath, contract }) =>
      validateW402PlatformEvidenceReview({
        review: value,
        reviewPath: relativePath,
        contract,
      }),
  },
};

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

function reportIsUnsafe(validatorResult) {
  if (!validatorResult) {
    return false;
  }

  const reasonText = (validatorResult.blockingReasons || [])
    .join("\n")
    .toLowerCase();

  return (
    validatorResult.status?.includes("unsafe") ||
    reasonText.includes("template skeleton") ||
    reasonText.includes("unresolved template") ||
    reasonText.includes("sensitive") ||
    reasonText.includes("raw ") ||
    reasonText.includes("credential") ||
    reasonText.includes("banned")
  );
}

function statusForSubmission({
  reportExists,
  resultExists,
  validatorResult,
  resultMatchesReport,
  canCloseRequirement,
}) {
  if (!reportExists) {
    return "blocked_missing_ops_report";
  }

  if (reportIsUnsafe(validatorResult)) {
    return "blocked_unsafe_ops_report";
  }

  if (!resultExists) {
    return "blocked_missing_generated_result";
  }

  if (!resultMatchesReport) {
    return "blocked_result_mismatch";
  }

  if (!canCloseRequirement) {
    return "blocked_partial_ops_report";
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
    reasons.push("missing OPS report blocks result trust");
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
    status !== "blocked_unsafe_ops_report"
  ) {
    reasons.push("intake result does not match validator output for report");
  }

  return unique(reasons);
}

function candidateUpdateCount(validatorResult) {
  return (validatorResult?.indexUpdates || []).filter(
    (update) => update.status === "candidate_evidence_ready",
  ).length;
}

async function buildSubmission({
  repoRoot,
  draft,
  reportOverrides,
  resultOverrides,
}) {
  const requirementId = draft.requirementId;
  const validatorSpec = REQUIREMENT_VALIDATORS[requirementId];

  if (!validatorSpec) {
    throw new Error(`Unsupported OPS review draft: ${requirementId}`);
  }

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
    validatorSpec.contract({ repoRoot }),
  ]);
  const validatorResult = reportRead.exists
    ? validatorSpec.validate({
        value: reportRead.value,
        relativePath: draft.reportPath,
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
    validatorResult?.[validatorSpec.closeFlag] === true &&
    validatorResult?.status === "accepted_for_owner_review" &&
    resultMatchesReport === true;
  const status = statusForSubmission({
    reportExists: reportRead.exists,
    resultExists: resultRead.exists,
    validatorResult,
    resultMatchesReport,
    canCloseRequirement,
  });

  return {
    requirementId,
    owner: draft.owner,
    reportPath: draft.reportPath,
    resultPath: draft.resultPath,
    contractPath: validatorSpec.contractPath,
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
      ? candidateUpdateCount(validatorResult)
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
    (submission) => submission.status === "blocked_unsafe_ops_report",
  ).length;
  const acceptedSubmissions = submissions.filter(
    (submission) => submission.status === "candidate_report_and_result_match",
  );
  const blockedSubmissions = submissions.filter(
    (submission) => submission.status !== "candidate_report_and_result_match",
  );

  return {
    submissionCount: submissions.length,
    missingReportCount,
    missingResultCount,
    resultMismatchCount,
    unsafeReportCount,
    acceptedSubmissionCount: acceptedSubmissions.length,
    candidateRequirementIds: acceptedSubmissions.map(
      (submission) => submission.requirementId,
    ),
    blockedRequirementIds: blockedSubmissions.map(
      (submission) => submission.requirementId,
    ),
    canProceedToClosureReadiness:
      submissions.length > 0 && blockedSubmissions.length === 0,
    canProceedToEvidenceIndexWriteback: false,
    stillNoGo: true,
  };
}

function statusFromSummary(summary) {
  if (summary.missingReportCount > 0) {
    return "blocked_missing_ops_reports";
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

export async function buildV1LaunchOpsSubmissionIntegrity({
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
    throw new Error("OPS review draft pack is missing a required draft");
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
    version: "v1-launch-ops-submission-integrity-20260520",
    project: draftPack.project,
    releaseDate: draftPack.releaseDate,
    generatedAt: "2026-05-20T19:00:00.000+08:00",
    status: statusFromSummary(summary),
    owner: "观测负责人/压测负责人/社交传播负责人",
    policy: {
      redactedSubmissionGuardOnly: true,
      rawEvidenceCommitted: false,
      rawPayloadCommitted: false,
      rawMetricsCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      validatesResultMatchesReport: true,
      canApplyAutomatically: false,
    },
    generatedFrom: [
      DRAFT_PACK_PATH,
      CLOSURE_READINESS_PATH,
      TELEMETRY_CONTRACT_PATH,
      STAGING_CONTRACT_PATH,
      PLATFORM_CONTRACT_PATH,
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
      "node tools/release/v1-launch-ops-review-draft-pack.mjs --print",
      ...submissions.map((submission) => submission.nextCommand),
      "node tools/release/v1-launch-ops-submission-integrity.mjs --print",
      "node tools/release/v1-launch-ops-closure-readiness.mjs --print",
    ]),
  };
}

async function writeIntegrity(repoRoot, outputPath = OUTPUT_PATH) {
  const integrity = await buildV1LaunchOpsSubmissionIntegrity({ repoRoot });
  const absoluteOutputPath = path.isAbsolute(outputPath)
    ? outputPath
    : path.join(repoRoot, outputPath);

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
    ? await buildV1LaunchOpsSubmissionIntegrity({ repoRoot: repoRootDefault })
    : await writeIntegrity(repoRootDefault, args.output);

  process.stdout.write(`${JSON.stringify(integrity, null, 2)}\n`);
}
