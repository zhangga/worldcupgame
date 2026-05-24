#!/usr/bin/env node

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const GUARD_PATH = "ops/release/w4-02-release-decision-guard.json";
const RC_CHECKLIST_PATH = "ops/release/w4-02-rc-checklist.json";
const READINESS_SUMMARY_PATH = "ops/release/w4-02-readiness-summary.json";
const REVIEW_SNAPSHOT_PATH = "ops/release/w4-02-review-snapshot.json";
const RELEASE_SAFETY_SCAN_PATH =
  "ops/release/v1-launch-release-safety-scan.json";
const BLOCKING_INPUT_REQUEST_FRESHNESS_PATH =
  "ops/release/v1-launch-blocking-input-request-pack-freshness.json";
const OWNER_COMMAND_INTEGRITY_PATH =
  "ops/release/v1-launch-owner-command-integrity.json";
const M17_DRYRUN_GUARD_PATH =
  "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json";
const RELEASE_OWNER_DOWNGRADE_RESULT_PATH =
  "ops/release/w4-02-release-owner-downgrade-intake-result.json";
const ACCEPTED_DOWNGRADE_RESULT_VERSION =
  "w4-02-release-owner-downgrade-intake-result-20260520";
const ACCEPTED_DOWNGRADE_REVIEW_VERSION =
  "w4-02-release-owner-downgrade-report-20260520";
const DOWNGRADE_RESULT_TEMPLATE_PLACEHOLDER_PATTERNS = [/<[^>]+>/];
const DOWNGRADE_RESULT_UNSAFE_CONTENT_PATTERNS = [
  /ops\/playtest\/.*\/evidence\//i,
  /(?:^|["'\s])\/(?:Users|private|var|tmp)\//i,
  /sid=/i,
  /API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|session_key|session key|openid|unionid/i,
  /encryptedData|openGId|cloud file urls?|cloud:\/\//i,
  /phone|mobile|1[3-9][0-9]{9}/i,
  /raw CloudBase payload|raw request payload|database export|raw datastore dump|full console screenshot/i,
  /personal identifiers|raw user data|session material|private mapping table/i,
  /FIFA|World Cup|投注|下注|博彩/i,
];

function readJson(repoRoot, relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

function readJsonIfExists(repoRoot, relativePath) {
  try {
    return readJson(repoRoot, relativePath);
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

function unique(items) {
  return [
    ...new Set(
      items.filter((item) => typeof item === "string" && item.length > 0),
    ),
  ];
}

function countByStatus(items) {
  return items.reduce(
    (counts, item) => {
      counts[item.status] = (counts[item.status] || 0) + 1;
      return counts;
    },
    {
      blocked: 0,
      needs_review: 0,
      pass_local: 0,
    },
  );
}

function itemIsProductionOpen(item) {
  return item.requiredForProduction === true && item.status !== "pass";
}

function itemBlocksGo(item, releaseOwnerDowngradeGuard) {
  return !releaseOwnerDowngradeGuard.acceptedProductionItemIds.includes(item.id);
}

function blockingReasonForItem(item) {
  const outputRef =
    item.sourcePath && item.sourcePath !== RC_CHECKLIST_PATH
      ? item.sourcePath
      : item.outputRefs?.[1] || item.outputRefs?.[0] || item.sourcePath;
  const remoteSwitch = item.remoteSwitch ? ` via ${item.remoteSwitch}` : "";

  return `${item.id} remains ${item.status}${remoteSwitch}; update ${outputRef} or record release-owner downgrade before go`;
}

function rawProductionEvidenceIndexBlockers(readinessSummary) {
  return (readinessSummary.evidenceIndexes || []).filter(
    (index) =>
      index.blocksProduction === true && Number(index.openItemCount || 0) > 0,
  );
}

function productionEvidenceIndexBlockers(
  evidenceIndexBlockers,
  releaseOwnerDowngradeGuard,
) {
  return evidenceIndexBlockers.filter(
    (index) =>
      !releaseOwnerDowngradeGuard.acceptedProductionEvidenceIndexPaths.includes(
        index.path,
      ),
  );
}

function summarizeEvidenceIndexGuard(evidenceIndexBlockers) {
  return {
    status: evidenceIndexBlockers.length === 0 ? "pass" : "fail",
    openIndexCount: evidenceIndexBlockers.length,
    openItemCount: evidenceIndexBlockers.reduce(
      (count, index) => count + Number(index.openItemCount || 0),
      0,
    ),
    openIndexPaths: evidenceIndexBlockers.map((index) => index.path),
  };
}

function evidenceIndexBlockingReason(index) {
  const status = index.productionStatus || index.status || "open";

  return `production evidence index ${index.path} remains ${status} with ${index.openItemCount} open items; update ${index.path} or record release-owner downgrade before go`;
}

function releaseDecisionBlockingReasons({ recordedDecision, computedDecision, canChangeToGo }) {
  if (!canChangeToGo || recordedDecision.status === computedDecision.status) {
    return [];
  }

  return [
    `recorded release decision remains ${recordedDecision.status}; update ${REVIEW_SNAPSHOT_PATH} to ${computedDecision.status} after release-owner go review before production RC`,
  ];
}

function parseTimestamp(value) {
  const timestamp = Date.parse(value || "");

  return Number.isFinite(timestamp) ? timestamp : null;
}

function acceptedDowngradeUpdates(result) {
  return (result?.downgradeUpdates || []).filter(
    (update) =>
      update.requiredForProduction === true &&
      update.status === "candidate_downgrade_accepted",
  );
}

function downgradeExpiryTimestamps(result) {
  const summaryExpiry = result?.downgradeSummary?.earliestExpiryAt;
  const expiryValues =
    typeof summaryExpiry === "string" && summaryExpiry.length > 0
      ? [summaryExpiry]
      : acceptedDowngradeUpdates(result).map(
          (update) => update.expiryAt || update.expiresAt || "",
        );
  const parsed = expiryValues.map(parseTimestamp);

  if (parsed.length === 0 || parsed.some((timestamp) => timestamp === null)) {
    return [];
  }

  return parsed;
}

function earliestDowngradeExpiryAt(result) {
  const summaryExpiry = result?.downgradeSummary?.earliestExpiryAt;

  if (typeof summaryExpiry === "string" && summaryExpiry.length > 0) {
    return summaryExpiry;
  }

  return acceptedDowngradeUpdates(result)
    .map((update) => update.expiryAt || update.expiresAt || "")
    .filter((expiryAt) => expiryAt.length > 0)
    .sort((left, right) => (parseTimestamp(left) || 0) - (parseTimestamp(right) || 0))[0] || "";
}

function downgradeExpiryStatus(result, referenceAt) {
  if (!result) {
    return "not_recorded";
  }

  const referenceTimestamp = parseTimestamp(referenceAt);
  const expiryTimestamps = downgradeExpiryTimestamps(result);

  if (referenceTimestamp === null || expiryTimestamps.length === 0) {
    return "missing_or_invalid";
  }

  return Math.min(...expiryTimestamps) > referenceTimestamp ? "current" : "expired";
}

function downgradeResultHasTemplatePlaceholders(result) {
  const serializedResult = JSON.stringify(result || {});

  return DOWNGRADE_RESULT_TEMPLATE_PLACEHOLDER_PATTERNS.some((pattern) =>
    pattern.test(serializedResult),
  );
}

function downgradeResultHasUnsafeContent(result) {
  const serializedResult = JSON.stringify(result || {});

  return DOWNGRADE_RESULT_UNSAFE_CONTENT_PATTERNS.some((pattern) =>
    pattern.test(serializedResult),
  );
}

function downgradeResultIsTemplateSkeleton(result) {
  return (
    result?.templateOnly === true ||
    result?.status === "draft_template_not_evidence"
  );
}

function releaseOwnerDowngradeStructuralValidationReasons(result) {
  const reasons = [];

  if (!result) {
    return ["release-owner downgrade intake result is missing"];
  }

  if (result.version !== ACCEPTED_DOWNGRADE_RESULT_VERSION) {
    reasons.push(
      `unexpected release-owner downgrade result version: ${result.version || "missing"}`,
    );
  }

  if (result.reviewVersion !== ACCEPTED_DOWNGRADE_REVIEW_VERSION) {
    reasons.push(
      `unexpected release-owner downgrade review version: ${result.reviewVersion || "missing"}`,
    );
  }

  if (result.taskId !== "W4-02") {
    reasons.push(`unexpected release-owner downgrade taskId: ${result.taskId || "missing"}`);
  }

  if (result.status !== "accepted_for_release_owner_review") {
    reasons.push(
      `unexpected release-owner downgrade status: ${result.status || "missing"}`,
    );
  }

  if (result.canUpdateReleaseArtifacts !== true) {
    reasons.push("release-owner downgrade result cannot update release artifacts");
  }

  if (result.canSatisfyReleaseGuardDowngradePath !== true) {
    reasons.push("release-owner downgrade result cannot satisfy release guard downgrade path");
  }

  if (!Array.isArray(result.blockingReasons)) {
    reasons.push("release-owner downgrade result blockingReasons is missing");
  } else if (result.blockingReasons.length > 0) {
    reasons.push("release-owner downgrade result contains blocking reasons");
  }

  if (!Array.isArray(result.missingTargetIds)) {
    reasons.push("release-owner downgrade result missingTargetIds is missing");
  } else if (result.missingTargetIds.length > 0) {
    reasons.push("release-owner downgrade result still has missing targets");
  }

  if (result.releaseGateRefs?.rawEvidenceCommitted !== false) {
    reasons.push("release-owner downgrade result raw evidence committed flag is not false");
  }

  if (result.releaseGateRefs?.redactedReviewOnly !== true) {
    reasons.push("release-owner downgrade result redacted review flag is not true");
  }

  if (downgradeResultIsTemplateSkeleton(result)) {
    reasons.push("release-owner downgrade result is a template skeleton");
  }

  if (downgradeResultHasTemplatePlaceholders(result)) {
    reasons.push(
      "release-owner downgrade result contains unresolved template placeholders",
    );
  }

  if (downgradeResultHasUnsafeContent(result)) {
    reasons.push(
      "release-owner downgrade result contains raw evidence, private identifiers, credentials, or banned compliance terms",
    );
  }

  return reasons;
}

function releaseOwnerDowngradeResultValidationReasons(result, { referenceAt } = {}) {
  const reasons = releaseOwnerDowngradeStructuralValidationReasons(result);

  if (result && downgradeExpiryStatus(result, referenceAt) !== "current") {
    reasons.push(
      `release-owner downgrade result expiry is ${downgradeExpiryStatus(result, referenceAt)}`,
    );
  }

  return reasons;
}

function structurallyAcceptedReleaseOwnerDowngrade(result) {
  return releaseOwnerDowngradeStructuralValidationReasons(result).length === 0;
}

function acceptedReleaseOwnerDowngrade(result, { referenceAt } = {}) {
  return (
    structurallyAcceptedReleaseOwnerDowngrade(result) &&
    downgradeExpiryStatus(result, referenceAt) === "current"
  );
}

function acceptedDowngradeTargetIds(result, targetType, { referenceAt } = {}) {
  if (!acceptedReleaseOwnerDowngrade(result, { referenceAt })) {
    return [];
  }

  return unique(
    acceptedDowngradeUpdates(result)
      .filter(
        (update) =>
          update.targetType === targetType &&
          update.requiredForProduction === true,
      )
      .map((update) => update.targetId),
  );
}

function missingCurrentTargets(currentTargets, acceptedTargets) {
  return currentTargets.filter((targetId) => !acceptedTargets.includes(targetId));
}

function statusForReleaseOwnerDowngradeGuard({
  result,
  canSatisfyReleaseGuardDowngradePath,
  canSatisfyCurrentProductionBlockers,
  expiryStatus,
}) {
  if (!result) {
    return "not_recorded";
  }

  if (!canSatisfyReleaseGuardDowngradePath) {
    if (
      structurallyAcceptedReleaseOwnerDowngrade(result) &&
      expiryStatus !== "current"
    ) {
      return "expired_or_rejected";
    }

    return "stale_or_rejected";
  }

  if (
    canSatisfyReleaseGuardDowngradePath &&
    !canSatisfyCurrentProductionBlockers
  ) {
    return "accepted_partial_current_target_coverage";
  }

  return result.status || "unknown";
}

function buildReleaseOwnerDowngradeGuard(
  result,
  {
    currentProductionItemIds = [],
    currentProductionEvidenceIndexPaths = [],
    referenceAt = "",
  } = {},
) {
  const expiryStatus = downgradeExpiryStatus(result, referenceAt);
  const resultValidationReasons = releaseOwnerDowngradeResultValidationReasons(
    result,
    { referenceAt },
  );
  const acceptedProductionItemIds = acceptedDowngradeTargetIds(
    result,
    "production_required_item",
    { referenceAt },
  );
  const acceptedProductionEvidenceIndexPaths = acceptedDowngradeTargetIds(
    result,
    "production_evidence_index",
    { referenceAt },
  );
  const canSatisfyReleaseGuardDowngradePath =
    acceptedReleaseOwnerDowngrade(result, { referenceAt });
  const missingCurrentProductionItemIds = missingCurrentTargets(
    currentProductionItemIds,
    acceptedProductionItemIds,
  );
  const missingCurrentProductionEvidenceIndexPaths = missingCurrentTargets(
    currentProductionEvidenceIndexPaths,
    acceptedProductionEvidenceIndexPaths,
  );
  const canSatisfyCurrentProductionBlockers =
    canSatisfyReleaseGuardDowngradePath &&
    missingCurrentProductionItemIds.length === 0 &&
    missingCurrentProductionEvidenceIndexPaths.length === 0;

  if (!result) {
    return {
      status: statusForReleaseOwnerDowngradeGuard({
        result,
        canSatisfyReleaseGuardDowngradePath,
        canSatisfyCurrentProductionBlockers,
        expiryStatus,
      }),
      resultPresent: false,
      resultValidationReasons,
      canSatisfyReleaseGuardDowngradePath,
      canSatisfyCurrentProductionBlockers,
      acceptedProductionItemIds,
      acceptedProductionEvidenceIndexPaths,
      missingCurrentProductionItemIds,
      missingCurrentProductionEvidenceIndexPaths,
      sourceRef: RELEASE_OWNER_DOWNGRADE_RESULT_PATH,
    };
  }

  return {
    status: statusForReleaseOwnerDowngradeGuard({
      result,
      canSatisfyReleaseGuardDowngradePath,
      canSatisfyCurrentProductionBlockers,
      expiryStatus,
    }),
    resultPresent: true,
    resultValidationReasons,
    expiryStatus,
    earliestExpiryAt: earliestDowngradeExpiryAt(result),
    canSatisfyReleaseGuardDowngradePath,
    canSatisfyCurrentProductionBlockers,
    acceptedProductionItemIds,
    acceptedProductionEvidenceIndexPaths,
    missingCurrentProductionItemIds,
    missingCurrentProductionEvidenceIndexPaths,
    sourceRef: RELEASE_OWNER_DOWNGRADE_RESULT_PATH,
    reviewPath: result.reviewPath || "",
  };
}

function opsBlockingReasonForItem(item) {
  const outputRef = item.outputRefs?.[0] || item.sourcePath;

  return `${item.id} remains ${item.status}; run OPS-01 mapping review intake and update ${outputRef} before Dry Run or 100+ gray expansion`;
}

function opsDryRunBlockingReasons(dryRunGuard) {
  return (dryRunGuard.blockingReasons || []).map(
    (reason) =>
      `OPS-02 Dry Run readiness guard: ${reason}; update ${M17_DRYRUN_GUARD_PATH} before Dry Run or 100+ gray expansion`,
  );
}

function buildInvariants({
  recordedDecision,
  computedDecision,
  requiredOpenItems,
  evidenceIndexGuard,
  unresolvedP0,
  releaseSafetyScanGuard,
  blockingInputRequestFreshnessGuard,
  ownerCommandIntegrityGuard,
}) {
  return [
    {
      id: "required_items_closed_before_go",
      status: requiredOpenItems.length === 0 ? "pass" : "fail",
      openItemCount: requiredOpenItems.length,
    },
    {
      id: "production_evidence_indexes_closed_before_go",
      status: evidenceIndexGuard.status,
      openIndexCount: evidenceIndexGuard.openIndexCount,
      openItemCount: evidenceIndexGuard.openItemCount,
    },
    {
      id: "unresolved_p0_zero_before_go",
      status: unresolvedP0.length === 0 ? "pass" : "fail",
      openItemCount: unresolvedP0.length,
    },
    {
      id: "release_artifact_safety_scan_pass_before_go",
      status: releaseSafetyScanGuard.canSatisfyReleaseGuard ? "pass" : "fail",
      sourcePath: releaseSafetyScanGuard.sourcePath,
      violationCount: releaseSafetyScanGuard.violationCount,
    },
    {
      id: "blocking_input_request_freshness_pass_before_go",
      status: blockingInputRequestFreshnessGuard.canSatisfyReleaseGuard
        ? "pass"
        : "fail",
      sourcePath: blockingInputRequestFreshnessGuard.sourcePath,
      blockingReasonCount:
        blockingInputRequestFreshnessGuard.blockingReasonCount,
      noCredentialPrivateInputPolicyMatches:
        blockingInputRequestFreshnessGuard.noCredentialPrivateInputPolicyMatches,
    },
    {
      id: "owner_command_integrity_pass_before_go",
      status: ownerCommandIntegrityGuard.canSatisfyReleaseGuard
        ? "pass"
        : "fail",
      sourcePath: ownerCommandIntegrityGuard.sourcePath,
      commandCount: ownerCommandIntegrityGuard.commandCount,
      scriptMissingCount: ownerCommandIntegrityGuard.scriptMissingCount,
      unsafeCommandCount: ownerCommandIntegrityGuard.unsafeCommandCount,
      outputPathViolationCount:
        ownerCommandIntegrityGuard.outputPathViolationCount,
      validatePathViolationCount:
        ownerCommandIntegrityGuard.validatePathViolationCount,
      envAssignmentViolationCount:
        ownerCommandIntegrityGuard.envAssignmentViolationCount,
    },
    {
      id: "recorded_decision_matches_computed_no_go",
      status:
        recordedDecision.status === computedDecision.status ? "pass" : "fail",
      recordedStatus: recordedDecision.status,
      computedStatus: computedDecision.status,
    },
  ];
}

function buildReleaseSafetyScanGuard(reviewSnapshot) {
  const checkpoint = reviewSnapshot.releaseSafetyScan || {};
  const summary = checkpoint.summary || {};
  const violationCount =
    Number.isFinite(Number(summary.violationCount))
      ? Number(summary.violationCount)
      : null;
  const status = checkpoint.status || "missing";
  const sourcePath = checkpoint.sourcePath || RELEASE_SAFETY_SCAN_PATH;
  const canSatisfyReleaseGuard = status === "pass" && violationCount === 0;
  const blockingReasons = canSatisfyReleaseGuard
    ? []
    : [
        status === "missing"
          ? `release artifact safety scan is missing; run node tools/release/v1-launch-release-safety-scan.mjs --print before go`
          : `release artifact safety scan remains ${status} with violationCount=${violationCount}; run node tools/release/v1-launch-release-safety-scan.mjs --print before go`,
      ];

  return {
    status,
    sourcePath,
    violationCount,
    stillNoGo: summary.stillNoGo === true,
    canSatisfyReleaseGuard,
    blockingReasons,
  };
}

function numericOrNull(value) {
  const numberValue = Number(value);

  return Number.isFinite(numberValue) ? numberValue : null;
}

function buildBlockingInputRequestFreshnessGuard(freshness) {
  const summary = freshness?.summary || {};
  const blockingReasons = Array.isArray(freshness?.blockingReasons)
    ? freshness.blockingReasons
    : [];
  const blockingReasonCount =
    numericOrNull(summary.blockingReasonCount) ?? blockingReasons.length;
  const status = freshness?.status || "missing";
  const noCredentialPrivateInputPolicyMatches =
    summary.noCredentialPrivateInputPolicyMatches === true;
  const canSatisfyReleaseGuard =
    status === "pass" &&
    blockingReasonCount === 0 &&
    noCredentialPrivateInputPolicyMatches;

  return {
    status,
    sourcePath: BLOCKING_INPUT_REQUEST_FRESHNESS_PATH,
    requestCount: numericOrNull(summary.requestCount),
    blockingReasonCount,
    noCredentialPrivateInputPolicyMatches,
    stillNoGo: summary.stillNoGo === true || freshness?.stillNoGo === true,
    canSatisfyReleaseGuard,
    blockingReasons,
  };
}

function ownerCommandIntegrityViolationMessages(ownerCommandIntegrity) {
  return unique(
    (ownerCommandIntegrity?.violations || []).map((violation) => {
      if (typeof violation === "string") {
        return violation;
      }

      return violation?.message || "";
    }),
  );
}

function buildOwnerCommandIntegrityGuard(ownerCommandIntegrity) {
  const summary = ownerCommandIntegrity?.summary || {};
  const status = ownerCommandIntegrity?.status || "missing";
  const commandCount = numericOrNull(summary.commandCount);
  const scriptMissingCount = numericOrNull(summary.scriptMissingCount);
  const unsafeCommandCount = numericOrNull(summary.unsafeCommandCount);
  const outputPathViolationCount = numericOrNull(
    summary.outputPathViolationCount,
  );
  const validatePathViolationCount = numericOrNull(
    summary.validatePathViolationCount,
  );
  const envAssignmentViolationCount = numericOrNull(
    summary.envAssignmentViolationCount,
  );
  const canSatisfyReleaseGuard =
    status === "pass" &&
    scriptMissingCount === 0 &&
    unsafeCommandCount === 0 &&
    outputPathViolationCount === 0 &&
    validatePathViolationCount === 0 &&
    envAssignmentViolationCount === 0;
  const countSummary =
    `commandCount=${commandCount ?? "unknown"}, ` +
    `scriptMissingCount=${scriptMissingCount ?? "unknown"}, ` +
    `unsafeCommandCount=${unsafeCommandCount ?? "unknown"}, ` +
    `outputPathViolationCount=${outputPathViolationCount ?? "unknown"}, ` +
    `validatePathViolationCount=${validatePathViolationCount ?? "unknown"}, ` +
    `envAssignmentViolationCount=${envAssignmentViolationCount ?? "unknown"}`;
  const blockingReasons = canSatisfyReleaseGuard
    ? []
    : [
        status === "missing"
          ? `owner command integrity is missing; run node tools/release/v1-launch-owner-command-integrity.mjs --print before go`
          : `owner command integrity status=${status} with ${countSummary}; run node tools/release/v1-launch-owner-command-integrity.mjs --print before go`,
        ...ownerCommandIntegrityViolationMessages(ownerCommandIntegrity).map(
          (message) => `owner command integrity: ${message}`,
        ),
      ];

  return {
    status,
    sourcePath: OWNER_COMMAND_INTEGRITY_PATH,
    commandCount,
    scriptMissingCount,
    unsafeCommandCount,
    outputPathViolationCount,
    validatePathViolationCount,
    envAssignmentViolationCount,
    stillNoGo:
      summary.stillNoGo === true || ownerCommandIntegrity?.stillNoGo === true,
    canSatisfyReleaseGuard,
    blockingReasons,
  };
}

function blockingInputRequestFreshnessBlockingReasons(guard) {
  if (guard.canSatisfyReleaseGuard) {
    return [];
  }

  if (guard.status === "missing") {
    return [
      `blocking input request freshness is missing; run node tools/release/v1-launch-blocking-input-request-pack-freshness.mjs --print before go`,
    ];
  }

  return [
    `blocking input request freshness remains ${guard.status} with blockingReasonCount=${guard.blockingReasonCount}; run node tools/release/v1-launch-blocking-input-request-pack-freshness.mjs --print before go`,
    ...guard.blockingReasons.map(
      (reason) => `blocking input request freshness: ${reason}`,
    ),
  ];
}

export function buildReleaseDecisionGuard({ repoRoot = repoRootDefault } = {}) {
  const checklist = readJson(repoRoot, RC_CHECKLIST_PATH);
  const readinessSummary = readJson(repoRoot, READINESS_SUMMARY_PATH);
  const reviewSnapshot = readJson(repoRoot, REVIEW_SNAPSHOT_PATH);
  const dryRunGuard = readJson(repoRoot, M17_DRYRUN_GUARD_PATH);
  const rawRequiredOpenItems =
    reviewSnapshot.mustCloseBeforeProduction.filter(itemIsProductionOpen);
  const rawEvidenceIndexBlockers =
    rawProductionEvidenceIndexBlockers(readinessSummary);
  const releaseOwnerDowngradeGuard = buildReleaseOwnerDowngradeGuard(
    readJsonIfExists(repoRoot, RELEASE_OWNER_DOWNGRADE_RESULT_PATH),
    {
      currentProductionItemIds: rawRequiredOpenItems.map((item) => item.id),
      currentProductionEvidenceIndexPaths: rawEvidenceIndexBlockers.map(
        (index) => index.path,
      ),
      referenceAt: reviewSnapshot.reviewAt,
    },
  );
  const requiredOpenItems = rawRequiredOpenItems.filter((item) =>
    itemBlocksGo(item, releaseOwnerDowngradeGuard),
  );
  const evidenceIndexBlockers = productionEvidenceIndexBlockers(
    rawEvidenceIndexBlockers,
    releaseOwnerDowngradeGuard,
  );
  const evidenceIndexGuard = summarizeEvidenceIndexGuard(evidenceIndexBlockers);
  const parallelOpsOpenItems = (reviewSnapshot.parallelOpsFollowups || []).filter(
    (item) => item.status !== "pass",
  );
  const grayExpansionOpenItemIds = unique([
    ...parallelOpsOpenItems.map((item) => item.id),
    ...(dryRunGuard.openBlockerIds || []),
  ]);
  const grayExpansionBlockingReasons = unique([
    ...parallelOpsOpenItems.map(opsBlockingReasonForItem),
    ...opsDryRunBlockingReasons(dryRunGuard),
  ]);
  const unresolvedP0 = checklist.riskLedger?.unresolvedP0 || [];
  const releaseSafetyScanGuard = buildReleaseSafetyScanGuard(reviewSnapshot);
  const blockingInputRequestFreshnessGuard =
    buildBlockingInputRequestFreshnessGuard(
      readJsonIfExists(repoRoot, BLOCKING_INPUT_REQUEST_FRESHNESS_PATH),
    );
  const ownerCommandIntegrityGuard = buildOwnerCommandIntegrityGuard(
    readJsonIfExists(repoRoot, OWNER_COMMAND_INTEGRITY_PATH),
  );
  const canChangeToGo =
    requiredOpenItems.length === 0 &&
    evidenceIndexBlockers.length === 0 &&
    unresolvedP0.length === 0 &&
    releaseSafetyScanGuard.canSatisfyReleaseGuard &&
    blockingInputRequestFreshnessGuard.canSatisfyReleaseGuard &&
    ownerCommandIntegrityGuard.canSatisfyReleaseGuard;
  const computedDecision = {
    status: canChangeToGo ? "ready_for_release_owner_go_review" : "no_go_to_production",
    reason: canChangeToGo
      ? "all production-required items are closed or downgraded and unresolved P0 is zero"
      : "production-required items, evidence indexes, unresolved P0, release artifact safety scan, blocking input request freshness, or owner command integrity remain open; keep release decision no-go",
  };
  const recordedDecision = {
    status: reviewSnapshot.releaseDecision.status,
    reason: reviewSnapshot.releaseDecision.reason,
    source: reviewSnapshot.releaseDecision.source,
  };
  const statusMatchesComputed = recordedDecision.status === computedDecision.status;
  const canEnterProductionRc = canChangeToGo && statusMatchesComputed;
  const decisionBlockingReasons = releaseDecisionBlockingReasons({
    recordedDecision,
    computedDecision,
    canChangeToGo,
  });

  return {
    version: "w4-02-release-decision-guard-20260520",
    project: reviewSnapshot.project,
    releaseDate: reviewSnapshot.releaseDate,
    reviewedAt: reviewSnapshot.reviewAt,
    policy: {
      redactedDecisionGuardOnly: true,
      rawEvidenceCommitted: false,
      sourceOfTruth: REVIEW_SNAPSHOT_PATH,
    },
    recordedDecision,
    computedDecision,
    statusMatchesComputed,
    canChangeToGo,
    canEnterProductionRc,
    releaseSafetyScanGuard,
    blockingInputRequestFreshnessGuard,
    ownerCommandIntegrityGuard,
    releaseOwnerDowngradeGuard,
    requiredOpenItemCount: requiredOpenItems.length,
    requiredOpenStatusCounts: countByStatus(requiredOpenItems),
    requiredOpenItemIds: requiredOpenItems.map((item) => item.id),
    evidenceIndexGuard,
    blockingReasons: [
      ...requiredOpenItems.map(blockingReasonForItem),
      ...evidenceIndexBlockers.map(evidenceIndexBlockingReason),
      ...releaseSafetyScanGuard.blockingReasons,
      ...blockingInputRequestFreshnessBlockingReasons(
        blockingInputRequestFreshnessGuard,
      ),
      ...ownerCommandIntegrityGuard.blockingReasons,
      ...decisionBlockingReasons,
    ],
    grayExpansionGuard: {
      status:
        grayExpansionOpenItemIds.length === 0 && dryRunGuard.canExpand100Plus === true
          ? "ready_for_gray_expansion_review"
          : "no_go_to_full_gray",
      openItemIds: grayExpansionOpenItemIds,
      blockingReasons: grayExpansionBlockingReasons,
      canInviteDryRun: dryRunGuard.canInviteDryRun === true,
      canExpand100Plus: dryRunGuard.canExpand100Plus === true,
      sourceRefs: [M17_DRYRUN_GUARD_PATH],
    },
    invariants: buildInvariants({
      recordedDecision,
      computedDecision,
      requiredOpenItems,
      evidenceIndexGuard,
      unresolvedP0,
      releaseSafetyScanGuard,
      blockingInputRequestFreshnessGuard,
      ownerCommandIntegrityGuard,
    }),
    goDecisionRequirements: [
      "All mustCloseBeforeProduction items are pass with accepted evidence or have release-owner written downgrade.",
      "Production evidence indexes have zero blocking open items before go.",
      "Release artifact safety scan passes with violationCount=0 before go.",
      "Blocking input request pack freshness passes before go so release owner dispatch checkpoints cannot drift.",
      "Owner command integrity passes with zero missing scripts, unsafe commands, invalid output paths, invalid validate paths, and unsafe env assignments before go.",
      `Release-owner downgrade, when used, must be accepted and unexpired in ${RELEASE_OWNER_DOWNGRADE_RESULT_PATH} and still requires the recorded release decision to match the computed decision.`,
      "Unresolved P0 remains zero.",
      "Optional gray-only switches stay disabled unless their platform evidence is accepted.",
      "M17 Dry Run and 100+ gray expansion stay blocked until OPS-01 mapping review intake and OPS-02 readiness guard are accepted.",
      "Release decision is changed only after the guard recomputes canChangeToGo=true.",
    ],
    generatedFrom: [
      REVIEW_SNAPSHOT_PATH,
      RC_CHECKLIST_PATH,
      READINESS_SUMMARY_PATH,
      RELEASE_SAFETY_SCAN_PATH,
      BLOCKING_INPUT_REQUEST_FRESHNESS_PATH,
      OWNER_COMMAND_INTEGRITY_PATH,
      M17_DRYRUN_GUARD_PATH,
      RELEASE_OWNER_DOWNGRADE_RESULT_PATH,
    ],
  };
}

function writeGuard(repoRoot, outputPath = GUARD_PATH) {
  const guard = buildReleaseDecisionGuard({ repoRoot });
  const absolutePath = path.join(repoRoot, outputPath);

  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, `${JSON.stringify(guard, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : GUARD_PATH;

  writeGuard(repoRootDefault, outputPath);
}
