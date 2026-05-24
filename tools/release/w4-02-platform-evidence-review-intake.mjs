#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REVIEW_VERSION =
  "w4-02-platform-evidence-review-report-20260519";

const CONTRACT_PATH =
  "ops/release/w4-02-platform-evidence-review-intake-contract.json";
const EVIDENCE_INDEX_PATH = "ops/release/w4-02-platform-evidence-index.json";
const REVIEW_REPORT_PATH =
  "ops/release/w4-02-platform-evidence-review-intake-report.json";
const REQUIRED_VIEWPORT = "720x1280";
const REQUIRED_FLOW_IDS = [
  "cocos_wdt_rc_flow",
  "poster_save_share",
  "group_code2session_decrypt",
  "pk_opponent_gui",
  "ad_complete_watch",
  "leaderboard_recalculate",
];
const OWNER_REVIEW_CHECKLIST = [
  "evidence id",
  "platform type",
  "viewport or environment",
  "remote switch state",
  "sanitized requestId or result",
  "owner conclusion",
];
const RAW_CONTENT_PATTERNS = [
  /ops\/playtest\/.*\/evidence\//i,
  /(?:^|["'\s])\/(?:Users|private|var|tmp)\//i,
  /sid=/i,
  /API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|session_key|session key|openid|unionid/i,
  /encryptedData|openGId|cloud file urls?|cloud:\/\//i,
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

function buildIndexTargets(index) {
  const indexFlows = flowsById(index);

  return REQUIRED_FLOW_IDS.map((flowId) => {
    const flow = indexFlows.get(flowId);

    return {
      targetId: flowId,
      type: "platform_flow",
      currentStatus: flow?.status || "unknown",
      flowName: flow?.name || flowId,
      owner: flow?.owner || "unknown",
      requiredForProduction: flow?.requiredForProduction === true,
      remoteSwitch: flow?.remoteSwitch || "unknown",
      requiredEvidenceKeys: requiredEvidenceKeysForFlow(flow),
      missingEvidence: flow?.missingEvidence || [],
      outputRefs: unique([
        EVIDENCE_INDEX_PATH,
        ...(flow?.collectionPlaybook?.outputRefs || []),
      ]),
    };
  });
}

export async function buildW402PlatformEvidenceReviewIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const index = await readJson(repoRoot, EVIDENCE_INDEX_PATH);
  const indexTargets = buildIndexTargets(index);

  return {
    version: "w4-02-platform-evidence-review-intake-contract-20260519",
    project: index.project,
    releaseDate: index.releaseDate,
    taskId: "W4-02",
    status: "awaiting_platform_evidence_review",
    acceptedReviewVersion: ACCEPTED_REVIEW_VERSION,
    expectedReviewPaths: [REVIEW_REPORT_PATH],
    requiredViewport: REQUIRED_VIEWPORT,
    requiredFlowIds: REQUIRED_FLOW_IDS,
    requiredProductionFlowIds: indexTargets
      .filter((target) => target.requiredForProduction)
      .map((target) => target.targetId),
    remoteSwitches: unique(indexTargets.map((target) => target.remoteSwitch)),
    requiredEvidenceKeys: unique(
      indexTargets.flatMap((target) => target.requiredEvidenceKeys),
    ),
    indexTargets,
    validationRules: [
      "review.version must match acceptedReviewVersion",
      "review must include every W4 platform evidence flow before gate closure",
      "each flow must include all missingEvidence keys plus an owner conclusion before gate closure",
      "remote switch fallback must be verified for every flow before gate closure",
      "WDT and Cocos evidence must use 720x1280 portrait viewport when a viewport is supplied",
      "review text must not contain raw screenshots, local evidence paths, raw platform payloads, private identifiers, credentials, raw login credential values, raw encrypted group fields, or banned compliance terms",
      "review must not be a templateOnly skeleton or draft_template_not_evidence record",
      "review text must not contain unresolved template placeholders such as <redacted ...> values",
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

function evidenceKeys(flowReview) {
  return unique(
    (flowReview?.evidenceRefs || [])
      .map((evidence) => evidence.evidenceKey)
      .filter(Boolean),
  );
}

function evidenceByKey(flowReview, evidenceKey) {
  return (flowReview?.evidenceRefs || []).find(
    (evidence) => evidence.evidenceKey === evidenceKey,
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

function hasWrongEvidenceViewport(flowReview, evidenceKey) {
  const evidence = evidenceByKey(flowReview, evidenceKey);

  return evidence?.viewport && evidence.viewport !== REQUIRED_VIEWPORT;
}

function shouldCheckViewport(evidenceKey) {
  return /wdt|cocos|720x1280/i.test(evidenceKey);
}

function findBlockingReasons({ review, contract }) {
  const reasons = [];

  if (review.version !== contract.acceptedReviewVersion) {
    reasons.push(`unexpected review version: ${review.version || "missing"}`);
  }

  if (review.rawEvidenceCommitted !== false) {
    reasons.push("raw evidence committed flag is not false");
  }

  if (reviewIsTemplateSkeleton(review)) {
    reasons.push("review is a template skeleton, not platform evidence");
  }

  if (reviewHasTemplatePlaceholders(review)) {
    reasons.push("review contains unresolved template placeholders");
  }

  for (const target of contract.indexTargets) {
    const flowReview = reviewFlowById(review, target.targetId);

    if (!flowReview) {
      reasons.push(`missing flow review: ${target.targetId}`);
      continue;
    }

    if (flowReview.remoteSwitch !== target.remoteSwitch) {
      reasons.push(
        `flow ${target.targetId} remote switch is not ${target.remoteSwitch}`,
      );
    }

    if (flowReview.remoteSwitchFallbackVerified !== true) {
      reasons.push(
        `flow ${target.targetId} remote fallback verification is missing`,
      );
    }

    for (const evidenceKey of missingEvidenceKeys(
      flowReview,
      target.requiredEvidenceKeys,
    )) {
      reasons.push(`missing evidence: ${evidenceKey}`);
    }

    for (const evidenceKey of target.requiredEvidenceKeys.filter(shouldCheckViewport)) {
      if (hasWrongEvidenceViewport(flowReview, evidenceKey)) {
        reasons.push(`evidence ${evidenceKey} viewport is not ${REQUIRED_VIEWPORT}`);
      }
    }

    if (flowReview.ownerConclusion !== "accepted") {
      reasons.push(`flow ${target.targetId} owner conclusion is not accepted`);
    }

    if (flowReview.rawEvidenceCommitted !== false) {
      reasons.push(`flow ${target.targetId} raw evidence committed flag is not false`);
    }
  }

  if (reviewHasUnsafeContent(review)) {
    reasons.push("review contains raw platform payload or sensitive content");
  }

  return unique(reasons);
}

function reviewIsStructurallyUsable(review, contract, blockingReasons) {
  const fatalReasons = new Set([
    "review is a template skeleton, not platform evidence",
    "review contains unresolved template placeholders",
    "review contains raw platform payload or sensitive content",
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
    flowReview.remoteSwitch === target.remoteSwitch &&
    flowReview.remoteSwitchFallbackVerified === true &&
    missingEvidenceKeys(flowReview, target.requiredEvidenceKeys).length === 0 &&
    target.requiredEvidenceKeys
      .filter(shouldCheckViewport)
      .every((evidenceKey) => !hasWrongEvidenceViewport(flowReview, evidenceKey)) &&
    flowReview.ownerConclusion === "accepted" &&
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
    reviewPath || "w4-02-platform-evidence-review-intake-report",
    ".json",
  );

  return contract.indexTargets.map((target) => {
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
          ? "redacted W4 platform evidence review accepted for owner review"
          : "W4 platform evidence review intake blocked",
      },
      outputRefs: target.outputRefs,
      recordOnly: OWNER_REVIEW_CHECKLIST,
    };
  });
}

export function validateW402PlatformEvidenceReview({ review, reviewPath, contract }) {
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
  const canClosePlatformEvidenceGate =
    canUpdateEvidenceIndex && readyFlowIds.length === contract.requiredFlowIds.length;
  const canCloseRequiredProductionFlows =
    canUpdateEvidenceIndex &&
    contract.requiredProductionFlowIds.every((flowId) => readyFlowIds.includes(flowId));

  return {
    version: "w4-02-platform-evidence-review-intake-result-20260519",
    taskId: "W4-02",
    reviewPath,
    reviewVersion: review.version || "missing",
    status: canClosePlatformEvidenceGate
      ? "accepted_for_owner_review"
      : canUpdateEvidenceIndex
        ? "accepted_partial_for_owner_review"
        : "blocked_unsafe_review_record",
    canUpdateEvidenceIndex,
    canClosePlatformEvidenceGate,
    canCloseRequiredProductionFlows,
    evidenceSummary: {
      flowCount: Array.isArray(review.flows) ? review.flows.length : 0,
      readyFlowIds,
      evidenceKeys: unique(
        (review.flows || []).flatMap((flowReview) => evidenceKeys(flowReview)),
      ),
      missingEvidenceKeys: unique(
        contract.indexTargets.flatMap((target) =>
          missingEvidenceKeys(
            reviewFlowById(review, target.targetId),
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
  const contract = await buildW402PlatformEvidenceReviewIntakeContract({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function validateReviewFromCli(repoRoot, reviewPath, outputPath) {
  const contract = await buildW402PlatformEvidenceReviewIntakeContract({ repoRoot });
  const review = JSON.parse(await readFile(reviewPath, "utf8"));
  const result = validateW402PlatformEvidenceReview({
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
      throw new Error("--validate requires a platform evidence review report path");
    }

    await validateReviewFromCli(repoRootDefault, reviewPath, outputPath);
  } else {
    await writeContract(repoRootDefault, outputPath || CONTRACT_PATH);
  }
}
