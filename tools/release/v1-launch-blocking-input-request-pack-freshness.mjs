#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH =
  "ops/release/v1-launch-blocking-input-request-pack-freshness.json";
const REQUEST_PACK_PATH =
  "ops/release/v1-launch-blocking-input-request-pack.json";
const COMPLETION_AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const OWNER_HANDOFF_PATH = "ops/release/w4-02-owner-handoff.json";
const REVIEW_SNAPSHOT_PATH = "ops/release/w4-02-review-snapshot.json";

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function requestIdsFromPack(pack) {
  return (pack.requests || []).map((request) => request.requestId);
}

function arraysEqual(left = [], right = []) {
  return (
    left.length === right.length &&
    left.every((item, index) => item === right[index])
  );
}

function summaryCore(summary = {}) {
  return {
    requestCount: summary.requestCount,
    ownerCount: summary.ownerCount,
    externalInputRequestCount: summary.externalInputRequestCount,
    manualEvidenceRequestCount: summary.manualEvidenceRequestCount,
    privateInputRequestCount: summary.privateInputRequestCount,
    dependencyWaitingRequestCount: summary.dependencyWaitingRequestCount,
    releaseDecisionRequestCount: summary.releaseDecisionRequestCount,
    stillNoGo: summary.stillNoGo === true,
  };
}

function currentnessCore(currentness = {}) {
  return {
    sourcePath: currentness.sourcePath,
    status: currentness.status,
    checkedAt: currentness.checkedAt,
    priorRecommendedNextReviewAt: currentness.priorRecommendedNextReviewAt,
    priorRecommendationElapsed: currentness.priorRecommendationElapsed,
    recommendedNextReviewAt: currentness.recommendedNextReviewAt,
    keepsNoGo: currentness.keepsNoGo === true,
    stillNoGo: currentness.stillNoGo === true,
  };
}

function currentnessMatches(left, right) {
  return (
    Boolean(left?.recommendedNextReviewAt) &&
    JSON.stringify(currentnessCore(left)) === JSON.stringify(currentnessCore(right))
  );
}

function guardsMatch(left, right) {
  return (
    Boolean(left?.status) &&
    JSON.stringify(left) === JSON.stringify(right)
  );
}

function coreMatchesPack(checkpoint, pack) {
  return (
    checkpoint?.sourcePath === REQUEST_PACK_PATH &&
    checkpoint?.status === pack.status &&
    JSON.stringify(summaryCore(checkpoint?.summary)) ===
      JSON.stringify(summaryCore(pack.summary))
  );
}

function preservesNoClosePolicy(checkpoint) {
  const policy = checkpoint?.policy || {};
  const summary = checkpoint?.summary || {};

  return (
    policy.rawEvidenceCommitted === false &&
    policy.generatedReportsAreNotEvidence === true &&
    policy.doesNotCloseRequirements === true &&
    summary.stillNoGo === true
  );
}

function privateInputPolicyMatchesPack(checkpoint, pack) {
  const policy = checkpoint?.policy || {};
  const summary = checkpoint?.summary || {};
  const packSummary = pack.summary || {};

  return (
    policy.noCredentialDoesNotMeanNoPrivateInput === true &&
    summary.noCredentialDoesNotMeanNoPrivateInput === true &&
    arraysEqual(
      summary.readyWithoutPrivateInputRequestIds || [],
      packSummary.readyWithoutPrivateInputRequestIds || [],
    ) &&
    arraysEqual(
      summary.privateInputRequiredRequestIds || [],
      packSummary.privateInputRequiredRequestIds || [],
    )
  );
}

function buildBlockingReasons({
  requestIdsMatchCompletionAudit,
  sourceCompletionAuditMatchesCurrent,
  ownerHandoffMatchesPack,
  reviewSnapshotMatchesPack,
  completionAuditCheckpointMatchesPack,
  releaseDecisionReviewWindowCurrentnessMatches,
  blockingInputCheckpointReviewWindowCurrentnessMatches,
  releaseOwnerDowngradeGuardMatches,
  noCredentialPrivateInputPolicyMatches,
  allEntryPointsUseSameSourcePath,
  allEntryPointsPreserveNoClosePolicy,
}) {
  return [
    requestIdsMatchCompletionAudit
      ? ""
      : "request pack request ids do not match current completion audit blocking ids",
    sourceCompletionAuditMatchesCurrent
      ? ""
      : "request pack sourceCompletionAudit does not match current completion audit",
    ownerHandoffMatchesPack
      ? ""
      : "owner handoff blockingInputRequests checkpoint is stale or missing",
    reviewSnapshotMatchesPack
      ? ""
      : "review snapshot blockingInputRequests checkpoint is stale or missing",
    completionAuditCheckpointMatchesPack
      ? ""
      : "completion audit blockingInputRequests checkpoint is stale or missing",
    releaseDecisionReviewWindowCurrentnessMatches
      ? ""
      : "release decision review-window currentness is stale or missing across request pack entrypoints",
    blockingInputCheckpointReviewWindowCurrentnessMatches
      ? ""
      : "blocking input request checkpoint review-window currentness is stale or missing",
    releaseOwnerDowngradeGuardMatches
      ? ""
      : "release-owner downgrade guard is stale or missing across blocking input request entrypoints",
    noCredentialPrivateInputPolicyMatches
      ? ""
      : "blocking input request checkpoints lost no-credential/private-input policy alignment",
    allEntryPointsUseSameSourcePath
      ? ""
      : "blocking input request checkpoints do not point at the same source pack",
    allEntryPointsPreserveNoClosePolicy
      ? ""
      : "one or more blocking input request checkpoints lost no-close policy",
  ].filter(Boolean);
}

export async function buildV1LaunchBlockingInputRequestPackFreshness({
  repoRoot = repoRootDefault,
} = {}) {
  const [pack, audit, ownerHandoff, reviewSnapshot] = await Promise.all([
    readJson(repoRoot, REQUEST_PACK_PATH),
    readJson(repoRoot, COMPLETION_AUDIT_PATH),
    readJson(repoRoot, OWNER_HANDOFF_PATH),
    readJson(repoRoot, REVIEW_SNAPSHOT_PATH),
  ]);
  const requestPackRequestIds = requestIdsFromPack(pack);
  const completionAuditBlockingRequirementIds =
    audit.blockingRequirementIds || [];
  const requestIdsMatchCompletionAudit = arraysEqual(
    requestPackRequestIds,
    completionAuditBlockingRequirementIds,
  );
  const sourceCompletionAuditMatchesCurrent =
    pack.sourceCompletionAudit?.status === audit.status &&
    pack.sourceCompletionAudit?.canMarkGoalComplete ===
      audit.canMarkGoalComplete &&
    pack.sourceCompletionAudit?.canEnterProductionRc ===
      audit.canEnterProductionRc &&
    pack.sourceCompletionAudit?.canExpandFullGray ===
      audit.canExpandFullGray &&
    arraysEqual(
      pack.sourceCompletionAudit?.blockingRequirementIds || [],
      completionAuditBlockingRequirementIds,
    );
  const ownerHandoffMatchesPack = coreMatchesPack(
    ownerHandoff.blockingInputRequests,
    pack,
  );
  const reviewSnapshotMatchesPack = coreMatchesPack(
    reviewSnapshot.blockingInputRequests,
    pack,
  );
  const completionAuditCheckpointMatchesPack = coreMatchesPack(
    audit.blockingInputRequests,
    pack,
  );
  const releaseDecisionRequest = (pack.requests || []).find(
    (request) => request.requestId === "release_decision_guard",
  );
  const releaseDecisionAuditRequirement = (audit.requirements || []).find(
    (requirement) => requirement.id === "release_decision_guard",
  );
  const releaseDecisionReviewWindowCurrentness =
    releaseDecisionRequest?.reviewWindowCurrentness || null;
  const releaseOwnerDowngradeGuard =
    releaseDecisionRequest?.releaseOwnerDowngradeGuard || null;
  const releaseDecisionReviewWindowCurrentnessMatches = [
    audit.reviewWindowCurrentness,
    releaseDecisionAuditRequirement?.reviewWindowCurrentness,
    ownerHandoff.reviewWindowCurrentness,
    reviewSnapshot.reviewWindowCurrentness,
    reviewSnapshot.blockingInputRequests?.reviewWindowCurrentness,
  ].every((checkpoint) =>
    currentnessMatches(releaseDecisionReviewWindowCurrentness, checkpoint),
  );
  const blockingInputCheckpointReviewWindowCurrentnessMatches = [
    ownerHandoff.blockingInputRequests?.reviewWindowCurrentness,
    reviewSnapshot.blockingInputRequests?.reviewWindowCurrentness,
    audit.blockingInputRequests?.reviewWindowCurrentness,
  ].every((checkpoint) =>
    currentnessMatches(releaseDecisionReviewWindowCurrentness, checkpoint),
  );
  const releaseOwnerDowngradeGuardMatches = [
    releaseDecisionAuditRequirement?.releaseOwnerDowngradeGuard,
    ownerHandoff.blockingInputRequests?.releaseOwnerDowngradeGuard,
    reviewSnapshot.blockingInputRequests?.releaseOwnerDowngradeGuard,
    audit.blockingInputRequests?.releaseOwnerDowngradeGuard,
  ].every((checkpoint) =>
    guardsMatch(releaseOwnerDowngradeGuard, checkpoint),
  );
  const checkpoints = [
    ownerHandoff.blockingInputRequests,
    reviewSnapshot.blockingInputRequests,
    audit.blockingInputRequests,
  ];
  const allEntryPointsUseSameSourcePath = checkpoints.every(
    (checkpoint) => checkpoint?.sourcePath === REQUEST_PACK_PATH,
  );
  const allEntryPointsPreserveNoClosePolicy =
    checkpoints.every(preservesNoClosePolicy);
  const noCredentialPrivateInputPolicyMatches = [
    pack,
    ...checkpoints,
  ].every((checkpoint) => privateInputPolicyMatchesPack(checkpoint, pack));
  const blockingReasons = buildBlockingReasons({
    requestIdsMatchCompletionAudit,
    sourceCompletionAuditMatchesCurrent,
    ownerHandoffMatchesPack,
    reviewSnapshotMatchesPack,
    completionAuditCheckpointMatchesPack,
    releaseDecisionReviewWindowCurrentnessMatches,
    blockingInputCheckpointReviewWindowCurrentnessMatches,
    releaseOwnerDowngradeGuardMatches,
    noCredentialPrivateInputPolicyMatches,
    allEntryPointsUseSameSourcePath,
    allEntryPointsPreserveNoClosePolicy,
  });

  return {
    version: "v1-launch-blocking-input-request-pack-freshness-20260523",
    project: pack.project,
    releaseDate: pack.releaseDate,
    generatedAt: "2026-05-23T18:45:00.000+08:00",
    status: blockingReasons.length === 0 ? "pass" : "stale_or_blocked",
    policy: {
      redactedFreshnessOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      stillNoGo: true,
    },
    generatedFrom: [
      REQUEST_PACK_PATH,
      COMPLETION_AUDIT_PATH,
      OWNER_HANDOFF_PATH,
      REVIEW_SNAPSHOT_PATH,
    ],
    sourceRefs: {
      requestPack: REQUEST_PACK_PATH,
      completionAudit: COMPLETION_AUDIT_PATH,
      ownerHandoff: OWNER_HANDOFF_PATH,
      reviewSnapshot: REVIEW_SNAPSHOT_PATH,
    },
    summary: {
      requestCount: pack.summary?.requestCount,
      requestPackRequestIds,
      completionAuditBlockingRequirementIds,
      requestIdsMatchCompletionAudit,
      sourceCompletionAuditMatchesCurrent,
      ownerHandoffMatchesPack,
      reviewSnapshotMatchesPack,
      completionAuditCheckpointMatchesPack,
      releaseDecisionReviewWindowCurrentnessMatches,
      blockingInputCheckpointReviewWindowCurrentnessMatches,
      releaseOwnerDowngradeGuardMatches,
      releaseOwnerDowngradeStatus: releaseOwnerDowngradeGuard?.status || "",
      releaseOwnerDowngradeResultPresent:
        releaseOwnerDowngradeGuard?.resultPresent === true,
      releaseOwnerDowngradeBlockingReasonCount:
        (releaseOwnerDowngradeGuard?.resultValidationReasons || []).length,
      releaseDecisionRecommendedNextReviewAt:
        releaseDecisionReviewWindowCurrentness?.recommendedNextReviewAt || "",
      noCredentialPrivateInputPolicyMatches,
      allEntryPointsUseSameSourcePath,
      allEntryPointsPreserveNoClosePolicy,
      blockingReasonCount: blockingReasons.length,
      stillNoGo: true,
    },
    blockingReasons,
    stillNoGo: true,
    doesNotCloseRequirements: true,
  };
}

export async function writeV1LaunchBlockingInputRequestPackFreshness({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
} = {}) {
  const freshness = await buildV1LaunchBlockingInputRequestPackFreshness({
    repoRoot,
  });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(freshness, null, 2)}\n`);

  return freshness;
}

function parseArgs(argv) {
  const args = {
    output: OUTPUT_PATH,
    print: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];

    if (value === "--output") {
      args.output = argv[index + 1] || OUTPUT_PATH;
      index += 1;
    } else if (value === "--print") {
      args.print = true;
    }
  }

  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const freshness = await writeV1LaunchBlockingInputRequestPackFreshness({
    outputPath: args.output,
  });

  if (args.print) {
    process.stdout.write(`${JSON.stringify(freshness, null, 2)}\n`);
  } else {
    process.stdout.write(`Wrote ${args.output}\n`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
