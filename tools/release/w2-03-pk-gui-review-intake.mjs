#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REVIEW_VERSION =
  "w2-03-pk-gui-manual-review-report-20260519";

const CONTRACT_PATH = "ops/release/w2-03-pk-gui-review-intake-contract.json";
const RESULT_PATH = "ops/release/w2-03-pk-gui-review-intake-result.json";
const EVIDENCE_INDEX_PATH = "ops/release/w2-03-pk-gui-evidence-index.json";
const REVIEW_REPORT_PATH = "ops/release/w2-03-pk-gui-review-intake-report.json";
const REQUIRED_VIEWPORT = "720x1280";
const REMOTE_SWITCH = "pk.enabled";
const REQUIRED_SURFACE_IDS = [
  "pk_entry_visibility",
  "opponent_candidate_selection",
  "opponent_refresh_empty_failure",
  "battle_report_generation",
];
const REQUIRED_ACCEPTANCE_CHECKS = [
  "noOverlap",
  "tapTargetsUsable",
  "productionCopyOnly",
  "serverGeneratedBattleReport",
];
const OWNER_REVIEW_CHECKLIST = [
  "evidence id",
  "platform",
  "viewport",
  "surface name",
  "remote switch summary",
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
        CONTRACT_PATH,
        RESULT_PATH,
        ...(surface?.collectionPlaybook?.outputRefs || []),
      ]),
    };
  });
}

export async function buildW203PkGuiReviewIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const index = await readJson(repoRoot, EVIDENCE_INDEX_PATH);
  const indexTargets = buildIndexTargets(index);

  return {
    version: "w2-03-pk-gui-review-intake-contract-20260519",
    project: index.project,
    releaseDate: index.releaseDate,
    taskId: "W2-03",
    status: "awaiting_fresh_pk_gui_review",
    acceptedReviewVersion: ACCEPTED_REVIEW_VERSION,
    requiredOrientation: "portrait",
    requiredViewport: REQUIRED_VIEWPORT,
    remoteSwitch: REMOTE_SWITCH,
    expectedReviewPaths: [REVIEW_REPORT_PATH],
    requiredSurfaceIds: REQUIRED_SURFACE_IDS,
    requiredEvidenceKeys: unique(
      indexTargets.flatMap((target) => target.requiredEvidenceKeys),
    ),
    requiredAcceptanceChecks: REQUIRED_ACCEPTANCE_CHECKS,
    indexTargets,
    validationRules: [
      "review.version must match acceptedReviewVersion",
      "review must include every required PK GUI surface before gate closure",
      "orientation must be portrait and viewport must be 720x1280",
      "each surface needs fresh Cocos Preview, fresh WDT, and owner conclusion evidence before gate closure",
      "all required acceptance checks must be true before gate closure",
      "pk.enabled remote fallback must be verified before enabling PK beyond gray testing",
      "review must not be a templateOnly skeleton or draft_template_not_evidence record",
      "review text must not contain unresolved template placeholders such as <redacted ...> values",
      "review text must not contain raw media paths, raw SID URLs, private identifiers, credentials, or banned compliance terms",
    ],
    releaseGateRefs: {
      evidenceIndexPath: EVIDENCE_INDEX_PATH,
      platformEvidenceIndexPath: "ops/release/w4-02-platform-evidence-index.json",
      remoteSwitch: REMOTE_SWITCH,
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

  if (review.remoteSwitch !== REMOTE_SWITCH) {
    reasons.push(`review remote switch is not ${REMOTE_SWITCH}`);
  }

  if (review.remoteSwitchFallbackVerified !== true) {
    reasons.push(`${REMOTE_SWITCH} remote fallback verification is missing`);
  }

  if (review.rawMediaCommitted !== false) {
    reasons.push("raw media committed flag is not false");
  }

  if (reviewIsTemplateSkeleton(review)) {
    reasons.push("review is a template skeleton, not PK GUI evidence");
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
    "review contains raw media path or sensitive content",
    "review is a template skeleton, not PK GUI evidence",
    "review contains unresolved template placeholders",
  ]);

  if (review.version !== contract.acceptedReviewVersion) {
    return false;
  }

  if (!Array.isArray(review.surfaces) || review.surfaces.length === 0) {
    return false;
  }

  return !blockingReasons.some((reason) => fatalReasons.has(reason));
}

function targetStatus({
  target,
  surfaceReview,
  canClosePkGuiGate,
  canUpdateEvidenceIndex,
}) {
  if (!canUpdateEvidenceIndex || !surfaceReview) {
    return "blocked";
  }

  const missingKeys = missingEvidenceKeys(surfaceReview, target.requiredEvidenceKeys);
  const checkFailures = acceptanceCheckFailures(surfaceReview);
  const ownerConclusionReady = surfaceReview.ownerConclusion === "accepted";

  if (
    canClosePkGuiGate ||
    (missingKeys.length === 0 &&
      checkFailures.length === 0 &&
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
  canClosePkGuiGate,
  canUpdateEvidenceIndex,
}) {
  const evidenceId = path.basename(
    reviewPath || "w2-03-pk-gui-review-intake-report",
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
        canClosePkGuiGate,
        canUpdateEvidenceIndex,
      }),
      requiredEvidenceKeys: target.requiredEvidenceKeys,
      candidateEvidenceRef: {
        id: evidenceId,
        sourceType: "owner_signoff",
        ref: reviewPath,
        result: canUpdateEvidenceIndex
          ? "redacted W2-03 PK GUI review accepted for owner review"
          : "W2-03 PK GUI review intake blocked",
      },
      outputRefs: target.outputRefs,
      recordOnly: OWNER_REVIEW_CHECKLIST,
    };
  });
}

export function validateW203PkGuiReview({ review, reviewPath, contract }) {
  const blockingReasons = findBlockingReasons({ review, contract });
  const canUpdateEvidenceIndex = reviewIsStructurallyUsable(
    review,
    contract,
    blockingReasons,
  );
  const canClosePkGuiGate = canUpdateEvidenceIndex && blockingReasons.length === 0;

  return {
    version: "w2-03-pk-gui-review-intake-result-20260519",
    taskId: "W2-03",
    reviewPath,
    reviewVersion: review.version || "missing",
    status: canClosePkGuiGate
      ? "accepted_for_owner_review"
      : canUpdateEvidenceIndex
        ? "accepted_partial_for_owner_review"
        : "blocked_unsafe_review_record",
    canUpdateEvidenceIndex,
    canClosePkGuiGate,
    canEnableBeyondGray: canClosePkGuiGate,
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
      canClosePkGuiGate,
      canUpdateEvidenceIndex,
    }),
    ownerReviewChecklist: contract.ownerReviewChecklist,
    releaseGateRefs: contract.releaseGateRefs,
  };
}

async function writeContract(repoRoot, outputPath = CONTRACT_PATH) {
  const contract = await buildW203PkGuiReviewIntakeContract({ repoRoot });
  const absoluteOutputPath = path.isAbsolute(outputPath)
    ? outputPath
    : path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function validateReviewFromCli(repoRoot, reviewPath, outputPath) {
  const contract = await buildW203PkGuiReviewIntakeContract({ repoRoot });
  const absoluteReviewPath = path.isAbsolute(reviewPath)
    ? reviewPath
    : path.join(repoRoot, reviewPath);
  const review = JSON.parse(await readFile(absoluteReviewPath, "utf8"));
  const result = validateW203PkGuiReview({
    review,
    reviewPath,
    contract,
  });
  const serialized = `${JSON.stringify(result, null, 2)}\n`;

  if (outputPath) {
    const absoluteOutputPath = path.isAbsolute(outputPath)
      ? outputPath
      : path.join(repoRoot, outputPath);

    await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
    await writeFile(absoluteOutputPath, serialized);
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

  if (outputFlagIndex >= 0 && (!outputPath || outputPath.startsWith("--"))) {
    throw new Error("--output requires a path");
  }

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
