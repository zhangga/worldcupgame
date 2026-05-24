#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REVIEW_VERSION =
  "w0-01-cloudbase-live-review-report-20260519";

const CONTRACT_PATH =
  "ops/release/w0-01-cloudbase-live-review-intake-contract.json";
const RESULT_PATH =
  "ops/release/w0-01-cloudbase-live-review-intake-result.json";
const EVIDENCE_INDEX_PATH =
  "ops/release/w0-01-cloudbase-live-evidence-index.json";
const REVIEW_REPORT_PATH =
  "ops/release/w0-01-cloudbase-live-review-intake-report.json";
const REQUIRED_FLOW_IDS = [
  "index_manifest_deployment",
  "cloudbase_core_smoke",
  "idempotency_transactions",
  "remote_configs_live",
  "admin_settlement_ops_live",
  "auth_group_session_live",
  "poster_ad_leaderboard_live",
  "rollback_and_cleanup",
];
const OWNER_REVIEW_CHECKLIST = [
  "evidence id",
  "request-id summary",
  "environment alias",
  "collection or feature summary",
  "cleanup or rollback conclusion",
  "owner conclusion",
];
const RAW_CONTENT_PATTERNS = [
  /ops\/playtest\/.*\/evidence\//i,
  /(?:^|["'\s])\/(?:Users|private|var|tmp)\//i,
  /sid=/i,
  /API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|session_key|session key|openid|unionid/i,
  /phone|mobile|1[3-9][0-9]{9}/i,
  /raw CloudBase payload|raw request payload|database export|raw datastore dump|full console screenshot/i,
  /personal identifiers|raw user data|session material/i,
  /FIFA|World Cup|投注|下注|博彩/i,
];
const TEMPLATE_PLACEHOLDER_PATTERNS = [/<[^>]+>/];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function flowsById(index) {
  return new Map(index.flows.map((flow) => [flow.id, flow]));
}

function requiredEvidenceKeysForFlow(flow) {
  const keys = [...(flow?.missingEvidence || [])];
  const hasOwnerConclusion = keys.some((key) => key.includes("owner_conclusion"));

  if (flow && !hasOwnerConclusion) {
    keys.push(`owner_conclusion_${flow.id}`);
  }

  return unique(keys);
}

function buildFlowTargets(index) {
  const indexFlows = flowsById(index);

  return REQUIRED_FLOW_IDS.map((flowId) => {
    const flow = indexFlows.get(flowId);

    return {
      targetId: flowId,
      type: "cloudbase_live_flow",
      currentStatus: flow?.status || "unknown",
      flowName: flow?.name || flowId,
      owner: flow?.owner || "unknown",
      requiredForProduction: true,
      requiredEvidenceKeys: requiredEvidenceKeysForFlow(flow),
      missingEvidence: flow?.missingEvidence || [],
      outputRefs: unique([
        EVIDENCE_INDEX_PATH,
        CONTRACT_PATH,
        RESULT_PATH,
        ...(flow?.collectionPlaybook?.outputRefs || []),
      ]),
    };
  });
}

export async function buildW001CloudBaseLiveReviewIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const index = await readJson(repoRoot, EVIDENCE_INDEX_PATH);
  const flowTargets = buildFlowTargets(index);

  return {
    version: "w0-01-cloudbase-live-review-intake-contract-20260519",
    project: index.project,
    releaseDate: index.releaseDate,
    taskId: "W0-01",
    status: "awaiting_cloudbase_live_review",
    acceptedReviewVersion: ACCEPTED_REVIEW_VERSION,
    expectedReviewPaths: [REVIEW_REPORT_PATH],
    requiredFlowIds: REQUIRED_FLOW_IDS,
    requiredProductionFlowIds: flowTargets.map((target) => target.targetId),
    requiredEvidenceKeys: unique(
      flowTargets.flatMap((target) => target.requiredEvidenceKeys),
    ),
    flowTargets,
    validationRules: [
      "review.version must match acceptedReviewVersion",
      "review must include every W0-01 CloudBase live flow before gate closure",
      "each flow must include all missingEvidence keys plus an owner conclusion before gate closure",
      "each flow must include redactionVerified=true before gate closure",
      "each flow must include environmentCoverageAccepted=true before gate closure",
      "each flow must include cleanupVerified=true before gate closure",
      "review text must not contain raw CloudBase evidence, local evidence paths, personal identifiers, credential values, database exports, full console screenshots, or banned compliance terms",
      "review must not be a templateOnly skeleton or draft_template_not_evidence record",
      "review text must not contain unresolved template placeholders such as <redacted ...> values",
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

function evidenceKeys(flowReview) {
  return unique(
    (flowReview?.evidenceRefs || [])
      .map((evidence) => evidence.evidenceKey)
      .filter(Boolean),
  );
}

function reviewFlowById(review, flowId) {
  return (review.flows || []).find((flow) => flow.flowId === flowId);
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

function missingEvidenceKeys(flowReview, evidenceKeysToCheck) {
  const keys = evidenceKeys(flowReview);

  return evidenceKeysToCheck.filter((evidenceKey) => !keys.includes(evidenceKey));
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
    reasons.push("review is a template skeleton, not CloudBase live evidence");
  }

  if (reviewHasTemplatePlaceholders(review)) {
    reasons.push("review contains unresolved template placeholders");
  }

  for (const target of contract.flowTargets) {
    const flowReview = reviewFlowById(review, target.targetId);

    if (!flowReview) {
      reasons.push(`missing flow review: ${target.targetId}`);
      continue;
    }

    if (flowReview.redactionVerified !== true) {
      reasons.push(`flow ${target.targetId} redaction verification is missing`);
    }

    if (flowReview.environmentCoverageAccepted !== true) {
      reasons.push(`flow ${target.targetId} environment coverage is not accepted`);
    }

    if (flowReview.cleanupVerified !== true) {
      reasons.push(`flow ${target.targetId} cleanup verification is missing`);
    }

    for (const evidenceKey of missingEvidenceKeys(
      flowReview,
      target.requiredEvidenceKeys,
    )) {
      reasons.push(`missing evidence: ${evidenceKey}`);
    }

    if (flowReview.ownerConclusion !== "accepted") {
      reasons.push(`flow ${target.targetId} owner conclusion is not accepted`);
    }

    if (flowReview.rawPayloadCommitted !== false) {
      reasons.push(
        `flow ${target.targetId} raw payload committed flag is not false`,
      );
    }

    if (flowReview.rawEvidenceCommitted !== false) {
      reasons.push(
        `flow ${target.targetId} raw evidence committed flag is not false`,
      );
    }
  }

  if (reviewHasUnsafeContent(review)) {
    reasons.push("review contains raw CloudBase evidence or sensitive content");
  }

  return unique(reasons);
}

function reviewIsStructurallyUsable(review, contract, blockingReasons) {
  const fatalReasons = new Set([
    "review is a template skeleton, not CloudBase live evidence",
    "review contains unresolved template placeholders",
    "review contains raw CloudBase evidence or sensitive content",
  ]);

  if (review.version !== contract.acceptedReviewVersion) {
    return false;
  }

  if (!Array.isArray(review.flows) || review.flows.length === 0) {
    return false;
  }

  return !blockingReasons.some((reason) => fatalReasons.has(reason));
}

function flowIsReady(target, flowReview) {
  return (
    flowReview &&
    flowReview.redactionVerified === true &&
    flowReview.environmentCoverageAccepted === true &&
    flowReview.cleanupVerified === true &&
    missingEvidenceKeys(flowReview, target.requiredEvidenceKeys).length === 0 &&
    flowReview.ownerConclusion === "accepted" &&
    flowReview.rawPayloadCommitted === false &&
    flowReview.rawEvidenceCommitted === false
  );
}

function targetStatus({ target, flowReview, canUpdateEvidenceIndex }) {
  if (!canUpdateEvidenceIndex || !flowReview) {
    return "blocked";
  }

  if (flowIsReady(target, flowReview)) {
    return "candidate_evidence_ready";
  }

  if (
    target.requiredEvidenceKeys.some((evidenceKey) =>
      evidenceKeys(flowReview).includes(evidenceKey),
    )
  ) {
    return "candidate_partial_evidence_ready";
  }

  return "blocked";
}

function buildIndexUpdates({ contract, review, reviewPath, canUpdateEvidenceIndex }) {
  const evidenceId = path.basename(
    reviewPath || "w0-01-cloudbase-live-review-intake-report",
    ".json",
  );

  return contract.flowTargets.map((target) => {
    const flowReview = reviewFlowById(review, target.targetId);

    return {
      targetId: target.targetId,
      type: target.type,
      requiredForProduction: target.requiredForProduction,
      status: targetStatus({
        target,
        flowReview,
        canUpdateEvidenceIndex,
      }),
      requiredEvidenceKeys: target.requiredEvidenceKeys,
      candidateEvidenceRef: {
        id: evidenceId,
        sourceType: "owner_signoff",
        ref: reviewPath,
        result: canUpdateEvidenceIndex
          ? "redacted W0-01 CloudBase live review accepted for owner review"
          : "W0-01 CloudBase live review intake blocked",
      },
      outputRefs: target.outputRefs,
      recordOnly: OWNER_REVIEW_CHECKLIST,
    };
  });
}

export function validateW001CloudBaseLiveReview({ review, reviewPath, contract }) {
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
  const readyFlowIds = indexUpdates
    .filter((item) => item.status === "candidate_evidence_ready")
    .map((item) => item.targetId);
  const canCloseCloudBaseLiveGate =
    canUpdateEvidenceIndex && readyFlowIds.length === contract.requiredFlowIds.length;

  return {
    version: "w0-01-cloudbase-live-review-intake-result-20260519",
    taskId: "W0-01",
    reviewPath,
    reviewVersion: review.version || "missing",
    status: canCloseCloudBaseLiveGate
      ? "accepted_for_owner_review"
      : canUpdateEvidenceIndex
        ? "accepted_partial_for_owner_review"
        : "blocked_unsafe_review_record",
    canUpdateEvidenceIndex,
    canCloseCloudBaseLiveGate,
    evidenceSummary: {
      flowCount: Array.isArray(review.flows) ? review.flows.length : 0,
      readyFlowIds,
      evidenceKeys: unique(
        (review.flows || []).flatMap((flowReview) => evidenceKeys(flowReview)),
      ),
      missingEvidenceKeys: unique(
        contract.flowTargets.flatMap((target) =>
          missingEvidenceKeys(reviewFlowById(review, target.targetId), target.requiredEvidenceKeys),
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
  const contract = await buildW001CloudBaseLiveReviewIntakeContract({ repoRoot });
  const absoluteOutputPath = path.isAbsolute(outputPath)
    ? outputPath
    : path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function validateReviewFromCli(repoRoot, reviewPath, outputPath) {
  const contract = await buildW001CloudBaseLiveReviewIntakeContract({ repoRoot });
  const absoluteReviewPath = path.isAbsolute(reviewPath)
    ? reviewPath
    : path.join(repoRoot, reviewPath);
  const review = JSON.parse(await readFile(absoluteReviewPath, "utf8"));
  const result = validateW001CloudBaseLiveReview({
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
