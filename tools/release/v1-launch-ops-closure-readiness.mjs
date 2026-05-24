#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-ops-closure-readiness.json";
const TELEMETRY_INDEX_PATH =
  "ops/release/w3-02-telemetry-live-evidence-index.json";
const STAGING_INDEX_PATH =
  "ops/release/w3-04-staging-load-evidence-index.json";
const PLATFORM_INDEX_PATH = "ops/release/w4-02-platform-evidence-index.json";
const TELEMETRY_RESULT_PATH =
  "ops/release/w3-02-telemetry-live-review-intake-result.json";
const STAGING_RESULT_PATH =
  "ops/release/w3-04-staging-load-review-intake-result.json";
const PLATFORM_RESULT_PATH =
  "ops/release/w4-02-platform-evidence-review-intake-result.json";

const REQUIREMENTS = [
  {
    requirementId: "telemetry_live",
    taskId: "W3-02",
    label: "Telemetry live persistence and privacy evidence",
    owner: "观测负责人",
    evidenceIndexPath: TELEMETRY_INDEX_PATH,
    resultPath: TELEMETRY_RESULT_PATH,
    indexItemsField: "liveRequirements",
    closeFlag: "canCloseTelemetryLiveGate",
    candidateSourceField: "indexUpdates",
    nextCommand:
      "node tools/release/w3-02-telemetry-live-review-intake.mjs --validate ops/release/w3-02-telemetry-live-review-intake-report.json --output ops/release/w3-02-telemetry-live-review-intake-result.json",
    recordOnly: [
      "evidence id",
      "sanitized request id or event name",
      "environment or WDT profile",
      "redaction conclusion",
      "retention or export conclusion",
      "owner conclusion",
    ],
    doNotRecord: [
      "raw telemetry payload",
      "raw payload",
      "private identifiers",
      "credential values",
      "database export",
      "stack trace",
      "contact fields",
      "raw screenshot or recording",
      "local evidence path",
    ],
  },
  {
    requirementId: "staging_load_test",
    taskId: "W3-04",
    label: "Staging load evidence",
    owner: "压测负责人",
    evidenceIndexPath: STAGING_INDEX_PATH,
    resultPath: STAGING_RESULT_PATH,
    indexItemsField: "liveRequirements",
    closeFlag: "canCloseStagingLoadGate",
    candidateSourceField: "indexUpdates",
    nextCommand:
      "node tools/release/w3-04-staging-load-review-intake.mjs --validate ops/release/w3-04-staging-load-review-intake-report.json --output ops/release/w3-04-staging-load-review-intake-result.json",
    recordOnly: [
      "evidence id",
      "staging environment or run id",
      "sanitized request-id summary",
      "aggregate metric summary",
      "rollback or cleanup conclusion",
      "owner conclusion",
    ],
    doNotRecord: [
      "raw load metrics",
      "raw metrics",
      "credential values",
      "raw datastore dump",
      "personal identifiers",
      "full console screenshot",
      "database export",
      "raw screenshot or recording",
      "local evidence path",
    ],
  },
  {
    requirementId: "required_platform_flows",
    taskId: "W4-02",
    label: "Required platform flows",
    owner: "社交传播负责人",
    evidenceIndexPath: PLATFORM_INDEX_PATH,
    resultPath: PLATFORM_RESULT_PATH,
    indexItemsField: "flows",
    closeFlag: "canCloseRequiredProductionFlows",
    candidateSourceField: "indexUpdates",
    onlyRequiredForProduction: true,
    nextCommand:
      "node tools/release/w4-02-platform-evidence-review-intake.mjs --validate ops/release/w4-02-platform-evidence-review-intake-report.json --output ops/release/w4-02-platform-evidence-review-intake-result.json",
    recordOnly: [
      "evidence id",
      "platform type",
      "viewport or environment",
      "remote switch state",
      "sanitized requestId or result",
      "owner conclusion",
    ],
    doNotRecord: [
      "raw platform payload",
      "raw screenshots or recordings",
      "private contact fields",
      "provider credentials",
      "session key",
      "encryptedData",
      "iv",
      "openGId",
      "cloud file url",
      "local absolute evidence path",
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

function indexStatus(index) {
  if (index.status) {
    return index.status;
  }

  const items = index.liveRequirements || index.flows || [];
  const hasBlocked = items.some((item) => item.status === "blocked");
  const hasNeedsReview = items.some((item) => item.status === "needs_review");
  const hasPassLocal = items.some((item) => item.status === "pass_local");

  if (hasBlocked) {
    return "blocked";
  }

  if (hasNeedsReview) {
    return "needs_review";
  }

  if (hasPassLocal) {
    return "pass_local";
  }

  return "pass";
}

function indexedItems(requirement, index) {
  const items = index[requirement.indexItemsField] || [];

  if (requirement.onlyRequiredForProduction) {
    return items.filter((item) => item.requiredForProduction === true);
  }

  return items;
}

function openItemIds(requirement, index) {
  return indexedItems(requirement, index)
    .filter((item) => item.status !== "pass")
    .map((item) => item.id);
}

function evidenceIndexSummary(requirement, index) {
  const itemIds = openItemIds(requirement, index);

  return {
    path: requirement.evidenceIndexPath,
    currentStatus: indexStatus(index),
    productionStatus: index.productionStatus || indexStatus(index),
    openItemCount: itemIds.length,
    openItemIds: itemIds,
  };
}

function resultCanUpdate(result) {
  return result?.canUpdateEvidenceIndex === true;
}

function resultIsAccepted(result) {
  return result?.status === "accepted_for_owner_review" ||
    result?.status === "accepted_partial_for_owner_review";
}

function resultClosesRequirement(requirement, result) {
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

function resultStatus({
  resultExists,
  result,
  canCloseRequirement,
  candidateUpdateCount,
}) {
  if (!resultExists) {
    return "blocked_missing_intake_result";
  }

  if (resultCanUpdate(result) !== true) {
    return "blocked_intake_result_not_accepted";
  }

  if (!canCloseRequirement) {
    return "blocked_partial_owner_result";
  }

  if (candidateUpdateCount === 0) {
    return "blocked_no_candidate_index_updates";
  }

  return "candidate_ready_for_evidence_index_update";
}

function buildRequirementReadiness({ requirement, index, resultRead }) {
  const result = resultRead.value;
  const updates = candidateUpdates(result, requirement.candidateSourceField);
  const canCloseRequirement = resultClosesRequirement(requirement, result);
  const evidenceIndex = evidenceIndexSummary(requirement, index);
  const status = resultStatus({
    resultExists: resultRead.exists,
    result,
    canCloseRequirement,
    candidateUpdateCount: updates.length,
  });

  return {
    requirementId: requirement.requirementId,
    taskId: requirement.taskId,
    label: requirement.label,
    owner: requirement.owner,
    status,
    resultPath: requirement.resultPath,
    resultExists: resultRead.exists,
    resultStatus: result?.status || "missing",
    canUpdateEvidenceIndex: resultCanUpdate(result),
    canCloseRequirement,
    candidateEvidenceUpdateCount: updates.length,
    evidenceIndex,
    openItemIds: evidenceIndex.openItemIds,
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
    blockingReasons: resultRead.exists
      ? result?.blockingReasons || []
      : [`missing owner review intake result: ${requirement.resultPath}`],
    nextCommand: requirement.nextCommand,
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
      openItemIds: requirement.openItemIds,
      candidateUpdates: requirement.candidateUpdates,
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
  const missingResultCount = requirements.filter(
    (requirement) => requirement.resultExists === false,
  ).length;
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
  const candidateEvidenceUpdateCount = requirements.reduce(
    (total, requirement) => total + requirement.candidateEvidenceUpdateCount,
    0,
  );

  return {
    requirementCount: requirements.length,
    missingResultCount,
    acceptedRequirementCount: candidateRequirementIds.length,
    candidateEvidenceUpdateCount,
    blockedRequirementIds,
    candidateRequirementIds,
    canUpdateEvidenceIndexes:
      requirements.length > 0 &&
      requirements.every(
        (requirement) =>
          requirement.status === "candidate_ready_for_evidence_index_update",
      ),
    canCloseOpsEvidenceRequirements: false,
    stillNoGo: true,
  };
}

function statusFromSummary(summary) {
  if (summary.missingResultCount > 0) {
    return "blocked_missing_ops_results";
  }

  if (summary.canUpdateEvidenceIndexes) {
    return "candidate_ops_results_ready";
  }

  return "blocked_ops_results_not_ready";
}

function readOverride(resultOverrides, requirementId, fallback) {
  const value = resultOverrides?.[requirementId];

  if (value === undefined) {
    return fallback;
  }

  return {
    exists: value !== null,
    value,
  };
}

export async function buildV1LaunchOpsClosureReadiness({
  repoRoot = repoRootDefault,
  resultOverrides = {},
} = {}) {
  const indexes = {
    telemetry_live: await readJson(repoRoot, TELEMETRY_INDEX_PATH),
    staging_load_test: await readJson(repoRoot, STAGING_INDEX_PATH),
    required_platform_flows: await readJson(repoRoot, PLATFORM_INDEX_PATH),
  };
  const requirements = [];

  for (const requirement of REQUIREMENTS) {
    const resultRead = readOverride(
      resultOverrides,
      requirement.requirementId,
      await readOptionalJson(repoRoot, requirement.resultPath),
    );

    requirements.push(
      buildRequirementReadiness({
        requirement,
        index: indexes[requirement.requirementId],
        resultRead,
      }),
    );
  }

  const summary = buildSummary(requirements);

  return {
    version: "v1-launch-ops-closure-readiness-20260520",
    project: indexes.telemetry_live.project,
    releaseDate: indexes.telemetry_live.releaseDate,
    generatedAt: "2026-05-20T12:00:00.000+08:00",
    status: statusFromSummary(summary),
    owner: "观测负责人/压测负责人/社交传播负责人",
    policy: {
      redactedReadinessOnly: true,
      rawEvidenceCommitted: false,
      rawPayloadCommitted: false,
      rawMetricsCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      canApplyAutomatically: false,
      stillNoGoUntilEvidenceIndexesUpdated: true,
    },
    generatedFrom: [
      TELEMETRY_INDEX_PATH,
      STAGING_INDEX_PATH,
      PLATFORM_INDEX_PATH,
      TELEMETRY_RESULT_PATH,
      STAGING_RESULT_PATH,
      PLATFORM_RESULT_PATH,
    ],
    summary,
    requirements,
    updatePlan: buildUpdatePlan(requirements),
    nextCommands: [
      ...REQUIREMENTS.map((requirement) => requirement.nextCommand),
      "node tools/release/v1-launch-ops-closure-readiness.mjs --print",
      "node tools/release/v1-launch-completion-audit.mjs --print",
    ],
  };
}

async function writeReadiness(repoRoot, outputPath = OUTPUT_PATH) {
  const readiness = await buildV1LaunchOpsClosureReadiness({ repoRoot });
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
    ? await buildV1LaunchOpsClosureReadiness({ repoRoot: repoRootDefault })
    : await writeReadiness(repoRootDefault, outputPath);

  process.stdout.write(`${JSON.stringify(readiness, null, 2)}\n`);
}
