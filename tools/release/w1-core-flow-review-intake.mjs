#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REVIEW_VERSION =
  "w1-core-flow-manual-review-report-20260519";

const CONTRACT_PATH = "ops/release/w1-core-flow-review-intake-contract.json";
const EVIDENCE_INDEX_PATH = "ops/release/w1-core-flow-gui-evidence-index.json";
const REVIEW_REPORT_PATH = "ops/release/w1-core-flow-review-intake-report.json";
const REQUIRED_VIEWPORT = "720x1280";
const FRESH_REVIEW_NOT_BEFORE = "2026-05-22T00:00:00+08:00";
const REQUIRED_SURFACE_IDS = [
  "onboarding_first_session",
  "match_center_scan",
  "match_detail_prediction_states",
  "settlement_claim_reveal",
  "growth_upgrade_flow",
  "post_match_share_band",
];
const REQUIRED_ACCEPTANCE_CHECKS = [
  "noOverlap",
  "tapTargetsUsable",
  "productionCopyOnly",
];
const OWNER_REVIEW_CHECKLIST = [
  "evidence id",
  "platform",
  "viewport",
  "surface name",
  "acceptance result",
  "owner conclusion",
];
const RAW_CONTENT_PATTERNS = [
  /ops\/playtest\/.*\/evidence\//i,
  /(?:^|["'\s])\/(?:Users|private|var|tmp)\//i,
  /sid=/i,
  /API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|session_key|openid|unionid/i,
  /1[3-9][0-9]{9}/,
  /FIFA|World Cup|投注|下注|博彩/i,
];
const TEMPLATE_PLACEHOLDER_PATTERNS = [/<[^>]+>/];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function surfacesById(index) {
  return new Map(index.surfaces.map((surface) => [surface.id, surface]));
}

function requiredEvidenceKeysForSurface(surfaceId) {
  return [
    `fresh_cocos_720x1280_${surfaceId}`,
    `fresh_wdt_720x1280_${surfaceId}`,
    `owner_conclusion_${surfaceId}`,
  ];
}

function buildIndexTargets(index) {
  const indexSurfaces = surfacesById(index);

  return REQUIRED_SURFACE_IDS.map((surfaceId) => {
    const surface = indexSurfaces.get(surfaceId);
    const requiredEvidenceKeys = requiredEvidenceKeysForSurface(surfaceId);

    return {
      targetId: surfaceId,
      type: "surface",
      currentStatus: surface?.status || "unknown",
      surfaceName: surface?.name || surfaceId,
      requiredEvidenceKeys,
      missingEvidence: surface?.missingEvidence || requiredEvidenceKeys,
      outputRefs: unique([
        EVIDENCE_INDEX_PATH,
        ...(surface?.collectionPlaybook?.outputRefs || []),
      ]),
    };
  });
}

export async function buildW1CoreFlowReviewIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const index = await readJson(repoRoot, EVIDENCE_INDEX_PATH);
  const indexTargets = buildIndexTargets(index);

  return {
    version: "w1-core-flow-review-intake-contract-20260519",
    project: index.project,
    releaseDate: index.releaseDate,
    taskId: "W1-GUI",
    status: "awaiting_fresh_core_flow_review",
    acceptedReviewVersion: ACCEPTED_REVIEW_VERSION,
    freshReviewNotBefore: FRESH_REVIEW_NOT_BEFORE,
    requiredOrientation: "portrait",
    requiredViewport: REQUIRED_VIEWPORT,
    expectedReviewPaths: [REVIEW_REPORT_PATH],
    requiredSurfaceIds: REQUIRED_SURFACE_IDS,
    requiredEvidenceKeys: unique(
      indexTargets.flatMap((target) => target.requiredEvidenceKeys),
    ),
    requiredAcceptanceChecks: REQUIRED_ACCEPTANCE_CHECKS,
    indexTargets,
    validationRules: [
      "review.version must match acceptedReviewVersion",
      `review.reviewedAt must be on or after ${FRESH_REVIEW_NOT_BEFORE}`,
      "review must not be a templateOnly skeleton or draft_template_not_evidence record",
      "review must include every required Wave 1 GUI surface before gate closure",
      "orientation must be portrait and viewport must be 720x1280",
      "each surface needs fresh Cocos Preview, fresh WDT, and owner conclusion evidence before gate closure",
      "each required evidence ref must use the expected sourceType, result=accepted, and rawMediaCommitted=false",
      "all required acceptance checks must be true before gate closure",
      "review text must not contain unresolved template placeholders such as <redacted ...> values",
      "review text must not contain raw media paths, raw SID URLs, private identifiers, credentials, or banned compliance terms",
    ],
    releaseGateRefs: {
      evidenceIndexPath: EVIDENCE_INDEX_PATH,
      rawEvidenceCommitted: false,
      redactedReviewOnly: true,
    },
    ownerReviewChecklist: OWNER_REVIEW_CHECKLIST,
    generatedFrom: [EVIDENCE_INDEX_PATH],
  };
}

function evidenceKeys(surfaceReview) {
  return unique(
    (surfaceReview?.evidenceRefs || [])
      .map((evidence) => evidence.evidenceKey)
      .filter(Boolean),
  );
}

function evidenceByKey(surfaceReview, evidenceKey) {
  return (surfaceReview?.evidenceRefs || []).find(
    (evidence) => evidence.evidenceKey === evidenceKey,
  );
}

function expectedSourceTypeForEvidenceKey(evidenceKey) {
  if (evidenceKey.startsWith("fresh_cocos_720x1280_")) {
    return "cocos_preview";
  }

  if (evidenceKey.startsWith("fresh_wdt_720x1280_")) {
    return "wdt";
  }

  if (evidenceKey.startsWith("owner_conclusion_")) {
    return "owner_signoff";
  }

  return "";
}

function reviewSurfaceById(review, surfaceId) {
  return (review.surfaces || []).find((surface) => surface.surfaceId === surfaceId);
}

function reviewHasUnsafeContent(review) {
  return RAW_CONTENT_PATTERNS.some((pattern) => pattern.test(JSON.stringify(review)));
}

function reviewIsTemplateSkeleton(review) {
  return review.templateOnly === true || review.status === "draft_template_not_evidence";
}

function reviewHasTemplatePlaceholders(review) {
  return TEMPLATE_PLACEHOLDER_PATTERNS.some((pattern) =>
    pattern.test(JSON.stringify(review)),
  );
}

function reviewFreshnessBlockingReason(review) {
  if (!review.reviewedAt) {
    return "reviewedAt is missing";
  }

  const reviewedAtMs = Date.parse(review.reviewedAt);
  const cutoffMs = Date.parse(FRESH_REVIEW_NOT_BEFORE);

  if (Number.isNaN(reviewedAtMs)) {
    return "reviewedAt is invalid";
  }

  if (reviewedAtMs < cutoffMs) {
    return `reviewedAt is before fresh review cutoff ${FRESH_REVIEW_NOT_BEFORE}`;
  }

  return "";
}

function missingEvidenceKeys(surfaceReview, evidenceKeysToCheck) {
  const keys = evidenceKeys(surfaceReview);

  return evidenceKeysToCheck.filter((evidenceKey) => !keys.includes(evidenceKey));
}

function acceptanceCheckFailures(surfaceReview) {
  return REQUIRED_ACCEPTANCE_CHECKS.filter(
    (checkId) => surfaceReview?.acceptanceChecks?.[checkId] !== true,
  );
}

function hasWrongEvidenceViewport(surfaceReview, evidenceKey) {
  const evidence = evidenceByKey(surfaceReview, evidenceKey);

  return evidence?.viewport && evidence.viewport !== REQUIRED_VIEWPORT;
}

function evidenceQualityFailures(surfaceReview, evidenceKeysToCheck) {
  const reasons = [];

  for (const evidenceKey of evidenceKeysToCheck) {
    const evidence = evidenceByKey(surfaceReview, evidenceKey);

    if (!evidence) {
      continue;
    }

    const expectedSourceType = expectedSourceTypeForEvidenceKey(evidenceKey);

    if (expectedSourceType && evidence.sourceType !== expectedSourceType) {
      reasons.push(
        `evidence ${evidenceKey} sourceType is not ${expectedSourceType}`,
      );
    }

    if (evidence.result !== "accepted") {
      reasons.push(`evidence ${evidenceKey} result is not accepted`);
    }

    if (evidence.rawMediaCommitted !== false) {
      reasons.push(
        `evidence ${evidenceKey} raw media committed flag is not false`,
      );
    }
  }

  return reasons;
}

function findBlockingReasons({ review, contract }) {
  const reasons = [];

  if (review.version !== contract.acceptedReviewVersion) {
    reasons.push(`unexpected review version: ${review.version || "missing"}`);
  }

  if (review.orientation !== "portrait") {
    reasons.push("review orientation is not portrait");
  }

  if (review.viewport !== REQUIRED_VIEWPORT) {
    reasons.push(`review viewport is not ${REQUIRED_VIEWPORT}`);
  }

  if (review.rawMediaCommitted !== false) {
    reasons.push("raw media committed flag is not false");
  }

  const freshnessReason = reviewFreshnessBlockingReason(review);

  if (freshnessReason) {
    reasons.push(freshnessReason);
  }

  if (reviewIsTemplateSkeleton(review)) {
    reasons.push("review is a template skeleton, not Wave 1 GUI evidence");
  }

  if (reviewHasTemplatePlaceholders(review)) {
    reasons.push("review contains unresolved template placeholders");
  }

  for (const surfaceId of contract.requiredSurfaceIds) {
    const surfaceReview = reviewSurfaceById(review, surfaceId);

    if (!surfaceReview) {
      reasons.push(`missing surface review: ${surfaceId}`);
      continue;
    }

    for (const evidenceKey of missingEvidenceKeys(
      surfaceReview,
      requiredEvidenceKeysForSurface(surfaceId),
    )) {
      reasons.push(`missing evidence: ${evidenceKey}`);
    }

    reasons.push(
      ...evidenceQualityFailures(
        surfaceReview,
        requiredEvidenceKeysForSurface(surfaceId),
      ),
    );

    for (const evidenceKey of [
      `fresh_cocos_720x1280_${surfaceId}`,
      `fresh_wdt_720x1280_${surfaceId}`,
    ]) {
      if (hasWrongEvidenceViewport(surfaceReview, evidenceKey)) {
        reasons.push(`evidence ${evidenceKey} viewport is not ${REQUIRED_VIEWPORT}`);
      }
    }

    for (const checkId of acceptanceCheckFailures(surfaceReview)) {
      reasons.push(`surface ${surfaceId} acceptance check is not true: ${checkId}`);
    }

    if (surfaceReview.ownerConclusion !== "accepted") {
      reasons.push(`surface ${surfaceId} owner conclusion is not accepted`);
    }

    if (surfaceReview.rawMediaCommitted !== false) {
      reasons.push(`surface ${surfaceId} raw media committed flag is not false`);
    }
  }

  if (reviewHasUnsafeContent(review)) {
    reasons.push("review contains raw media path or sensitive content");
  }

  return unique(reasons);
}

function reviewIsStructurallyUsable(review, contract, blockingReasons) {
  const fatalReasons = new Set([
    "review is a template skeleton, not Wave 1 GUI evidence",
    "review contains unresolved template placeholders",
    "review contains raw media path or sensitive content",
    "reviewedAt is missing",
    "reviewedAt is invalid",
    `reviewedAt is before fresh review cutoff ${FRESH_REVIEW_NOT_BEFORE}`,
  ]);

  if (review.version !== contract.acceptedReviewVersion) {
    return false;
  }

  if (!Array.isArray(review.surfaces) || review.surfaces.length === 0) {
    return false;
  }

  return !blockingReasons.some(
    (reason) =>
      fatalReasons.has(reason) ||
      reason.endsWith("raw media committed flag is not false"),
  );
}

function targetStatus({
  target,
  surfaceReview,
  canCloseGuiGate,
  canUpdateEvidenceIndex,
}) {
  if (!canUpdateEvidenceIndex || !surfaceReview) {
    return "blocked";
  }

  const missingKeys = missingEvidenceKeys(surfaceReview, target.requiredEvidenceKeys);
  const checkFailures = acceptanceCheckFailures(surfaceReview);
  const evidenceFailures = evidenceQualityFailures(
    surfaceReview,
    target.requiredEvidenceKeys,
  );
  const ownerConclusionReady = surfaceReview.ownerConclusion === "accepted";

  if (
    canCloseGuiGate ||
    (missingKeys.length === 0 &&
      checkFailures.length === 0 &&
      evidenceFailures.length === 0 &&
      ownerConclusionReady &&
      surfaceReview.rawMediaCommitted === false)
  ) {
    return "candidate_evidence_ready";
  }

  if (
    target.requiredEvidenceKeys.some((evidenceKey) =>
      evidenceKeys(surfaceReview).includes(evidenceKey),
    )
  ) {
    return "candidate_partial_evidence_ready";
  }

  return "blocked";
}

function buildIndexUpdates({
  contract,
  review,
  reviewPath,
  canCloseGuiGate,
  canUpdateEvidenceIndex,
}) {
  const evidenceId = path.basename(
    reviewPath || "w1-core-flow-review-intake-report",
    ".json",
  );

  return contract.indexTargets.map((target) => {
    const surfaceReview = reviewSurfaceById(review, target.targetId);

    return {
      targetId: target.targetId,
      type: target.type,
      status: targetStatus({
        target,
        surfaceReview,
        canCloseGuiGate,
        canUpdateEvidenceIndex,
      }),
      requiredEvidenceKeys: target.requiredEvidenceKeys,
      candidateEvidenceRef: {
        id: evidenceId,
        sourceType: "owner_signoff",
        ref: reviewPath,
        result: canUpdateEvidenceIndex
          ? "redacted Wave 1 core-flow review accepted for owner review"
          : "Wave 1 core-flow review intake blocked",
      },
      outputRefs: target.outputRefs,
      recordOnly: OWNER_REVIEW_CHECKLIST,
    };
  });
}

export function validateW1CoreFlowReview({ review, reviewPath, contract }) {
  const blockingReasons = findBlockingReasons({ review, contract });
  const canUpdateEvidenceIndex = reviewIsStructurallyUsable(
    review,
    contract,
    blockingReasons,
  );
  const canCloseGuiGate = canUpdateEvidenceIndex && blockingReasons.length === 0;

  return {
    version: "w1-core-flow-review-intake-result-20260519",
    taskId: "W1-GUI",
    reviewPath,
    reviewVersion: review.version || "missing",
    status: canCloseGuiGate
      ? "accepted_for_owner_review"
      : canUpdateEvidenceIndex
        ? "accepted_partial_for_owner_review"
        : "blocked_unsafe_review_record",
    canUpdateEvidenceIndex,
    canCloseGuiGate,
    evidenceSummary: {
      surfaceCount: Array.isArray(review.surfaces) ? review.surfaces.length : 0,
      evidenceKeys: unique(
        (review.surfaces || []).flatMap((surfaceReview) =>
          evidenceKeys(surfaceReview),
        ),
      ),
      missingEvidenceKeys: unique(
        contract.indexTargets.flatMap((target) =>
          missingEvidenceKeys(
            reviewSurfaceById(review, target.targetId),
            target.requiredEvidenceKeys,
          ),
        ),
      ),
      acceptanceCheckFailures: unique(
        (review.surfaces || []).flatMap((surfaceReview) =>
          acceptanceCheckFailures(surfaceReview).map(
            (checkId) => `${surfaceReview.surfaceId}:${checkId}`,
          ),
        ),
      ),
    },
    blockingReasons,
    indexUpdates: buildIndexUpdates({
      contract,
      review,
      reviewPath,
      canCloseGuiGate,
      canUpdateEvidenceIndex,
    }),
    ownerReviewChecklist: contract.ownerReviewChecklist,
    releaseGateRefs: contract.releaseGateRefs,
  };
}

async function writeContract(repoRoot, outputPath = CONTRACT_PATH) {
  const contract = await buildW1CoreFlowReviewIntakeContract({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function validateReviewFromCli(repoRoot, reviewPath, outputPath) {
  const contract = await buildW1CoreFlowReviewIntakeContract({ repoRoot });
  const review = JSON.parse(await readFile(reviewPath, "utf8"));
  const result = validateW1CoreFlowReview({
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

  if (result.canUpdateEvidenceIndex !== true) {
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
      throw new Error("--validate requires a review report path");
    }

    await validateReviewFromCli(repoRootDefault, reviewPath, outputPath);
  } else {
    await writeContract(repoRootDefault, outputPath || CONTRACT_PATH);
  }
}
