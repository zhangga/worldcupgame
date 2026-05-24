#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REVIEW_VERSION =
  "m17-mapping-review-report-20260519";

const CONTRACT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json";
const DRYRUN_REPORT_PATH = "ops/playtest/m17-gray-rollout/m17-dryrun-report.md";
const COMMAND_CENTER_PATH =
  "ops/playtest/m17-gray-rollout/m17-gray-rollout-command-center.md";
const REVIEW_REPORT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json";
const REQUIRED_REVIEW_IDS = [
  "FEISHU-M17-MAP-001",
  "FEISHU-M17-OPS-001",
  "FEISHU-M17-EVIDENCE-001",
];
const REQUIRED_ANONYMOUS_IDS = Array.from({ length: 20 }, (_, index) =>
  `U${String(index + 1).padStart(3, "0")}`,
);
const FLOW_TARGETS = [
  {
    targetId: "feishu_private_mapping",
    type: "m17_private_mapping",
    requiredEvidenceKeys: [
      "FEISHU-M17-MAP-001",
      "u001_u020_20_of_20_mapping",
      "permission_scope_accepted",
      "owner_conclusion_feishu_private_mapping",
    ],
  },
  {
    targetId: "ops_record_smoke",
    type: "m17_ops_smoke",
    requiredEvidenceKeys: [
      "FEISHU-M17-OPS-001",
      "private_table_linked",
      "feedback_record_linked",
      "public_evidence_id_linked",
      "owner_conclusion_ops_record_smoke",
    ],
  },
  {
    targetId: "evidence_directory_privacy",
    type: "m17_evidence_directory",
    requiredEvidenceKeys: [
      "FEISHU-M17-EVIDENCE-001",
      "permission_reviewed",
      "redaction_policy_accepted",
      "withdrawal_process_accepted",
      "owner_conclusion_evidence_directory_privacy",
    ],
  },
  {
    targetId: "dryrun_invite_decision",
    type: "m17_dryrun_decision",
    requiredEvidenceKeys: [
      "conditional_go_to_10_20_after_mapping_review",
      "no_go_to_full_gray",
      "owner_conclusion_dryrun_invite_decision",
    ],
  },
];
const OWNER_REVIEW_CHECKLIST = [
  "anonymous evidence id",
  "20/20 row count summary",
  "ops smoke record id",
  "evidence directory permission conclusion",
  "owner conclusion",
];
const RAW_CONTENT_PATTERNS = [
  /ops\/playtest\/.*\/evidence\//i,
  /(?:^|["'\s])\/(?:Users|private|var|tmp)\//i,
  /1[3-9][0-9]{9}/,
  /wxid|wechat|微信号|微信|手机号|电话|真实姓名|身份证|群名|头像/i,
  /"(?:realContact|contactAliasShort|availableSlot)"\s*:/i,
  /feishu\.cn|larksuite|飞书链接|原始截图|原始录屏|raw screenshot|raw recording/i,
];
const TEMPLATE_PLACEHOLDER_PATTERNS = [
  /<[^>]+>/,
];

async function readText(repoRoot, relativePath) {
  return readFile(path.join(repoRoot, relativePath), "utf8");
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function evidenceKeysForFlow(flow) {
  return unique(
    (flow?.evidenceRefs || [])
      .map((evidence) => evidence.evidenceKey)
      .filter(Boolean),
  );
}

function reviewHasUnsafeContent(review) {
  return RAW_CONTENT_PATTERNS.some((pattern) =>
    pattern.test(JSON.stringify(review)),
  );
}

function reviewIsTemplateSkeleton(review) {
  return (
    review.templateOnly === true ||
    review.status === "draft_template_not_evidence"
  );
}

function reviewHasTemplatePlaceholders(review) {
  const serializedReview = JSON.stringify(review);
  return TEMPLATE_PLACEHOLDER_PATTERNS.some((pattern) =>
    pattern.test(serializedReview),
  );
}

function findAnonymousRows(markdown) {
  const rowPattern = /^\|\s*(U\d{3})\s*\|/gm;
  return [...markdown.matchAll(rowPattern)].map((match) => match[1]);
}

function targetFromDefinition(target) {
  return {
    ...target,
    requiredForDryRun: true,
    outputRefs: [
      DRYRUN_REPORT_PATH,
      COMMAND_CENTER_PATH,
      CONTRACT_PATH,
    ],
  };
}

export async function buildM17MappingReviewIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const dryRunReport = await readText(repoRoot, DRYRUN_REPORT_PATH);
  const commandCenter = await readText(repoRoot, COMMAND_CENTER_PATH);
  const documentedAnonymousIds = unique([
    ...findAnonymousRows(dryRunReport),
    ...findAnonymousRows(commandCenter),
  ]).filter((id) => REQUIRED_ANONYMOUS_IDS.includes(id));

  return {
    version: "m17-mapping-review-intake-contract-20260519",
    project: "夏日足球杯",
    taskId: "OPS-01",
    sourceTaskId: "M17-DryRun",
    status: "awaiting_feishu_mapping_review",
    acceptedReviewVersion: ACCEPTED_REVIEW_VERSION,
    expectedReviewPaths: [REVIEW_REPORT_PATH],
    requiredReviewIds: REQUIRED_REVIEW_IDS,
    requiredAnonymousIds: REQUIRED_ANONYMOUS_IDS,
    documentedAnonymousIds,
    flowTargets: FLOW_TARGETS.map(targetFromDefinition),
    validationRules: [
      "review.version must match acceptedReviewVersion",
      "reviewIds must include FEISHU-M17-MAP-001, FEISHU-M17-OPS-001, and FEISHU-M17-EVIDENCE-001",
      "mapping review must prove U001-U020 20/20 private mappings without storing real contacts",
      "ops record smoke must link private table, feedback record, evidence directory, and public Evidence ID",
      "evidence directory review must accept permissions, redaction policy, and withdrawal process",
      "dry run may only become conditional_go_to_10_20_after_mapping_review, not full gray, from this intake",
      "review must not be a templateOnly skeleton or draft_template_not_evidence record",
      "review text must not contain unresolved template placeholders such as <redacted ...> values",
      "review text must not contain real names, phone numbers, private chat identifiers, raw Feishu URLs, raw screenshots, raw recordings, or local evidence paths",
    ],
    releaseGateRefs: {
      dryRunReportPath: DRYRUN_REPORT_PATH,
      commandCenterPath: COMMAND_CENTER_PATH,
      rawContactCommitted: false,
      rawEvidenceCommitted: false,
      redactedReviewOnly: true,
    },
    ownerReviewChecklist: OWNER_REVIEW_CHECKLIST,
    generatedFrom: [DRYRUN_REPORT_PATH, COMMAND_CENTER_PATH],
  };
}

function missingReviewIds(review, contract) {
  return contract.requiredReviewIds.filter(
    (reviewId) => !(review.reviewIds || []).includes(reviewId),
  );
}

function mappingRows(review) {
  return review.mappingReview?.rows || [];
}

function mappedAnonymousIds(review) {
  return unique(
    mappingRows(review)
      .filter((row) => row.privateMappingPresent === true)
      .map((row) => row.anonymousId),
  );
}

function missingAnonymousIds(review, contract) {
  return unique([
    ...(review.mappingReview?.missingAnonymousIds || []),
    ...contract.requiredAnonymousIds.filter(
      (anonymousId) => !mappedAnonymousIds(review).includes(anonymousId),
    ),
  ]);
}

function duplicateAnonymousIds(review) {
  const ids = mappingRows(review).map((row) => row.anonymousId).filter(Boolean);
  return unique(ids.filter((id, index) => ids.indexOf(id) !== index));
}

function findBlockingReasons({ review, contract }) {
  const reasons = [];

  if (review.version !== contract.acceptedReviewVersion) {
    reasons.push(`unexpected review version: ${review.version || "missing"}`);
  }

  if (review.rawContactCommitted !== false) {
    reasons.push("raw contact committed flag is not false");
  }

  if (review.rawEvidenceCommitted !== false) {
    reasons.push("raw evidence committed flag is not false");
  }

  if (review.rawFeishuUrlCommitted !== false) {
    reasons.push("raw Feishu URL committed flag is not false");
  }

  if (reviewIsTemplateSkeleton(review)) {
    reasons.push("review is a template skeleton, not M17 mapping evidence");
  }

  if (reviewHasTemplatePlaceholders(review)) {
    reasons.push("review contains unresolved template placeholders");
  }

  for (const reviewId of missingReviewIds(review, contract)) {
    reasons.push(`missing review id: ${reviewId}`);
  }

  if (review.mappingReview?.totalRows !== 20) {
    reasons.push(`mapping totalRows is ${review.mappingReview?.totalRows ?? "missing"}`);
  }

  if (review.mappingReview?.mappedRows !== 20) {
    reasons.push(`mapping mappedRows is ${review.mappingReview?.mappedRows ?? "missing"}`);
  }

  for (const anonymousId of missingAnonymousIds(review, contract)) {
    reasons.push(`missing anonymous id: ${anonymousId}`);
  }

  for (const anonymousId of duplicateAnonymousIds(review)) {
    reasons.push(`duplicate anonymous id: ${anonymousId}`);
  }

  if (review.mappingReview?.realContactFieldsCommitted !== false) {
    reasons.push("mapping real contact committed flag is not false");
  }

  if (review.mappingReview?.permissionScopeAccepted !== true) {
    reasons.push("mapping permission scope is not accepted");
  }

  if (review.mappingReview?.ownerConclusion !== "accepted") {
    reasons.push("mapping owner conclusion is not accepted");
  }

  if (review.opsRecordSmoke?.privateTableLinked !== true) {
    reasons.push("ops smoke private table link is missing");
  }

  if (review.opsRecordSmoke?.feedbackRecordLinked !== true) {
    reasons.push("ops smoke feedback record link is missing");
  }

  if (review.opsRecordSmoke?.evidenceDirectoryLinked !== true) {
    reasons.push("ops smoke evidence directory link is missing");
  }

  if (review.opsRecordSmoke?.publicEvidenceIdLinked !== true) {
    reasons.push("ops smoke public evidence id link is missing");
  }

  if (review.opsRecordSmoke?.redactionVerified !== true) {
    reasons.push("ops smoke redaction verification is missing");
  }

  if (review.opsRecordSmoke?.ownerConclusion !== "accepted") {
    reasons.push("ops smoke owner conclusion is not accepted");
  }

  if (review.evidenceDirectoryReview?.permissionReviewed !== true) {
    reasons.push("evidence directory permission review is missing");
  }

  if (review.evidenceDirectoryReview?.redactionPolicyAccepted !== true) {
    reasons.push("evidence directory redaction policy is not accepted");
  }

  if (review.evidenceDirectoryReview?.withdrawalProcessAccepted !== true) {
    reasons.push("evidence directory withdrawal process is not accepted");
  }

  if (review.evidenceDirectoryReview?.rawMediaCommitted !== false) {
    reasons.push("evidence directory raw media committed flag is not false");
  }

  if (review.evidenceDirectoryReview?.ownerConclusion !== "accepted") {
    reasons.push("evidence directory owner conclusion is not accepted");
  }

  if (
    review.dryRunDecision?.status !==
    "conditional_go_to_10_20_after_mapping_review"
  ) {
    reasons.push(`dryrun decision is ${review.dryRunDecision?.status || "missing"}`);
  }

  if (review.dryRunDecision?.inviteScope !== "U001-U020") {
    reasons.push("dryrun invite scope is not U001-U020");
  }

  if (review.dryRunDecision?.noGoToFullGray !== true) {
    reasons.push("dryrun full gray no-go is not true");
  }

  if (review.dryRunDecision?.ownerConclusion !== "accepted") {
    reasons.push("dryrun invite decision owner conclusion is not accepted");
  }

  if (reviewHasUnsafeContent(review)) {
    reasons.push("review contains raw contact, private evidence, or sensitive content");
  }

  return unique(reasons);
}

function reviewIsStructurallyUsable(review, contract, blockingReasons) {
  const fatalReasons = new Set([
    "review is a template skeleton, not M17 mapping evidence",
    "review contains unresolved template placeholders",
    "review contains raw contact, private evidence, or sensitive content",
  ]);

  if (review.version !== contract.acceptedReviewVersion) {
    return false;
  }

  if (!review.mappingReview || !review.opsRecordSmoke || !review.evidenceDirectoryReview) {
    return false;
  }

  return !blockingReasons.some((reason) => fatalReasons.has(reason));
}

function flowReady(target, review) {
  if (target.targetId === "feishu_private_mapping") {
    return (
      review.mappingReview?.totalRows === 20 &&
      review.mappingReview?.mappedRows === 20 &&
      missingAnonymousIds(review, { requiredAnonymousIds: REQUIRED_ANONYMOUS_IDS })
        .length === 0 &&
      duplicateAnonymousIds(review).length === 0 &&
      review.mappingReview?.realContactFieldsCommitted === false &&
      review.mappingReview?.permissionScopeAccepted === true &&
      review.mappingReview?.ownerConclusion === "accepted"
    );
  }

  if (target.targetId === "ops_record_smoke") {
    return (
      review.opsRecordSmoke?.privateTableLinked === true &&
      review.opsRecordSmoke?.feedbackRecordLinked === true &&
      review.opsRecordSmoke?.evidenceDirectoryLinked === true &&
      review.opsRecordSmoke?.publicEvidenceIdLinked === true &&
      review.opsRecordSmoke?.redactionVerified === true &&
      review.opsRecordSmoke?.ownerConclusion === "accepted"
    );
  }

  if (target.targetId === "evidence_directory_privacy") {
    return (
      review.evidenceDirectoryReview?.permissionReviewed === true &&
      review.evidenceDirectoryReview?.redactionPolicyAccepted === true &&
      review.evidenceDirectoryReview?.withdrawalProcessAccepted === true &&
      review.evidenceDirectoryReview?.rawMediaCommitted === false &&
      review.evidenceDirectoryReview?.ownerConclusion === "accepted"
    );
  }

  if (target.targetId === "dryrun_invite_decision") {
    return (
      review.dryRunDecision?.status ===
        "conditional_go_to_10_20_after_mapping_review" &&
      review.dryRunDecision?.inviteScope === "U001-U020" &&
      review.dryRunDecision?.noGoToFullGray === true &&
      review.dryRunDecision?.ownerConclusion === "accepted"
    );
  }

  return false;
}

function targetStatus({ target, review, canUpdateDryRunReports }) {
  if (!canUpdateDryRunReports) {
    return "blocked";
  }

  if (flowReady(target, review)) {
    return "candidate_evidence_ready";
  }

  return "candidate_partial_evidence_ready";
}

function buildReportUpdates({ contract, review, reviewPath, canUpdateDryRunReports }) {
  const evidenceId = path.basename(
    reviewPath || "m17-mapping-review-intake-report",
    ".json",
  );

  return contract.flowTargets.map((target) => ({
    targetId: target.targetId,
    type: target.type,
    requiredForDryRun: target.requiredForDryRun,
    status: targetStatus({ target, review, canUpdateDryRunReports }),
    requiredEvidenceKeys: target.requiredEvidenceKeys,
    candidateEvidenceRef: {
      id: evidenceId,
      sourceType: "owner_signoff",
      ref: reviewPath,
      result: canUpdateDryRunReports
        ? "redacted M17 mapping review accepted for dry-run review"
        : "M17 mapping review intake blocked",
    },
    outputRefs: target.outputRefs,
    recordOnly: OWNER_REVIEW_CHECKLIST,
  }));
}

export function validateM17MappingReview({ review, reviewPath, contract }) {
  const blockingReasons = findBlockingReasons({ review, contract });
  const canUpdateDryRunReports = reviewIsStructurallyUsable(
    review,
    contract,
    blockingReasons,
  );
  const reportUpdates = buildReportUpdates({
    contract,
    review,
    reviewPath,
    canUpdateDryRunReports,
  });
  const readyFlowIds = reportUpdates
    .filter((item) => item.status === "candidate_evidence_ready")
    .map((item) => item.targetId);
  const canCloseMappingBlocker =
    canUpdateDryRunReports &&
    readyFlowIds.length === contract.flowTargets.length &&
    blockingReasons.length === 0;

  return {
    version: "m17-mapping-review-intake-result-20260519",
    taskId: "OPS-01",
    sourceTaskId: "M17-DryRun",
    reviewPath,
    reviewVersion: review.version || "missing",
    status: canCloseMappingBlocker
      ? "accepted_for_dryrun_review"
      : canUpdateDryRunReports
        ? "accepted_partial_for_dryrun_review"
        : "blocked_unsafe_review_record",
    canUpdateDryRunReports,
    canCloseMappingBlocker,
    mappingSummary: {
      totalRows: review.mappingReview?.totalRows || 0,
      mappedRows: review.mappingReview?.mappedRows || 0,
      missingAnonymousIds: missingAnonymousIds(review, contract),
      duplicateAnonymousIds: duplicateAnonymousIds(review),
    },
    evidenceSummary: {
      readyFlowIds,
      evidenceKeys: unique(
        [
          ...(review.reviewIds || []),
          review.opsRecordSmoke?.smokeRecordId,
          review.evidenceDirectoryReview?.evidenceId,
        ].filter(Boolean),
      ),
    },
    blockingReasons,
    reportUpdates,
    ownerReviewChecklist: contract.ownerReviewChecklist,
    releaseGateRefs: contract.releaseGateRefs,
  };
}

async function writeContract(repoRoot, outputPath = CONTRACT_PATH) {
  const contract = await buildM17MappingReviewIntakeContract({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function readJsonFile(inputPath) {
  return JSON.parse(await readFile(inputPath, "utf8"));
}

async function validateReviewFromCli({
  repoRoot,
  reviewPath,
  outputPath,
}) {
  const contract = await buildM17MappingReviewIntakeContract({ repoRoot });
  const review = await readJsonFile(reviewPath);
  const result = validateM17MappingReview({
    review,
    reviewPath,
    contract,
  });

  const absoluteOutputPath = path.isAbsolute(outputPath)
    ? outputPath
    : path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(result, null, 2)}\n`);

  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const validateFlagIndex = process.argv.indexOf("--validate");
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath = outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : undefined;

  if (validateFlagIndex >= 0) {
    const reviewPath = process.argv[validateFlagIndex + 1];
    if (!reviewPath || reviewPath.startsWith("--")) {
      throw new Error("--validate requires a review report path");
    }

    const result = await validateReviewFromCli({
      repoRoot: repoRootDefault,
      reviewPath,
      outputPath: outputPath || REVIEW_REPORT_PATH.replace(/\.json$/, "-result.json"),
    });

    if (!result.canUpdateDryRunReports) {
      process.exitCode = 2;
    }
  } else {
    await writeContract(repoRootDefault, outputPath || CONTRACT_PATH);
  }
}
