#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/w0-external-closure-readiness.json";
const W0_READINESS_SNAPSHOT_PATH =
  "ops/release/w0-external-readiness-snapshot.json";
const W0_01_INDEX_PATH =
  "ops/release/w0-01-cloudbase-live-evidence-index.json";
const W0_02_INDEX_PATH =
  "ops/release/w0-02-data-source-live-evidence-index.json";
const W0_01_REPORT_RESULT_PATHS = [
  "ops/release/w0-01-live-smoke-report-intake-result.dev.json",
  "ops/release/w0-01-live-smoke-report-intake-result.staging.json",
];
const W0_01_REVIEW_RESULT_PATH =
  "ops/release/w0-01-cloudbase-live-review-intake-result.json";
const W0_02_REPORT_RESULT_PATH =
  "ops/data-source/w0-02-live-sample-report-intake-result.json";
const W0_02_REVIEW_RESULT_PATH =
  "ops/release/w0-02-data-source-live-review-intake-result.json";
const W0_EXTERNAL_READINESS_CURRENTNESS_COMMAND =
  "node tools/release/w0-external-readiness-currentness.mjs --print";
const W0_EXTERNAL_READINESS_PROBE_COMMAND =
  "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print";

const REQUIREMENTS = [
  {
    requirementId: "cloudbase_live_smoke",
    taskId: "W0-01",
    label: "CloudBase live smoke and indexes",
    owner: "C",
    evidenceIndexPath: W0_01_INDEX_PATH,
    reportResultPaths: W0_01_REPORT_RESULT_PATHS,
    reviewResultPath: W0_01_REVIEW_RESULT_PATH,
    closeFlag: "canCloseCloudBaseLiveGate",
    reportCloseFlag: "",
    candidateSourceField: "indexUpdates",
    reportUpdateField: "flowUpdates",
    nextCommands: [
      W0_EXTERNAL_READINESS_CURRENTNESS_COMMAND,
      W0_EXTERNAL_READINESS_PROBE_COMMAND,
      "TCB_ENV=<dev-or-staging> node tools/seed/w0-01-cloudbase-live-smoke-suite.mjs --output ops/release/w0-01-cloudbase-live-smoke-report.<env>.json",
      "node tools/release/w0-01-live-smoke-report-intake.mjs --validate ops/release/w0-01-cloudbase-live-smoke-report.<env>.json --output ops/release/w0-01-live-smoke-report-intake-result.<env>.json",
      "node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json",
    ],
    recordOnly: [
      "evidence id",
      "owner conclusion",
      "gate status",
      "environment alias",
      "request-id summary",
    ],
    doNotRecord: [
      "raw CloudBase payload",
      "credential values",
      "database export",
      "personal identifiers",
      "full console screenshot",
      "raw platform payload",
    ],
  },
  {
    requirementId: "data_source_live_sample",
    taskId: "W0-02",
    label: "Data source live sample",
    owner: "D",
    evidenceIndexPath: W0_02_INDEX_PATH,
    reportResultPaths: [W0_02_REPORT_RESULT_PATH],
    reviewResultPath: W0_02_REVIEW_RESULT_PATH,
    closeFlag: "canCloseDataSourceLiveGate",
    reportCloseFlag: "canCloseProductionGate",
    candidateSourceField: "indexUpdates",
    reportUpdateField: "flowUpdates",
    nextCommands: [
      W0_EXTERNAL_READINESS_CURRENTNESS_COMMAND,
      W0_EXTERNAL_READINESS_PROBE_COMMAND,
      "node tools/seed/w0-02-live-sample.mjs --output ops/data-source/w0-02-live-sample-report.json",
      "node tools/release/w0-02-live-sample-report-intake.mjs --validate ops/data-source/w0-02-live-sample-report.json --output ops/data-source/w0-02-live-sample-report-intake-result.json",
      "node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json",
    ],
    recordOnly: [
      "evidence id",
      "owner conclusion",
      "gate status",
      "sanitized report id",
      "field coverage summary",
    ],
    doNotRecord: [
      "raw provider payload",
      "credential values",
      "private account identifiers",
      "full console screenshot",
      "provider account URL",
      "raw platform payload",
    ],
  },
];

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

function openFlowIds(index) {
  return (index.flows || [])
    .filter((flow) => flow.status !== "pass")
    .map((flow) => flow.id);
}

function evidenceIndexSummary(index, evidenceIndexPath) {
  const flowIds = openFlowIds(index);

  return {
    path: evidenceIndexPath,
    currentStatus: index.status,
    productionStatus: index.productionStatus || index.status,
    openFlowCount: flowIds.length,
    openFlowIds: flowIds,
  };
}

function resultCanUpdate(result) {
  return result?.canUpdateEvidenceIndex === true;
}

function resultIsAccepted(result) {
  return result?.status === "accepted_for_owner_review";
}

function reportResultIsAccepted(requirement, result) {
  if (!resultCanUpdate(result) || !resultIsAccepted(result)) {
    return false;
  }

  if (!requirement.reportCloseFlag) {
    return true;
  }

  return result?.[requirement.reportCloseFlag] === true;
}

function reviewResultIsAccepted(requirement, result) {
  return (
    resultCanUpdate(result) &&
    resultIsAccepted(result) &&
    result?.[requirement.closeFlag] === true
  );
}

function candidateUpdates(result, field) {
  return (result?.[field] || []).filter(
    (update) => update.status === "candidate_evidence_ready",
  );
}

function reportResultSummary(requirement, path, read) {
  const result = read.value;
  const updates = candidateUpdates(result, requirement.reportUpdateField);

  return {
    path,
    resultExists: read.exists,
    resultStatus: result?.status || "missing",
    canUpdateEvidenceIndex: resultCanUpdate(result),
    canCloseReportGate: reportResultIsAccepted(requirement, result),
    candidateUpdateCount: updates.length,
    candidateUpdates: updates.map((update) => ({
      targetId: update.flowId || update.targetId,
      status: update.status,
      requiredCommandIds: update.requiredCommandIds || [],
      requiredProviders: update.requiredProviders || [],
      requiredFields: update.requiredFields || [],
      candidateEvidenceRef: update.candidateEvidenceRef,
      outputRefs: update.outputRefs || [],
      recordOnly: update.recordOnly || [],
    })),
    blockingReasons: read.exists
      ? result?.blockingReasons || []
      : [`missing report intake result: ${path}`],
  };
}

function reviewResultSummary(requirement, read) {
  const result = read.value;
  const updates = candidateUpdates(result, requirement.candidateSourceField);

  return {
    path: requirement.reviewResultPath,
    resultExists: read.exists,
    resultStatus: result?.status || "missing",
    canUpdateEvidenceIndex: resultCanUpdate(result),
    canCloseRequirement: reviewResultIsAccepted(requirement, result),
    candidateUpdateCount: updates.length,
    candidateUpdates: updates.map((update) => ({
      targetId: update.targetId,
      type: update.type,
      requiredForProduction: update.requiredForProduction === true,
      status: update.status,
      requiredEvidenceKeys: update.requiredEvidenceKeys || [],
      candidateEvidenceRef: update.candidateEvidenceRef,
      outputRefs: unique([
        requirement.evidenceIndexPath,
        ...(update.outputRefs || []),
      ]),
      recordOnly: update.recordOnly || [],
    })),
    blockingReasons: read.exists
      ? result?.blockingReasons || []
      : [`missing owner review intake result: ${requirement.reviewResultPath}`],
  };
}

function requirementStatus({ reportResults, reviewResult }) {
  if (
    reportResults.some((result) => result.resultExists === false) ||
    reviewResult.resultExists === false
  ) {
    return "blocked_missing_intake_results";
  }

  if (
    reportResults.some((result) => result.canUpdateEvidenceIndex !== true) ||
    reviewResult.canUpdateEvidenceIndex !== true
  ) {
    return "blocked_intake_results_not_accepted";
  }

  if (reportResults.some((result) => result.canCloseReportGate !== true)) {
    return "blocked_report_results_not_closing_gate";
  }

  if (reviewResult.canCloseRequirement !== true) {
    return "blocked_owner_review_not_closing_gate";
  }

  if (reviewResult.candidateUpdateCount === 0) {
    return "blocked_no_candidate_index_updates";
  }

  return "candidate_ready_for_evidence_index_update";
}

function buildRequirementReadiness({
  requirement,
  index,
  reportReads,
  reviewRead,
}) {
  const reportResults = requirement.reportResultPaths.map((resultPath) =>
    reportResultSummary(requirement, resultPath, reportReads[resultPath]),
  );
  const reviewResult = reviewResultSummary(requirement, reviewRead);
  const status = requirementStatus({ reportResults, reviewResult });
  const evidenceIndex = evidenceIndexSummary(
    index,
    requirement.evidenceIndexPath,
  );

  return {
    requirementId: requirement.requirementId,
    taskId: requirement.taskId,
    label: requirement.label,
    owner: requirement.owner,
    status,
    evidenceIndex,
    openFlowIds: evidenceIndex.openFlowIds,
    reportResults,
    reviewResult,
    reportCandidateUpdateCount: reportResults.reduce(
      (total, result) => total + result.candidateUpdateCount,
      0,
    ),
    reviewCandidateUpdateCount: reviewResult.candidateUpdateCount,
    blockingReasons: unique([
      ...reportResults.flatMap((result) => result.blockingReasons),
      ...reviewResult.blockingReasons,
    ]),
    nextCommands: requirement.nextCommands,
    recordOnly: requirement.recordOnly,
    doNotRecord: requirement.doNotRecord,
  };
}

function buildUpdatePlan(requirements) {
  const updateGroups = requirements
    .filter(
      (requirement) =>
        requirement.status === "candidate_ready_for_evidence_index_update",
    )
    .map((requirement) => ({
      requirementId: requirement.requirementId,
      evidenceIndexPath: requirement.evidenceIndex.path,
      currentIndexStatus: requirement.evidenceIndex.currentStatus,
      openFlowIds: requirement.openFlowIds,
      reportCandidateUpdates: requirement.reportResults.flatMap(
        (result) => result.candidateUpdates,
      ),
      candidateUpdates: requirement.reviewResult.candidateUpdates,
      requiredOwnerAction:
        "Owner must manually update the redacted evidence index with accepted evidence ids and conclusions; this generated plan must not write evidence indexes automatically.",
    }));

  return {
    canApplyAutomatically: false,
    requiresOwnerIndexWriteback: updateGroups.length > 0,
    updateGroups,
  };
}

function buildSummary(requirements) {
  const missingResultCount = requirements.reduce(
    (total, requirement) =>
      total +
      requirement.reportResults.filter((result) => result.resultExists === false)
        .length +
      (requirement.reviewResult.resultExists ? 0 : 1),
    0,
  );
  const candidateRequirementIds = requirements
    .filter(
      (requirement) =>
        requirement.status === "candidate_ready_for_evidence_index_update",
    )
    .map((requirement) => requirement.requirementId);
  const blockedRequirementIds = requirements
    .filter(
      (requirement) =>
        requirement.status !== "candidate_ready_for_evidence_index_update",
    )
    .map((requirement) => requirement.requirementId);
  const reportCandidateUpdateCount = requirements.reduce(
    (total, requirement) => total + requirement.reportCandidateUpdateCount,
    0,
  );
  const reviewCandidateUpdateCount = requirements.reduce(
    (total, requirement) => total + requirement.reviewCandidateUpdateCount,
    0,
  );

  return {
    requirementCount: requirements.length,
    missingResultCount,
    acceptedRequirementCount: candidateRequirementIds.length,
    reportCandidateUpdateCount,
    reviewCandidateUpdateCount,
    blockedRequirementIds,
    candidateRequirementIds,
    canUpdateEvidenceIndexes:
      requirements.length > 0 &&
      requirements.every(
        (requirement) =>
          requirement.status === "candidate_ready_for_evidence_index_update",
      ),
    canCloseExternalLiveRequirements: false,
    stillNoGo: true,
  };
}

function statusFromSummary(summary) {
  if (summary.missingResultCount > 0) {
    return "blocked_missing_external_results";
  }

  if (summary.canUpdateEvidenceIndexes) {
    return "candidate_external_results_ready";
  }

  return "blocked_external_results_not_ready";
}

function readOverride(resultOverrides, requirementId, key, fallback) {
  const value = resultOverrides?.[requirementId]?.[key];

  if (value === undefined) {
    return fallback;
  }

  return {
    exists: value !== null,
    value,
  };
}

export async function buildW0ExternalClosureReadiness({
  repoRoot = repoRootDefault,
  resultOverrides = {},
} = {}) {
  const snapshot = await readJson(repoRoot, W0_READINESS_SNAPSHOT_PATH);
  const indexes = {
    cloudbase_live_smoke: await readJson(repoRoot, W0_01_INDEX_PATH),
    data_source_live_sample: await readJson(repoRoot, W0_02_INDEX_PATH),
  };
  const requirements = [];

  for (const requirement of REQUIREMENTS) {
    const reportOverride = resultOverrides?.[requirement.requirementId]?.reportResults;
    const reportReads = {};

    for (const [index, resultPath] of requirement.reportResultPaths.entries()) {
      if (Array.isArray(reportOverride)) {
        reportReads[resultPath] = {
          exists: reportOverride[index] !== undefined && reportOverride[index] !== null,
          value: reportOverride[index] || null,
        };
      } else {
        reportReads[resultPath] = await readOptionalJson(repoRoot, resultPath);
      }
    }

    const reviewRead = readOverride(
      resultOverrides,
      requirement.requirementId,
      "reviewResult",
      await readOptionalJson(repoRoot, requirement.reviewResultPath),
    );

    requirements.push(
      buildRequirementReadiness({
        requirement,
        index: indexes[requirement.requirementId],
        reportReads,
        reviewRead,
      }),
    );
  }

  const summary = buildSummary(requirements);

  return {
    version: "w0-external-closure-readiness-20260520",
    project: snapshot.project || indexes.cloudbase_live_smoke.project,
    releaseDate:
      snapshot.releaseDate ||
      indexes.cloudbase_live_smoke.releaseDate ||
      indexes.data_source_live_sample.releaseDate,
    generatedAt: "2026-05-20T11:00:00.000+08:00",
    status: statusFromSummary(summary),
    owner: "C/D",
    policy: {
      redactedReadinessOnly: true,
      rawEvidenceCommitted: false,
      rawPayloadCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      canApplyAutomatically: false,
      stillNoGoUntilEvidenceIndexesUpdated: true,
    },
    generatedFrom: [
      W0_READINESS_SNAPSHOT_PATH,
      W0_01_INDEX_PATH,
      W0_02_INDEX_PATH,
      ...W0_01_REPORT_RESULT_PATHS,
      W0_01_REVIEW_RESULT_PATH,
      W0_02_REPORT_RESULT_PATH,
      W0_02_REVIEW_RESULT_PATH,
    ],
    sourceSnapshot: {
      version: snapshot.version,
      status: snapshot.status,
      missingExternalInputs: snapshot.summary?.missingExternalInputs || [],
      stillNoGo: snapshot.summary?.stillNoGo !== false,
    },
    summary,
    requirements,
    updatePlan: buildUpdatePlan(requirements),
    nextCommands: [
      W0_EXTERNAL_READINESS_CURRENTNESS_COMMAND,
      W0_EXTERNAL_READINESS_PROBE_COMMAND,
      ...REQUIREMENTS.flatMap((requirement) => requirement.nextCommands),
      "node tools/release/w0-external-closure-readiness.mjs --print",
      "node tools/release/v1-launch-completion-audit.mjs --print",
    ],
  };
}

async function writeReadiness(repoRoot, outputPath = OUTPUT_PATH) {
  const readiness = await buildW0ExternalClosureReadiness({ repoRoot });
  const absoluteOutputPath = path.isAbsolute(outputPath)
    ? outputPath
    : path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(readiness, null, 2)}\n`);

  return readiness;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const print = process.argv.includes("--print");
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : OUTPUT_PATH;

  if (outputFlagIndex >= 0 && (!outputPath || outputPath.startsWith("--"))) {
    throw new Error("--output requires a path");
  }

  const readiness = print
    ? await buildW0ExternalClosureReadiness({ repoRoot: repoRootDefault })
    : await writeReadiness(repoRootDefault, outputPath);

  process.stdout.write(`${JSON.stringify(readiness, null, 2)}\n`);
}
