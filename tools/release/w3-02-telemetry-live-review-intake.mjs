#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REVIEW_VERSION =
  "w3-02-telemetry-live-review-report-20260519";

const CONTRACT_PATH =
  "ops/release/w3-02-telemetry-live-review-intake-contract.json";
const RESULT_PATH =
  "ops/release/w3-02-telemetry-live-review-intake-result.json";
const EVIDENCE_INDEX_PATH = "ops/release/w3-02-telemetry-live-evidence-index.json";
const REVIEW_REPORT_PATH =
  "ops/release/w3-02-telemetry-live-review-intake-report.json";
const REQUIRED_VIEWPORT = "720x1280";
const REQUIRED_REQUIREMENT_IDS = [
  "cloudbase_telemetry_persistence",
  "telemetry_ttl_retention",
  "telemetry_export_permission",
  "wdt_runtime_visibility",
  "privacy_redaction_live_sample",
];
const OWNER_REVIEW_CHECKLIST = [
  "evidence id",
  "sanitized request id or event name",
  "environment or WDT profile",
  "redaction conclusion",
  "retention or export conclusion when applicable",
  "owner conclusion",
];
const RAW_CONTENT_PATTERNS = [
  /ops\/playtest\/.*\/evidence\//i,
  /(?:^|["'\s])\/(?:Users|private|var|tmp)\//i,
  /sid=/i,
  /API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|session_key|session key|openid|unionid/i,
  /phone|mobile|1[3-9][0-9]{9}/i,
  /raw telemetry payload|raw payload|stack trace|database export/i,
  /FIFA|World Cup|投注|下注|博彩/i,
];
const TEMPLATE_PLACEHOLDER_PATTERNS = [/<[^>]+>/];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function requirementsById(index) {
  return new Map(index.liveRequirements.map((requirement) => [requirement.id, requirement]));
}

function requiredEvidenceKeysForRequirement(requirement) {
  const keys = [...(requirement?.missingEvidence || [])];
  const hasOwnerConclusion = keys.some((key) => key.includes("owner_conclusion"));

  if (requirement && !hasOwnerConclusion) {
    keys.push(`owner_conclusion_${requirement.id}`);
  }

  return unique(keys);
}

function buildRequirementTargets(index) {
  const indexRequirements = requirementsById(index);

  return REQUIRED_REQUIREMENT_IDS.map((requirementId) => {
    const requirement = indexRequirements.get(requirementId);

    return {
      targetId: requirementId,
      type: "telemetry_live_requirement",
      currentStatus: requirement?.status || "unknown",
      requirementName: requirement?.name || requirementId,
      owner: requirement?.owner || "unknown",
      requiredForProduction: true,
      requiredEvidenceKeys: requiredEvidenceKeysForRequirement(requirement),
      missingEvidence: requirement?.missingEvidence || [],
      outputRefs: unique([
        EVIDENCE_INDEX_PATH,
        CONTRACT_PATH,
        RESULT_PATH,
        ...(requirement?.collectionPlaybook?.outputRefs || []),
      ]),
    };
  });
}

export async function buildW302TelemetryLiveReviewIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const index = await readJson(repoRoot, EVIDENCE_INDEX_PATH);
  const requirementTargets = buildRequirementTargets(index);

  return {
    version: "w3-02-telemetry-live-review-intake-contract-20260519",
    project: index.project,
    releaseDate: index.releaseDate,
    taskId: "W3-02",
    status: "awaiting_telemetry_live_review",
    acceptedReviewVersion: ACCEPTED_REVIEW_VERSION,
    expectedReviewPaths: [REVIEW_REPORT_PATH],
    requiredViewport: REQUIRED_VIEWPORT,
    requiredRequirementIds: REQUIRED_REQUIREMENT_IDS,
    requiredProductionRequirementIds: requirementTargets.map((target) => target.targetId),
    requiredEvidenceKeys: unique(
      requirementTargets.flatMap((target) => target.requiredEvidenceKeys),
    ),
    requirementTargets,
    validationRules: [
      "review.version must match acceptedReviewVersion",
      "review must not be a templateOnly skeleton or draft_template_not_evidence record",
      "review must include every W3-02 telemetry live requirement before gate closure",
      "each requirement must include all missingEvidence keys plus an owner conclusion before gate closure",
      "each requirement must include redactionVerified=true before gate closure",
      "WDT telemetry evidence must use 720x1280 portrait viewport when a viewport is supplied",
      "review text must not contain unresolved template placeholders such as <redacted ...> values",
      "review text must not contain raw telemetry payloads, local evidence paths, private identifiers, credential values, database exports, stack traces, or banned compliance terms",
    ],
    releaseGateRefs: {
      evidenceIndexPath: EVIDENCE_INDEX_PATH,
      rawPayloadCommitted: false,
      rawEvidenceCommitted: false,
      redactedReviewOnly: true,
    },
    ownerReviewChecklist: OWNER_REVIEW_CHECKLIST,
    generatedFrom: [EVIDENCE_INDEX_PATH],
  };
}

function evidenceKeys(requirementReview) {
  return unique(
    (requirementReview?.evidenceRefs || [])
      .map((evidence) => evidence.evidenceKey)
      .filter(Boolean),
  );
}

function evidenceByKey(requirementReview, evidenceKey) {
  return (requirementReview?.evidenceRefs || []).find(
    (evidence) => evidence.evidenceKey === evidenceKey,
  );
}

function reviewRequirementById(review, requirementId) {
  return (review.requirements || []).find(
    (requirement) => requirement.requirementId === requirementId,
  );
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

function missingEvidenceKeys(requirementReview, evidenceKeysToCheck) {
  const keys = evidenceKeys(requirementReview);

  return evidenceKeysToCheck.filter((evidenceKey) => !keys.includes(evidenceKey));
}

function shouldCheckViewport(evidenceKey) {
  return /wdt|720x1280/i.test(evidenceKey);
}

function hasWrongEvidenceViewport(requirementReview, evidenceKey) {
  const evidence = evidenceByKey(requirementReview, evidenceKey);

  return evidence?.viewport && evidence.viewport !== REQUIRED_VIEWPORT;
}

function findBlockingReasons({ review, contract }) {
  const reasons = [];

  if (review.version !== contract.acceptedReviewVersion) {
    reasons.push(`unexpected review version: ${review.version || "missing"}`);
  }

  if (review.rawPayloadCommitted !== false) {
    reasons.push("raw payload committed flag is not false");
  }

  if (review.rawEvidenceCommitted !== false) {
    reasons.push("raw evidence committed flag is not false");
  }

  if (reviewIsTemplateSkeleton(review)) {
    reasons.push("review is a template skeleton, not telemetry live evidence");
  }

  if (reviewHasTemplatePlaceholders(review)) {
    reasons.push("review contains unresolved template placeholders");
  }

  for (const target of contract.requirementTargets) {
    const requirementReview = reviewRequirementById(review, target.targetId);

    if (!requirementReview) {
      reasons.push(`missing requirement review: ${target.targetId}`);
      continue;
    }

    if (requirementReview.redactionVerified !== true) {
      reasons.push(
        `requirement ${target.targetId} redaction verification is missing`,
      );
    }

    for (const evidenceKey of missingEvidenceKeys(
      requirementReview,
      target.requiredEvidenceKeys,
    )) {
      reasons.push(`missing evidence: ${evidenceKey}`);
    }

    for (const evidenceKey of target.requiredEvidenceKeys.filter(shouldCheckViewport)) {
      if (hasWrongEvidenceViewport(requirementReview, evidenceKey)) {
        reasons.push(`evidence ${evidenceKey} viewport is not ${REQUIRED_VIEWPORT}`);
      }
    }

    if (requirementReview.ownerConclusion !== "accepted") {
      reasons.push(`requirement ${target.targetId} owner conclusion is not accepted`);
    }

    if (requirementReview.rawPayloadCommitted !== false) {
      reasons.push(
        `requirement ${target.targetId} raw payload committed flag is not false`,
      );
    }

    if (requirementReview.rawEvidenceCommitted !== false) {
      reasons.push(
        `requirement ${target.targetId} raw evidence committed flag is not false`,
      );
    }
  }

  if (reviewHasUnsafeContent(review)) {
    reasons.push("review contains raw telemetry payload or sensitive content");
  }

  return unique(reasons);
}

function reviewIsStructurallyUsable(review, contract, blockingReasons) {
  const fatalReasons = new Set([
    "review is a template skeleton, not telemetry live evidence",
    "review contains unresolved template placeholders",
    "review contains raw telemetry payload or sensitive content",
  ]);

  if (review.version !== contract.acceptedReviewVersion) {
    return false;
  }

  if (!Array.isArray(review.requirements) || review.requirements.length === 0) {
    return false;
  }

  return !blockingReasons.some((reason) => fatalReasons.has(reason));
}

function requirementIsReady(target, requirementReview) {
  return (
    requirementReview &&
    requirementReview.redactionVerified === true &&
    missingEvidenceKeys(requirementReview, target.requiredEvidenceKeys).length === 0 &&
    target.requiredEvidenceKeys
      .filter(shouldCheckViewport)
      .every((evidenceKey) => !hasWrongEvidenceViewport(requirementReview, evidenceKey)) &&
    requirementReview.ownerConclusion === "accepted" &&
    requirementReview.rawPayloadCommitted === false &&
    requirementReview.rawEvidenceCommitted === false
  );
}

function targetStatus({ target, requirementReview, canUpdateEvidenceIndex }) {
  if (!canUpdateEvidenceIndex || !requirementReview) {
    return "blocked";
  }

  if (requirementIsReady(target, requirementReview)) {
    return "candidate_evidence_ready";
  }

  if (
    target.requiredEvidenceKeys.some((evidenceKey) =>
      evidenceKeys(requirementReview).includes(evidenceKey),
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
  canUpdateEvidenceIndex,
}) {
  const evidenceId = path.basename(
    reviewPath || "w3-02-telemetry-live-review-intake-report",
    ".json",
  );

  return contract.requirementTargets.map((target) => {
    const requirementReview = reviewRequirementById(review, target.targetId);

    return {
      targetId: target.targetId,
      type: target.type,
      requiredForProduction: target.requiredForProduction,
      status: targetStatus({
        target,
        requirementReview,
        canUpdateEvidenceIndex,
      }),
      requiredEvidenceKeys: target.requiredEvidenceKeys,
      candidateEvidenceRef: {
        id: evidenceId,
        sourceType: "owner_signoff",
        ref: reviewPath,
        result: canUpdateEvidenceIndex
          ? "redacted W3-02 telemetry live review accepted for owner review"
          : "W3-02 telemetry live review intake blocked",
      },
      outputRefs: target.outputRefs,
      recordOnly: OWNER_REVIEW_CHECKLIST,
    };
  });
}

export function validateW302TelemetryLiveReview({ review, reviewPath, contract }) {
  const blockingReasons = findBlockingReasons({ review, contract });
  const canUpdateEvidenceIndex = reviewIsStructurallyUsable(
    review,
    contract,
    blockingReasons,
  );
  const indexUpdates = buildIndexUpdates({
    contract,
    review,
    reviewPath,
    canUpdateEvidenceIndex,
  });
  const readyRequirementIds = indexUpdates
    .filter((item) => item.status === "candidate_evidence_ready")
    .map((item) => item.targetId);
  const canCloseTelemetryLiveGate =
    canUpdateEvidenceIndex &&
    readyRequirementIds.length === contract.requiredRequirementIds.length;

  return {
    version: "w3-02-telemetry-live-review-intake-result-20260519",
    taskId: "W3-02",
    reviewPath,
    reviewVersion: review.version || "missing",
    status: canCloseTelemetryLiveGate
      ? "accepted_for_owner_review"
      : canUpdateEvidenceIndex
        ? "accepted_partial_for_owner_review"
        : "blocked_unsafe_review_record",
    canUpdateEvidenceIndex,
    canCloseTelemetryLiveGate,
    evidenceSummary: {
      requirementCount: Array.isArray(review.requirements)
        ? review.requirements.length
        : 0,
      readyRequirementIds,
      evidenceKeys: unique(
        (review.requirements || []).flatMap((requirementReview) =>
          evidenceKeys(requirementReview),
        ),
      ),
      missingEvidenceKeys: unique(
        contract.requirementTargets.flatMap((target) =>
          missingEvidenceKeys(
            reviewRequirementById(review, target.targetId),
            target.requiredEvidenceKeys,
          ),
        ),
      ),
    },
    blockingReasons,
    indexUpdates,
    ownerReviewChecklist: contract.ownerReviewChecklist,
    releaseGateRefs: contract.releaseGateRefs,
  };
}

async function writeContract(repoRoot, outputPath = CONTRACT_PATH) {
  const contract = await buildW302TelemetryLiveReviewIntakeContract({ repoRoot });
  const absoluteOutputPath = path.isAbsolute(outputPath)
    ? outputPath
    : path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function validateReviewFromCli(repoRoot, reviewPath, outputPath) {
  const contract = await buildW302TelemetryLiveReviewIntakeContract({ repoRoot });
  const absoluteReviewPath = path.isAbsolute(reviewPath)
    ? reviewPath
    : path.join(repoRoot, reviewPath);
  const review = JSON.parse(await readFile(absoluteReviewPath, "utf8"));
  const result = validateW302TelemetryLiveReview({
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
