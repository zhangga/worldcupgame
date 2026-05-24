#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json";
const CONTRACT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json";
const RESULT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json";
const GUARD_PATH =
  "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json";
const DRYRUN_REPORT_PATH =
  "ops/playtest/m17-gray-rollout/m17-dryrun-report.md";
const COMMAND_CENTER_PATH =
  "ops/playtest/m17-gray-rollout/m17-gray-rollout-command-center.md";

const EXPECTED_RESULT_VERSION = "m17-mapping-review-intake-result-20260519";
const EXPECTED_REVIEW_VERSION = "m17-mapping-review-report-20260519";
const REQUIRED_FLOW_IDS = [
  "feishu_private_mapping",
  "ops_record_smoke",
  "evidence_directory_privacy",
  "dryrun_invite_decision",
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

function acceptedReportUpdates(result) {
  return (result?.reportUpdates || []).filter(
    (update) => update.status === "candidate_evidence_ready",
  );
}

function missingReadyFlowIds(result) {
  const readyIds = result?.evidenceSummary?.readyFlowIds || [];
  return REQUIRED_FLOW_IDS.filter((flowId) => !readyIds.includes(flowId));
}

function resultBlockingReasons({ resultExists, result }) {
  if (!resultExists) {
    return [`missing intake result: ${RESULT_PATH}`];
  }

  const reasons = [];

  if (result?.version !== EXPECTED_RESULT_VERSION) {
    reasons.push(`unexpected result version: ${result?.version || "missing"}`);
  }

  if (result?.taskId !== "OPS-01") {
    reasons.push(`unexpected taskId: ${result?.taskId || "missing"}`);
  }

  if (result?.sourceTaskId !== "M17-DryRun") {
    reasons.push(`unexpected sourceTaskId: ${result?.sourceTaskId || "missing"}`);
  }

  if (result?.reviewVersion !== EXPECTED_REVIEW_VERSION) {
    reasons.push(`unexpected review version: ${result?.reviewVersion || "missing"}`);
  }

  if (result?.status !== "accepted_for_dryrun_review") {
    reasons.push(`result status is ${result?.status || "missing"}`);
  }

  if (result?.canUpdateDryRunReports !== true) {
    reasons.push("canUpdateDryRunReports is not true");
  }

  if (result?.canCloseMappingBlocker !== true) {
    reasons.push("canCloseMappingBlocker is not true");
  }

  if (result?.mappingSummary?.totalRows !== 20) {
    reasons.push(`mapping totalRows is ${result?.mappingSummary?.totalRows ?? "missing"}`);
  }

  if (result?.mappingSummary?.mappedRows !== 20) {
    reasons.push(`mapping mappedRows is ${result?.mappingSummary?.mappedRows ?? "missing"}`);
  }

  if ((result?.mappingSummary?.missingAnonymousIds || []).length > 0) {
    reasons.push("mapping missingAnonymousIds is not empty");
  }

  if ((result?.mappingSummary?.duplicateAnonymousIds || []).length > 0) {
    reasons.push("mapping duplicateAnonymousIds is not empty");
  }

  if ((result?.blockingReasons || []).length > 0) {
    reasons.push("result blockingReasons is not empty");
  }

  if (result?.releaseGateRefs?.rawContactCommitted !== false) {
    reasons.push("rawContactCommitted is not false");
  }

  if (result?.releaseGateRefs?.rawEvidenceCommitted !== false) {
    reasons.push("rawEvidenceCommitted is not false");
  }

  if (result?.releaseGateRefs?.rawFeishuUrlCommitted !== false) {
    reasons.push("rawFeishuUrlCommitted is not false");
  }

  if (result?.releaseGateRefs?.redactedReviewOnly !== true) {
    reasons.push("redactedReviewOnly is not true");
  }

  for (const flowId of missingReadyFlowIds(result)) {
    reasons.push(`missing ready flow: ${flowId}`);
  }

  return unique(reasons);
}

function canRegenerateGuard(resultExists, result, blockingReasons) {
  return (
    resultExists &&
    blockingReasons.length === 0 &&
    result?.status === "accepted_for_dryrun_review" &&
    result?.canCloseMappingBlocker === true &&
    result?.canUpdateDryRunReports === true
  );
}

function statusFromState({ resultExists, canRegenerateDryRunGuard }) {
  if (!resultExists) {
    return "blocked_missing_mapping_result";
  }

  if (canRegenerateDryRunGuard) {
    return "candidate_mapping_result_ready";
  }

  return "blocked_mapping_result_not_ready";
}

function buildMappingResult({ resultExists, result, blockingReasons }) {
  const updates = acceptedReportUpdates(result);
  const acceptedFlowIds = updates.map((update) => update.targetId);

  return {
    resultPath: RESULT_PATH,
    status: resultExists
      ? blockingReasons.length === 0
        ? "candidate_ready_for_dryrun_guard_regeneration"
        : "blocked_mapping_result_not_ready"
      : "blocked_missing_mapping_result",
    resultExists,
    resultStatus: result?.status || "missing",
    resultVersion: result?.version || "missing",
    reviewVersion: result?.reviewVersion || "missing",
    canUpdateDryRunReports: result?.canUpdateDryRunReports === true,
    canCloseMappingBlocker: result?.canCloseMappingBlocker === true && blockingReasons.length === 0,
    mappedRows: result?.mappingSummary?.mappedRows || 0,
    requiredAnonymousCount: 20,
    missingAnonymousIds: result?.mappingSummary?.missingAnonymousIds || [],
    duplicateAnonymousIds: result?.mappingSummary?.duplicateAnonymousIds || [],
    acceptedFlowIds,
    acceptedReportUpdateCount: updates.length,
    blockingReasons,
  };
}

function buildUpdatePlan({ reportUpdates, canRegenerateDryRunGuard }) {
  const candidateUpdates = reportUpdates.map((update) => ({
    targetId: update.targetId,
    type: update.type,
    requiredForDryRun: update.requiredForDryRun === true,
    status: update.status,
    requiredEvidenceKeys: update.requiredEvidenceKeys || [],
    candidateEvidenceRef: update.candidateEvidenceRef,
    outputRefs: update.outputRefs || [],
    recordOnly: update.recordOnly || [],
  }));

  return {
    canApplyAutomatically: false,
    requiresOwnerReportWriteback: canRegenerateDryRunGuard,
    nextGuardCommand: "node tools/release/m17-dryrun-readiness-guard.mjs",
    updateGroups: canRegenerateDryRunGuard
      ? [
          {
            requirementId: "ops_m17_mapping_review",
            reportPaths: [DRYRUN_REPORT_PATH, COMMAND_CENTER_PATH],
            candidateUpdates,
            requiredOwnerAction:
              "Owner must update the redacted Dry Run report and command center with accepted evidence ids and conclusions; do not write private mapping tables or contact data.",
          },
        ]
      : [],
  };
}

function buildSummary({
  resultExists,
  result,
  reportUpdates,
  blockingReasons,
  canRegenerateDryRunGuard,
}) {
  return {
    resultPresent: resultExists,
    resultStatus: result?.status || "missing",
    acceptedReportUpdateCount: reportUpdates.length,
    blockedReasonCount: blockingReasons.length,
    canRegenerateDryRunGuard,
    canInviteDryRun: false,
    canExpand100Plus: false,
    stillNoGo: true,
  };
}

export async function buildM17OpsClosureReadiness({
  repoRoot = repoRootDefault,
  mappingResultOverride,
} = {}) {
  const contract = await readJson(repoRoot, CONTRACT_PATH);
  const guard = await readJson(repoRoot, GUARD_PATH);
  const resultRead = mappingResultOverride
    ? { exists: true, value: mappingResultOverride }
    : await readOptionalJson(repoRoot, RESULT_PATH);
  const result = resultRead.value;
  const blockingReasons = resultBlockingReasons({
    resultExists: resultRead.exists,
    result,
  });
  const canRegenerateDryRunGuard = canRegenerateGuard(
    resultRead.exists,
    result,
    blockingReasons,
  );
  const reportUpdates = canRegenerateDryRunGuard
    ? acceptedReportUpdates(result)
    : [];
  const summary = buildSummary({
    resultExists: resultRead.exists,
    result,
    reportUpdates,
    blockingReasons,
    canRegenerateDryRunGuard,
  });

  return {
    version: "m17-ops-closure-readiness-20260520",
    project: contract.project,
    generatedAt: "2026-05-20T08:30:00.000+08:00",
    status: statusFromState({
      resultExists: resultRead.exists,
      canRegenerateDryRunGuard,
    }),
    owner: "A",
    policy: {
      redactedReadinessOnly: true,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      rawContactCommitted: false,
      rawEvidenceCommitted: false,
      rawFeishuUrlCommitted: false,
      noFullGrayFromMappingIntake: true,
    },
    generatedFrom: [
      CONTRACT_PATH,
      RESULT_PATH,
      GUARD_PATH,
      DRYRUN_REPORT_PATH,
      COMMAND_CENTER_PATH,
    ],
    sourceContract: {
      version: contract.version,
      status: contract.status,
      acceptedReviewVersion: contract.acceptedReviewVersion,
      requiredAnonymousCount: contract.requiredAnonymousIds.length,
      flowTargetIds: contract.flowTargets.map((target) => target.targetId),
    },
    dryRunGuard: {
      version: guard.version,
      status: guard.status,
      canInviteDryRun: guard.canInviteDryRun,
      canExpand100Plus: guard.canExpand100Plus,
      openBlockerIds: guard.openBlockerIds,
      decisions: guard.decisions,
    },
    privateInputBoundary: {
      requiredSource: "private M17 mapping source outside the repository",
      allowedRecordOnly: [
        "anonymous evidence id",
        "20/20 row count summary",
        "ops smoke record id",
        "evidence directory permission conclusion",
        "owner conclusion",
        "gate status",
      ],
      doNotRecord: [
        "phone number",
        "private mapping table",
        "private contact fields",
        "raw evidence file",
        "screenshot or recording",
        "local evidence path",
        "raw platform payload",
      ],
    },
    summary,
    mappingResult: buildMappingResult({
      resultExists: resultRead.exists,
      result,
      blockingReasons,
    }),
    updatePlan: buildUpdatePlan({
      reportUpdates,
      canRegenerateDryRunGuard,
    }),
    nextCommands: [
      "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
      "node tools/release/m17-ops-closure-readiness.mjs --print",
      "node tools/release/m17-dryrun-readiness-guard.mjs",
      "node tools/release/v1-launch-completion-audit.mjs --print",
    ],
  };
}

async function writeReadiness(repoRoot, outputPath = OUTPUT_PATH) {
  const readiness = await buildM17OpsClosureReadiness({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(readiness, null, 2)}\n`);

  return readiness;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const print = process.argv.includes("--print");
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : OUTPUT_PATH;
  const readiness = print
    ? await buildM17OpsClosureReadiness({ repoRoot: repoRootDefault })
    : await writeReadiness(repoRootDefault, outputPath);

  process.stdout.write(`${JSON.stringify(readiness, null, 2)}\n`);
}
