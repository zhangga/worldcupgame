#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REVIEW_VERSION =
  "ux-game-feel-manual-review-report-20260519";

const CONTRACT_PATH = "ops/release/ux-game-feel-review-intake-contract.json";
const EVIDENCE_INDEX_PATH = "ops/release/ux-game-feel-evidence-index.json";
const REVIEW_REPORT_PATH = "ops/release/ux-game-feel-review-intake-report.json";
const CLIENT_SETTINGS_PATH = "client/settings/v2/packages/information.json";
const SURFACE_ID = "player_home_game_feel";
const REQUIRED_VIEWPORT = "720x1280";
const FRESH_REVIEW_NOT_BEFORE = "2026-05-22T00:00:00+08:00";
const REQUIRED_EVIDENCE_KEYS = [
  "fresh_cocos_720x1280_player_home_game_feel",
  "fresh_wdt_720x1280_player_home_game_feel",
  "ux_owner_signoff",
  "cocos_information_json_release_owner_confirmation",
];
const SURFACE_EVIDENCE_KEYS = [
  "fresh_cocos_720x1280_player_home_game_feel",
  "fresh_wdt_720x1280_player_home_game_feel",
  "ux_owner_signoff",
];
const CLIENT_SETTINGS_EVIDENCE_KEYS = [
  "cocos_information_json_release_owner_confirmation",
];
const REQUIRED_VISUAL_CHECKS = [
  "playerHomeVisible",
  "promotionMomentVisible",
  "attributeUpgradeFeedbackVisible",
  "noOverlap",
  "tapTargetsUsable",
  "productionCopyOnly",
];
const OWNER_REVIEW_CHECKLIST = [
  "evidence id",
  "platform",
  "viewport",
  "surface name",
  "review conclusion",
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
  return [...new Set(values)];
}

function findSurface(index) {
  return index.surfaces.find((surface) => surface.id === SURFACE_ID);
}

export async function buildUxGameFeelReviewIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const index = await readJson(repoRoot, EVIDENCE_INDEX_PATH);
  const surface = findSurface(index);

  return {
    version: "ux-game-feel-review-intake-contract-20260519",
    project: index.project,
    releaseDate: index.releaseDate,
    taskId: "UX-GUI",
    status: "awaiting_fresh_visual_review",
    acceptedReviewVersion: ACCEPTED_REVIEW_VERSION,
    freshReviewNotBefore: FRESH_REVIEW_NOT_BEFORE,
    surfaceId: SURFACE_ID,
    surfaceName: surface?.name || "Player Home game-feel and growth moment",
    requiredOrientation: "portrait",
    requiredViewport: REQUIRED_VIEWPORT,
    expectedReviewPaths: [REVIEW_REPORT_PATH],
    requiredEvidenceKeys: REQUIRED_EVIDENCE_KEYS,
    requiredVisualChecks: REQUIRED_VISUAL_CHECKS,
    indexTargets: [
      {
        targetId: SURFACE_ID,
        type: "surface",
        currentStatus: surface?.status || "unknown",
        requiredEvidenceKeys: SURFACE_EVIDENCE_KEYS,
        missingEvidence: surface?.missingEvidence || [],
        outputRefs: unique([
          EVIDENCE_INDEX_PATH,
          ...(surface?.collectionPlaybook?.outputRefs || []),
        ]),
      },
      {
        targetId: CLIENT_SETTINGS_PATH,
        type: "client_settings_review",
        currentStatus: index.clientSettingsReview?.status || "unknown",
        requiredEvidenceKeys: CLIENT_SETTINGS_EVIDENCE_KEYS,
        missingEvidence: index.clientSettingsReview?.missingEvidence || [],
        outputRefs: unique([
          EVIDENCE_INDEX_PATH,
          ...(index.clientSettingsReview?.collectionPlaybook?.outputRefs || []),
        ]),
      },
    ],
    validationRules: [
      "review.version must match acceptedReviewVersion",
      `review.reviewedAt must be on or after ${FRESH_REVIEW_NOT_BEFORE}`,
      "review must not be a templateOnly skeleton or draft_template_not_evidence record",
      "review surface must be player_home_game_feel",
      "orientation must be portrait and viewport must be 720x1280",
      "fresh Cocos Preview, fresh WDT, UX owner signoff, and release owner Cocos information confirmation must be present before UX gate closure",
      "each required evidence ref must use the expected sourceType, result=accepted, and rawMediaCommitted=false",
      "all required visual checks must be true before UX gate closure",
      "review text must not contain unresolved template placeholders such as <redacted ...> values",
      "review text must not contain raw media paths, raw SID URLs, private identifiers, credentials, or banned compliance terms",
    ],
    releaseGateRefs: {
      evidenceIndexPath: EVIDENCE_INDEX_PATH,
      clientSettingsPath: CLIENT_SETTINGS_PATH,
      rawEvidenceCommitted: false,
      redactedReviewOnly: true,
    },
    ownerReviewChecklist: OWNER_REVIEW_CHECKLIST,
    generatedFrom: [EVIDENCE_INDEX_PATH, CLIENT_SETTINGS_PATH],
  };
}

function evidenceKeys(review) {
  return unique((review.evidenceRefs || []).map((evidence) => evidence.evidenceKey).filter(Boolean));
}

function evidenceByKey(review, evidenceKey) {
  return (review.evidenceRefs || []).find((evidence) => evidence.evidenceKey === evidenceKey);
}

function expectedSourceTypeForEvidenceKey(evidenceKey) {
  if (evidenceKey.startsWith("fresh_cocos_720x1280_")) {
    return "cocos_preview";
  }

  if (evidenceKey.startsWith("fresh_wdt_720x1280_")) {
    return "wdt";
  }

  if (
    evidenceKey === "ux_owner_signoff" ||
    evidenceKey === "cocos_information_json_release_owner_confirmation"
  ) {
    return "owner_signoff";
  }

  return "";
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

function missingEvidenceKeys(review, evidenceKeysToCheck) {
  const keys = evidenceKeys(review);

  return evidenceKeysToCheck.filter((evidenceKey) => !keys.includes(evidenceKey));
}

function visualCheckFailures(review) {
  return REQUIRED_VISUAL_CHECKS.filter(
    (checkId) => review.visualChecks?.[checkId] !== true,
  );
}

function hasWrongEvidenceViewport(review, evidenceKey) {
  const evidence = evidenceByKey(review, evidenceKey);

  return evidence?.viewport && evidence.viewport !== REQUIRED_VIEWPORT;
}

function evidenceQualityFailures(review, evidenceKeysToCheck) {
  const reasons = [];

  for (const evidenceKey of evidenceKeysToCheck) {
    const evidence = evidenceByKey(review, evidenceKey);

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

  if (review.surfaceId !== SURFACE_ID) {
    reasons.push(`unexpected surface: ${review.surfaceId || "missing"}`);
  }

  if (review.orientation !== "portrait") {
    reasons.push(`review orientation is not portrait`);
  }

  if (review.viewport !== REQUIRED_VIEWPORT) {
    reasons.push(`review viewport is not ${REQUIRED_VIEWPORT}`);
  }

  if (reviewIsTemplateSkeleton(review)) {
    reasons.push("review is a template skeleton, not UX game-feel evidence");
  }

  if (reviewHasTemplatePlaceholders(review)) {
    reasons.push("review contains unresolved template placeholders");
  }

  const freshnessReason = reviewFreshnessBlockingReason(review);

  if (freshnessReason) {
    reasons.push(freshnessReason);
  }

  for (const evidenceKey of missingEvidenceKeys(review, REQUIRED_EVIDENCE_KEYS)) {
    reasons.push(`missing evidence: ${evidenceKey}`);
  }

  reasons.push(...evidenceQualityFailures(review, REQUIRED_EVIDENCE_KEYS));

  for (const evidenceKey of SURFACE_EVIDENCE_KEYS) {
    if (hasWrongEvidenceViewport(review, evidenceKey)) {
      reasons.push(`evidence ${evidenceKey} viewport is not ${REQUIRED_VIEWPORT}`);
    }
  }

  for (const checkId of visualCheckFailures(review)) {
    reasons.push(`visual check is not true: ${checkId}`);
  }

  if (review.rawMediaCommitted !== false) {
    reasons.push("raw media committed flag is not false");
  }

  if (review.cocosInformationProfile?.releaseOwnerConfirmed !== true) {
    reasons.push("release owner confirmation is missing");
  }

  if (
    review.cocosInformationProfile?.customSplash?.formSidRedacted !== true ||
    review.cocosInformationProfile?.removeSplash?.formSidRedacted !== true
  ) {
    reasons.push("Cocos information profile SID redaction is missing");
  }

  if (reviewHasUnsafeContent(review)) {
    reasons.push("review contains raw media path or sensitive content");
  }

  return unique(reasons);
}

function reviewIsStructurallyUsable(review, contract, blockingReasons) {
  const fatalReasons = new Set([
    "review is a template skeleton, not UX game-feel evidence",
    "review contains unresolved template placeholders",
    "review contains raw media path or sensitive content",
    "reviewedAt is missing",
    "reviewedAt is invalid",
    `reviewedAt is before fresh review cutoff ${FRESH_REVIEW_NOT_BEFORE}`,
  ]);

  if (review.version !== contract.acceptedReviewVersion) {
    return false;
  }

  if (review.surfaceId !== SURFACE_ID) {
    return false;
  }

  return !blockingReasons.some(
    (reason) =>
      fatalReasons.has(reason) ||
      reason.endsWith("raw media committed flag is not false"),
  );
}

function targetStatus({ target, review, canCloseUxGate, canUpdateEvidenceIndex }) {
  if (!canUpdateEvidenceIndex) {
    return "blocked";
  }

  if (canCloseUxGate) {
    return "candidate_evidence_ready";
  }

  const missingKeys = missingEvidenceKeys(review, target.requiredEvidenceKeys);
  const evidenceFailures = evidenceQualityFailures(
    review,
    target.requiredEvidenceKeys,
  );

  if (missingKeys.length === 0 && evidenceFailures.length === 0) {
    return "candidate_partial_evidence_ready";
  }

  if (
    target.requiredEvidenceKeys.some((evidenceKey) =>
      evidenceKeys(review).includes(evidenceKey),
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
  canCloseUxGate,
  canUpdateEvidenceIndex,
}) {
  const evidenceId = path.basename(
    reviewPath || "ux-game-feel-review-intake-report",
    ".json",
  );

  return contract.indexTargets.map((target) => ({
    targetId: target.targetId,
    type: target.type,
    status: targetStatus({
      target,
      review,
      canCloseUxGate,
      canUpdateEvidenceIndex,
    }),
    requiredEvidenceKeys: target.requiredEvidenceKeys,
    candidateEvidenceRef: {
      id: evidenceId,
      sourceType: "owner_signoff",
      ref: reviewPath,
      result: canUpdateEvidenceIndex
        ? "redacted UX game-feel review accepted for owner review"
        : "UX game-feel review intake blocked",
    },
    outputRefs: target.outputRefs,
    recordOnly: OWNER_REVIEW_CHECKLIST,
  }));
}

export function validateUxGameFeelReview({ review, reviewPath, contract }) {
  const blockingReasons = findBlockingReasons({ review, contract });
  const canUpdateEvidenceIndex = reviewIsStructurallyUsable(
    review,
    contract,
    blockingReasons,
  );
  const canCloseUxGate = canUpdateEvidenceIndex && blockingReasons.length === 0;

  return {
    version: "ux-game-feel-review-intake-result-20260519",
    taskId: "UX-GUI",
    reviewPath,
    reviewVersion: review.version || "missing",
    status: canCloseUxGate
      ? "accepted_for_owner_review"
      : canUpdateEvidenceIndex
        ? "accepted_partial_for_owner_review"
        : "blocked_unsafe_review_record",
    canUpdateEvidenceIndex,
    canCloseUxGate,
    evidenceSummary: {
      evidenceKeys: evidenceKeys(review),
      missingEvidenceKeys: missingEvidenceKeys(review, contract.requiredEvidenceKeys),
      visualCheckFailures: visualCheckFailures(review),
    },
    blockingReasons,
    indexUpdates: buildIndexUpdates({
      contract,
      review,
      reviewPath,
      canCloseUxGate,
      canUpdateEvidenceIndex,
    }),
    ownerReviewChecklist: contract.ownerReviewChecklist,
    releaseGateRefs: contract.releaseGateRefs,
  };
}

async function writeContract(repoRoot, outputPath = CONTRACT_PATH) {
  const contract = await buildUxGameFeelReviewIntakeContract({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function validateReviewFromCli(repoRoot, reviewPath, outputPath) {
  const contract = await buildUxGameFeelReviewIntakeContract({ repoRoot });
  const review = JSON.parse(await readFile(reviewPath, "utf8"));
  const result = validateUxGameFeelReview({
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
