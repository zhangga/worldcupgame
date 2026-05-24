#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REVIEW_VERSION =
  "w4-02-release-owner-downgrade-report-20260520";

const CONTRACT_PATH =
  "ops/release/w4-02-release-owner-downgrade-intake-contract.json";
const RESULT_PATH =
  "ops/release/w4-02-release-owner-downgrade-intake-result.json";
const REVIEW_REPORT_PATH =
  "ops/release/w4-02-release-owner-downgrade-intake-report.json";
const RELEASE_DECISION_GUARD_PATH =
  "ops/release/w4-02-release-decision-guard.json";
const REVIEW_SNAPSHOT_PATH = "ops/release/w4-02-review-snapshot.json";
const READINESS_SUMMARY_PATH = "ops/release/w4-02-readiness-summary.json";

const OWNER_REVIEW_CHECKLIST = [
  "target id",
  "target type",
  "release owner decision",
  "rationale",
  "compensating controls",
  "rollback plan",
  "expiry",
  "user impact acceptance",
];

const RAW_CONTENT_PATTERNS = [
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
const TEMPLATE_PLACEHOLDER_PATTERNS = [/<[^>]+>/];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function parseTimestamp(value) {
  const timestamp = Date.parse(value || "");

  return Number.isFinite(timestamp) ? timestamp : null;
}

function productionItemTargets(guard) {
  return (guard.requiredOpenItemIds || []).map((targetId) => ({
    targetId,
    targetType: "production_required_item",
    currentStatus: "open",
    requiredForProduction: true,
    sourceRef: REVIEW_SNAPSHOT_PATH,
    blockingReason:
      (guard.blockingReasons || []).find((reason) => reason.includes(targetId)) || "",
  }));
}

function productionEvidenceIndexTargets(guard) {
  return (guard.evidenceIndexGuard?.openIndexPaths || []).map((targetId) => ({
    targetId,
    targetType: "production_evidence_index",
    currentStatus: guard.evidenceIndexGuard?.status || "open",
    requiredForProduction: true,
    sourceRef: READINESS_SUMMARY_PATH,
    blockingReason:
      (guard.blockingReasons || []).find((reason) =>
        reason.startsWith(`production evidence index ${targetId} remains`),
      ) || "",
  }));
}

function buildDowngradeTargets(guard) {
  return [...productionItemTargets(guard), ...productionEvidenceIndexTargets(guard)];
}

export async function buildW402ReleaseOwnerDowngradeIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const guard = await readJson(repoRoot, RELEASE_DECISION_GUARD_PATH);
  const downgradeTargets = buildDowngradeTargets(guard);

  return {
    version: "w4-02-release-owner-downgrade-intake-contract-20260520",
    project: guard.project,
    releaseDate: guard.releaseDate,
    taskId: "W4-02",
    status: "awaiting_release_owner_downgrade_review",
    acceptedReviewVersion: ACCEPTED_REVIEW_VERSION,
    expectedReviewPaths: [REVIEW_REPORT_PATH],
    requiredTargetIds: downgradeTargets.map((target) => target.targetId),
    downgradeTargets,
    validationRules: [
      "review.version must match acceptedReviewVersion",
      "review must include every currently blocking production item and production evidence index before downgrade path can satisfy release guard",
      "each downgrade target must use decision=downgrade_accepted before it can satisfy release guard",
      "each downgrade target must include rationale, compensating controls, rollback plan, expiry, user impact acceptance, and rawEvidenceCommitted=false",
      "each downgrade target expiry must be after the redacted review reviewedAt timestamp",
      "review.templateOnly must not be true and review.status must not be draft_template_not_evidence",
      "review text must not contain unresolved template placeholders such as <redacted ...> values",
      "review text must not contain raw screenshots, local evidence paths, raw platform payloads, private identifiers, credentials, raw login credential values, private mapping data, or banned compliance terms",
    ],
    releaseGateRefs: {
      releaseDecisionGuardPath: RELEASE_DECISION_GUARD_PATH,
      reviewSnapshotPath: REVIEW_SNAPSHOT_PATH,
      readinessSummaryPath: READINESS_SUMMARY_PATH,
      rawEvidenceCommitted: false,
      redactedReviewOnly: true,
    },
    ownerReviewChecklist: OWNER_REVIEW_CHECKLIST,
    generatedFrom: [RELEASE_DECISION_GUARD_PATH],
  };
}

function reviewHasUnsafeContent(review) {
  return RAW_CONTENT_PATTERNS.some((pattern) => pattern.test(JSON.stringify(review)));
}

function reviewHasTemplatePlaceholders(review) {
  return TEMPLATE_PLACEHOLDER_PATTERNS.some((pattern) =>
    pattern.test(JSON.stringify(review)),
  );
}

function targetById(contract) {
  return new Map(contract.downgradeTargets.map((target) => [target.targetId, target]));
}

function downgradeById(review) {
  return new Map(
    (review.targetDowngrades || []).map((downgrade) => [
      downgrade.targetId,
      downgrade,
    ]),
  );
}

function expiryIsAfterReview(review, downgrade) {
  const reviewedAt = parseTimestamp(review?.reviewedAt);
  const expiryAt = parseTimestamp(downgrade?.expiryAt);

  return reviewedAt !== null && expiryAt !== null && expiryAt > reviewedAt;
}

function acceptedDowngradeReady(target, downgrade, review) {
  return (
    downgrade &&
    downgrade.targetType === target.targetType &&
    downgrade.decision === "downgrade_accepted" &&
    typeof downgrade.rationale === "string" &&
    downgrade.rationale.trim().length >= 24 &&
    Array.isArray(downgrade.compensatingControls) &&
    downgrade.compensatingControls.length > 0 &&
    typeof downgrade.rollbackPlan === "string" &&
    downgrade.rollbackPlan.trim().length >= 24 &&
    typeof downgrade.expiryAt === "string" &&
    downgrade.expiryAt.length > 0 &&
    expiryIsAfterReview(review, downgrade) &&
    downgrade.userImpactAccepted === true &&
    downgrade.rawEvidenceCommitted === false
  );
}

function findBlockingReasons({ review, contract }) {
  const reasons = [];
  const contractTargetsById = targetById(contract);
  const reviewDowngradesById = downgradeById(review);

  if (review.version !== contract.acceptedReviewVersion) {
    reasons.push(`unexpected review version: ${review.version || "missing"}`);
  }

  if (review.rawEvidenceCommitted !== false) {
    reasons.push("raw evidence committed flag is not false");
  }

  if (review.templateOnly === true || review.status === "draft_template_not_evidence") {
    reasons.push("review is a template skeleton, not release owner evidence");
  }

  if (reviewHasTemplatePlaceholders(review)) {
    reasons.push("review contains unresolved template placeholders");
  }

  if (!Array.isArray(review.targetDowngrades)) {
    reasons.push("targetDowngrades is missing");
  }

  if (parseTimestamp(review.reviewedAt) === null) {
    reasons.push("reviewedAt is missing or invalid");
  }

  for (const downgrade of review.targetDowngrades || []) {
    if (!contractTargetsById.has(downgrade.targetId)) {
      reasons.push(`unknown downgrade target: ${downgrade.targetId || "missing"}`);
    }
  }

  for (const target of contract.downgradeTargets) {
    const downgrade = reviewDowngradesById.get(target.targetId);

    if (!downgrade) {
      reasons.push(`missing downgrade target: ${target.targetId}`);
      continue;
    }

    if (downgrade.targetType !== target.targetType) {
      reasons.push(`target ${target.targetId} type is not ${target.targetType}`);
    }

    if (downgrade.decision !== "downgrade_accepted") {
      reasons.push(`target ${target.targetId} decision is not downgrade_accepted`);
    }

    if (
      typeof downgrade.rationale !== "string" ||
      downgrade.rationale.trim().length < 24
    ) {
      reasons.push(`target ${target.targetId} rationale is missing`);
    }

    if (
      !Array.isArray(downgrade.compensatingControls) ||
      downgrade.compensatingControls.length === 0
    ) {
      reasons.push(`target ${target.targetId} compensating controls are missing`);
    }

    if (
      typeof downgrade.rollbackPlan !== "string" ||
      downgrade.rollbackPlan.trim().length < 24
    ) {
      reasons.push(`target ${target.targetId} rollback plan is missing`);
    }

    if (typeof downgrade.expiryAt !== "string" || downgrade.expiryAt.length === 0) {
      reasons.push(`target ${target.targetId} expiry is missing`);
    } else if (!expiryIsAfterReview(review, downgrade)) {
      reasons.push(`target ${target.targetId} expiry is not after review time`);
    }

    if (downgrade.userImpactAccepted !== true) {
      reasons.push(`target ${target.targetId} user impact acceptance is missing`);
    }

    if (downgrade.rawEvidenceCommitted !== false) {
      reasons.push(
        `target ${target.targetId} raw evidence committed flag is not false`,
      );
    }
  }

  if (reviewHasUnsafeContent(review)) {
    reasons.push(
      "review contains raw evidence, private identifiers, credentials, or banned compliance terms",
    );
  }

  return unique(reasons);
}

function reviewIsStructurallyUsable(review, contract, blockingReasons) {
  const fatalReasonPrefixes = [
    "review is a template skeleton",
    "review contains unresolved template placeholders",
    "review contains raw evidence",
    "unknown downgrade target:",
  ];

  if (review.version !== contract.acceptedReviewVersion) {
    return false;
  }

  if (review.rawEvidenceCommitted !== false) {
    return false;
  }

  if (!Array.isArray(review.targetDowngrades)) {
    return false;
  }

  return !blockingReasons.some((reason) =>
    fatalReasonPrefixes.some((prefix) => reason.startsWith(prefix)),
  );
}

function buildDowngradeUpdates({
  contract,
  review,
  reviewPath,
  canUpdateReleaseArtifacts,
}) {
  const reviewDowngradesById = downgradeById(review);
  const evidenceId = path.basename(
    reviewPath || "w4-02-release-owner-downgrade-intake-report",
    ".json",
  );

  return contract.downgradeTargets.map((target) => {
    const downgrade = reviewDowngradesById.get(target.targetId);
    const ready =
      canUpdateReleaseArtifacts &&
      acceptedDowngradeReady(target, downgrade, review);

    return {
      targetId: target.targetId,
      targetType: target.targetType,
      requiredForProduction: target.requiredForProduction,
      status: ready ? "candidate_downgrade_accepted" : "candidate_downgrade_needs_work",
      sourceRef: target.sourceRef,
      expiryAt: downgrade?.expiryAt || "",
      candidateEvidenceRef: {
        id: evidenceId,
        sourceType: "release_owner_signoff",
        ref: reviewPath,
        result: canUpdateReleaseArtifacts
          ? "redacted release owner downgrade review accepted for owner review"
          : "release owner downgrade review intake blocked",
      },
      recordOnly: OWNER_REVIEW_CHECKLIST,
    };
  });
}

export function validateW402ReleaseOwnerDowngradeReview({
  review,
  reviewPath,
  contract,
}) {
  const blockingReasons = findBlockingReasons({ review, contract });
  const canUpdateReleaseArtifacts = reviewIsStructurallyUsable(
    review,
    contract,
    blockingReasons,
  );
  const reviewDowngradesById = downgradeById(review);
  const missingTargetIds = contract.downgradeTargets
    .filter((target) => !reviewDowngradesById.has(target.targetId))
    .map((target) => target.targetId);
  const acceptedTargetIds = contract.downgradeTargets
    .filter((target) =>
      acceptedDowngradeReady(target, reviewDowngradesById.get(target.targetId), review),
    )
    .map((target) => target.targetId);
  const earliestExpiryAt =
    contract.downgradeTargets
      .map((target) => reviewDowngradesById.get(target.targetId))
      .filter((downgrade) => downgrade && acceptedTargetIds.includes(downgrade.targetId))
      .map((downgrade) => downgrade.expiryAt)
      .sort((left, right) => parseTimestamp(left) - parseTimestamp(right))[0] || "";
  const canSatisfyReleaseGuardDowngradePath =
    canUpdateReleaseArtifacts &&
    missingTargetIds.length === 0 &&
    acceptedTargetIds.length === contract.downgradeTargets.length;

  return {
    version: "w4-02-release-owner-downgrade-intake-result-20260520",
    taskId: "W4-02",
    reviewPath,
    reviewVersion: review.version || "missing",
    status: canSatisfyReleaseGuardDowngradePath
      ? "accepted_for_release_owner_review"
      : canUpdateReleaseArtifacts
        ? "accepted_partial_for_release_owner_review"
        : "blocked_unsafe_downgrade_record",
    canUpdateReleaseArtifacts,
    canSatisfyReleaseGuardDowngradePath,
    downgradeSummary: {
      targetCount: contract.downgradeTargets.length,
      reviewedTargetCount: Array.isArray(review.targetDowngrades)
        ? review.targetDowngrades.length
        : 0,
      acceptedTargetIds,
      missingTargetIds,
      earliestExpiryAt,
    },
    missingTargetIds,
    blockingReasons,
    downgradeUpdates: buildDowngradeUpdates({
      contract,
      review,
      reviewPath,
      canUpdateReleaseArtifacts,
    }),
    ownerReviewChecklist: contract.ownerReviewChecklist,
    releaseGateRefs: contract.releaseGateRefs,
  };
}

async function writeContract(repoRoot, outputPath = CONTRACT_PATH) {
  const contract = await buildW402ReleaseOwnerDowngradeIntakeContract({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function validateReviewFromCli(repoRoot, reviewPath, outputPath) {
  const contract = await buildW402ReleaseOwnerDowngradeIntakeContract({ repoRoot });
  const review = JSON.parse(await readFile(reviewPath, "utf8"));
  const result = validateW402ReleaseOwnerDowngradeReview({
    review,
    reviewPath,
    contract,
  });
  const serialized = `${JSON.stringify(result, null, 2)}\n`;

  if (outputPath) {
    await mkdir(path.dirname(outputPath), { recursive: true });
    await writeFile(outputPath, serialized);
  } else {
    process.stdout.write(serialized);
  }

  if (result.canUpdateReleaseArtifacts !== true) {
    process.exitCode = 2;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const validateFlagIndex = process.argv.indexOf("--validate");
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : undefined;

  if (validateFlagIndex >= 0) {
    const reviewPath = process.argv[validateFlagIndex + 1];

    if (!reviewPath || reviewPath.startsWith("--")) {
      throw new Error("--validate requires a release owner downgrade report path");
    }

    await validateReviewFromCli(repoRootDefault, reviewPath, outputPath);
  } else {
    await writeContract(repoRootDefault, outputPath || CONTRACT_PATH);
  }
}
