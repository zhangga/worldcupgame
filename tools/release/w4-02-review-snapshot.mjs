#!/usr/bin/env node

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const SNAPSHOT_PATH = "ops/release/w4-02-review-snapshot.json";
const READINESS_SUMMARY_PATH = "ops/release/w4-02-readiness-summary.json";
const OWNER_HANDOFF_PATH = "ops/release/w4-02-owner-handoff.json";
const COMPLETION_AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const BLOCKER_CROSSWALK_PATH = "ops/release/v1-launch-blocker-crosswalk.json";
const ACTION_QUEUE_PATH = "ops/release/v1-launch-action-queue.json";
const OWNER_NEXT_ACTIONS_PATH = "ops/release/v1-launch-owner-next-actions.json";
const LOCAL_READY_SLICE_PATH = "ops/release/v1-launch-local-ready-slice.json";
const BLOCKING_INPUT_REQUEST_PACK_PATH =
  "ops/release/v1-launch-blocking-input-request-pack.json";
const REVIEW_AT = "2026-05-20T09:00:00+08:00";
const REVIEW_WINDOW_CHECK_AT = "2026-05-20T21:00:00+08:00";

function readJson(repoRoot, relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

function flattenHandoffItems(ownerHandoff) {
  const itemsById = new Map(
    ownerHandoff.owners
      .flatMap((ownerGroup) => ownerGroup.items)
      .map((item) => [item.id, item]),
  );

  return ownerHandoff.handoffOrder.map((itemId) => itemsById.get(itemId));
}

function compactItem(item) {
  const compact = {
    id: item.id,
    name: item.name,
    owner: item.owner,
    status: item.status,
    sourceType: item.sourceType,
    sourcePath: item.sourcePath,
    requiredForProduction: item.requiredForProduction === true,
    action: item.action,
    commands: item.commands || [],
    outputRefs: item.outputRefs || [],
    allowedRecordOnly: item.allowedRecordOnly || [],
    doNotRecord: item.doNotRecord || [],
    fallbackDecision: item.fallbackDecision,
  };

  if (item.remoteSwitch) {
    compact.remoteSwitch = item.remoteSwitch;
  }

  return compact;
}

function buildOwnerAgenda(ownerHandoff) {
  return ownerHandoff.owners.map((ownerGroup) => {
    const requiredItems = ownerGroup.items.filter(
      (item) => item.requiredForProduction === true,
    );
    const grayOnlyItems = ownerGroup.items.filter(
      (item) =>
        item.requiredForProduction !== true && item.sourceType === "platform_flow",
    );
    const parallelOpsItems = ownerGroup.items.filter(
      (item) => item.sourceType === "ops_track",
    );

    return {
      owner: ownerGroup.owner,
      requiredItemCount: requiredItems.length,
      grayOnlyItemCount: grayOnlyItems.length,
      parallelOpsItemCount: parallelOpsItems.length,
      requiredItemIds: requiredItems.map((item) => item.id),
      grayOnlyItemIds: grayOnlyItems.map((item) => item.id),
      parallelOpsItemIds: parallelOpsItems.map((item) => item.id),
      firstOutputRefs: ownerGroup.items[0]?.outputRefs || [],
      firstCommand: ownerGroup.items[0]?.commands?.[0] || "",
    };
  });
}

function reviewWindowStatus(nextReviewAt) {
  const reviewDate = REVIEW_AT.slice(0, 10);
  const nextReviewDate = String(nextReviewAt || "").slice(0, 10);

  if (reviewDate === nextReviewDate) {
    return "due_today";
  }

  return reviewDate > nextReviewDate ? "overdue" : "scheduled";
}

function sameDayReviewAt() {
  return `${REVIEW_AT.slice(0, 10)}T18:00:00+08:00`;
}

function rolloverForStatus(status, nextReviewAt = sameDayReviewAt()) {
  if (status === "overdue") {
    return {
      status: "overdue_no_go_review",
      nextReviewAt,
      action: "schedule_same_day_owner_review",
    };
  }

  return {
    status: "no_rollover_required",
    nextReviewAt,
    action: "continue_scheduled_owner_review",
  };
}

function nextDayReviewAt(checkedAt) {
  const checkedDate = new Date(checkedAt);
  checkedDate.setUTCDate(checkedDate.getUTCDate() + 1);

  return `${checkedDate.toISOString().slice(0, 10)}T18:00:00+08:00`;
}

function reviewWindowStaleness({
  checkedAt = REVIEW_WINDOW_CHECK_AT,
  nextReviewAt,
}) {
  const nextReviewElapsed =
    Date.parse(nextReviewAt) <= Date.parse(checkedAt);

  return {
    checkedAt,
    nextReviewAt,
    status: nextReviewElapsed
      ? "elapsed_no_go_review_window"
      : "active_or_future_no_go_review_window",
    nextReviewElapsed,
    recommendedNextReviewAt: nextReviewElapsed
      ? nextDayReviewAt(checkedAt)
      : nextReviewAt,
    action: nextReviewElapsed
      ? "schedule_next_owner_review_slot"
      : "continue_scheduled_owner_review",
    keepsNoGo: true,
  };
}

function buildReleaseSafetyScanCheckpoint(ownerHandoff) {
  const checkpoint = ownerHandoff.releaseSafetyScan || {};
  const summary = checkpoint.summary || {};
  const policy = checkpoint.policy || {};

  return {
    sourcePath:
      checkpoint.sourcePath || "ops/release/v1-launch-release-safety-scan.json",
    owner: checkpoint.owner || "release owner",
    status: checkpoint.status,
    nextCommand:
      checkpoint.nextCommand ||
      "node tools/release/v1-launch-release-safety-scan.mjs --print",
    policy: {
      scansJsonArtifactsOnly: policy.scansJsonArtifactsOnly === true,
      scansRawEvidenceFiles: policy.scansRawEvidenceFiles === true,
      scansPlaytestMarkdown: policy.scansPlaytestMarkdown === true,
      scansReleaseMarkdownDocs: policy.scansReleaseMarkdownDocs === true,
      scansLongRunHarness: policy.scansLongRunHarness === true,
      scansDataSourceReports: policy.scansDataSourceReports === true,
      scansCocosProfileJson: policy.scansCocosProfileJson === true,
      scansCocosAssetJson: policy.scansCocosAssetJson === true,
      scansClientRuntimeTypeScript:
        policy.scansClientRuntimeTypeScript === true,
      scansCloudBaseRuntimeJavaScript:
        policy.scansCloudBaseRuntimeJavaScript === true,
      scansSharedPackageTypeScript:
        policy.scansSharedPackageTypeScript === true,
      scansToolSupportRuntimeMjs: policy.scansToolSupportRuntimeMjs === true,
      scansPosterPreviewHtml: policy.scansPosterPreviewHtml === true,
      scansReleaseToolingRuntimeMjs:
        policy.scansReleaseToolingRuntimeMjs === true,
      generatedReportsAreNotEvidence:
        policy.generatedReportsAreNotEvidence === true,
      doesNotCloseRequirements: policy.doesNotCloseRequirements === true,
      rawEvidenceCommitted: policy.rawEvidenceCommitted === true,
    },
    summary: {
      scannedArtifactCount: summary.scannedArtifactCount,
      requiredArtifactCount: summary.requiredArtifactCount,
      missingRequiredArtifactCount: summary.missingRequiredArtifactCount,
      violationCount: summary.violationCount,
      rawEvidencePathMatches: summary.rawEvidencePathMatches,
      credentialLeakMatches: summary.credentialLeakMatches,
      privateIdentityMatches: summary.privateIdentityMatches,
      officialOrGamblingMatches: summary.officialOrGamblingMatches,
      rawEvidenceFileCount: summary.rawEvidenceFileCount,
      scannedLaunchSupportJsonArtifactCount:
        summary.scannedLaunchSupportJsonArtifactCount,
      launchSupportJsonViolationCount: summary.launchSupportJsonViolationCount,
      scannedSourceConfigJsonArtifactCount:
        summary.scannedSourceConfigJsonArtifactCount,
      sourceConfigJsonViolationCount: summary.sourceConfigJsonViolationCount,
      scannedCocosProfileJsonArtifactCount:
        summary.scannedCocosProfileJsonArtifactCount,
      cocosProfileJsonViolationCount: summary.cocosProfileJsonViolationCount,
      scannedCocosAssetJsonArtifactCount:
        summary.scannedCocosAssetJsonArtifactCount,
      cocosAssetJsonViolationCount: summary.cocosAssetJsonViolationCount,
      scannedClientRuntimeTypeScriptArtifactCount:
        summary.scannedClientRuntimeTypeScriptArtifactCount,
      clientRuntimeTypeScriptViolationCount:
        summary.clientRuntimeTypeScriptViolationCount,
      scannedCloudBaseRuntimeJavaScriptArtifactCount:
        summary.scannedCloudBaseRuntimeJavaScriptArtifactCount,
      cloudBaseRuntimeJavaScriptViolationCount:
        summary.cloudBaseRuntimeJavaScriptViolationCount,
      scannedSharedPackageTypeScriptArtifactCount:
        summary.scannedSharedPackageTypeScriptArtifactCount,
      sharedPackageTypeScriptViolationCount:
        summary.sharedPackageTypeScriptViolationCount,
      scannedToolSupportRuntimeMjsArtifactCount:
        summary.scannedToolSupportRuntimeMjsArtifactCount,
      toolSupportRuntimeMjsViolationCount:
        summary.toolSupportRuntimeMjsViolationCount,
      scannedPosterPreviewHtmlArtifactCount:
        summary.scannedPosterPreviewHtmlArtifactCount,
      posterPreviewHtmlViolationCount:
        summary.posterPreviewHtmlViolationCount,
      scannedReleaseToolingRuntimeMjsArtifactCount:
        summary.scannedReleaseToolingRuntimeMjsArtifactCount,
      releaseToolingRuntimeMjsViolationCount:
        summary.releaseToolingRuntimeMjsViolationCount,
      scannedMarkdownArtifactCount: summary.scannedMarkdownArtifactCount,
      markdownViolationCount: summary.markdownViolationCount,
      scannedReleaseMarkdownArtifactCount:
        summary.scannedReleaseMarkdownArtifactCount,
      docMarkdownViolationCount: summary.docMarkdownViolationCount,
      scannedHarnessArtifactCount: summary.scannedHarnessArtifactCount,
      harnessViolationCount: summary.harnessViolationCount,
      scannedDataSourceArtifactCount: summary.scannedDataSourceArtifactCount,
      dataSourceViolationCount: summary.dataSourceViolationCount,
      stillNoGo: summary.stillNoGo === true,
    },
  };
}

function buildBlockingInputRequestsCheckpoint(ownerHandoff) {
  const checkpoint = ownerHandoff.blockingInputRequests || {};
  const summary = checkpoint.summary || {};
  const policy = checkpoint.policy || {};
  const reviewWindowCurrentness = ownerHandoff.reviewWindowCurrentness || null;
  const releaseOwnerDowngradeGuard =
    checkpoint.releaseOwnerDowngradeGuard || null;

  return {
    sourcePath: checkpoint.sourcePath || BLOCKING_INPUT_REQUEST_PACK_PATH,
    owner: checkpoint.owner || "release owner",
    status: checkpoint.status,
    nextCommand:
      checkpoint.nextCommand ||
      "node tools/release/v1-launch-blocking-input-request-pack.mjs --print",
    policy: {
      redactedRequestPackOnly: policy.redactedRequestPackOnly === true,
      rawEvidenceCommitted: policy.rawEvidenceCommitted === true,
      generatedReportsAreNotEvidence:
        policy.generatedReportsAreNotEvidence === true,
      doesNotCloseRequirements: policy.doesNotCloseRequirements === true,
      safeForOwnerDispatch: policy.safeForOwnerDispatch === true,
      noCredentialDoesNotMeanNoPrivateInput:
        policy.noCredentialDoesNotMeanNoPrivateInput === true ||
        summary.noCredentialDoesNotMeanNoPrivateInput === true,
      stillNoGo: policy.stillNoGo === true || summary.stillNoGo === true,
    },
    summary: {
      requestCount: summary.requestCount,
      ownerCount: summary.ownerCount,
      externalInputRequestCount: summary.externalInputRequestCount,
      manualEvidenceRequestCount: summary.manualEvidenceRequestCount,
      privateInputRequestCount: summary.privateInputRequestCount,
      dependencyWaitingRequestCount: summary.dependencyWaitingRequestCount,
      releaseDecisionRequestCount: summary.releaseDecisionRequestCount,
      readyWithoutPrivateInputRequestIds:
        summary.readyWithoutPrivateInputRequestIds || [],
      privateInputRequiredRequestIds:
        summary.privateInputRequiredRequestIds || [],
      blockedByExternalInputRequestIds:
        summary.blockedByExternalInputRequestIds || [],
      waitingOnDependencyRequestIds:
        summary.waitingOnDependencyRequestIds || [],
      allRequestsAreRedacted: summary.allRequestsAreRedacted === true,
      noCredentialDoesNotMeanNoPrivateInput:
        summary.noCredentialDoesNotMeanNoPrivateInput === true ||
        policy.noCredentialDoesNotMeanNoPrivateInput === true,
      stillNoGo: summary.stillNoGo === true,
    },
    reviewWindowCurrentness,
    ...(releaseOwnerDowngradeGuard ? { releaseOwnerDowngradeGuard } : {}),
  };
}

export function buildReviewSnapshot({ repoRoot = repoRootDefault } = {}) {
  const readinessSummary = readJson(repoRoot, READINESS_SUMMARY_PATH);
  const ownerHandoff = readJson(repoRoot, OWNER_HANDOFF_PATH);
  const completionAudit = readJson(repoRoot, COMPLETION_AUDIT_PATH);
  const blockerCrosswalk = readJson(repoRoot, BLOCKER_CROSSWALK_PATH);
  const actionQueue = readJson(repoRoot, ACTION_QUEUE_PATH);
  const ownerNextActions = readJson(repoRoot, OWNER_NEXT_ACTIONS_PATH);
  const localReadySlice = readJson(repoRoot, LOCAL_READY_SLICE_PATH);
  const handoffItems = flattenHandoffItems(ownerHandoff);
  const mustCloseBeforeProduction = handoffItems
    .filter((item) => item.requiredForProduction === true)
    .map(compactItem);
  const grayCanStayDisabled = handoffItems
    .filter(
      (item) =>
        item.requiredForProduction !== true && item.sourceType === "platform_flow",
    )
    .map(compactItem);
  const parallelOpsFollowups = handoffItems
    .filter((item) => item.sourceType === "ops_track")
    .map(compactItem);
  const lastScheduledReviewAt =
    readinessSummary.releaseDecision.lastScheduledReviewAt ||
    readinessSummary.releaseDecision.nextReviewAt;
  const nextReviewAt =
    readinessSummary.releaseDecision.nextReviewAt || sameDayReviewAt();
  const reviewStatus = reviewWindowStatus(lastScheduledReviewAt);

  return {
    version: "w4-02-review-snapshot-20260520",
    project: ownerHandoff.project,
    releaseDate: ownerHandoff.releaseDate,
    reviewAt: REVIEW_AT,
    policy: {
      redactedSnapshotOnly: true,
      rawEvidenceCommitted: false,
      sourceOfTruth: OWNER_HANDOFF_PATH,
    },
    releaseDecision: {
      status: readinessSummary.releaseDecision.status,
      reason: readinessSummary.releaseDecision.reason,
      source: READINESS_SUMMARY_PATH,
    },
    reviewWindow: {
      lastScheduledReviewAt,
      nextReviewAt,
      status: reviewStatus,
      action: "hold_no_go_until_required_items_close_or_owner_downgrade",
    },
    rollover: rolloverForStatus(reviewStatus, nextReviewAt),
    reviewWindowStaleness: reviewWindowStaleness({ nextReviewAt }),
    reviewWindowCurrentness: ownerHandoff.reviewWindowCurrentness || null,
    submissionReadiness: ownerHandoff.submissionReadiness || null,
    closureReadiness: ownerHandoff.closureReadiness || null,
    releaseSafetyScan: buildReleaseSafetyScanCheckpoint(ownerHandoff),
    blockingInputRequests: buildBlockingInputRequestsCheckpoint(ownerHandoff),
    completionAudit: {
      status: completionAudit.status,
      canMarkGoalComplete: completionAudit.canMarkGoalComplete,
      canEnterProductionRc: completionAudit.canEnterProductionRc,
      canExpandFullGray: completionAudit.canExpandFullGray,
      openRequiredRequirementIds: (completionAudit.requirements || [])
        .filter(
          (requirement) =>
            requirement.requiredForGoal === true && requirement.status !== "pass",
        )
        .map((requirement) => requirement.id),
      source: COMPLETION_AUDIT_PATH,
    },
    blockerCrosswalk: {
      status: blockerCrosswalk.status,
      openRequiredRequirementCount:
        blockerCrosswalk.summary.openRequiredRequirementCount,
      productionRequiredOpenCount:
        blockerCrosswalk.summary.productionRequiredOpenCount,
      grayExpansionBlocked: blockerCrosswalk.summary.grayExpansionBlocked,
      allOpenRequirementsMappedToOwner:
        blockerCrosswalk.summary.allOpenRequirementsMappedToOwner,
      allValidateCommandsHaveTemplate:
        blockerCrosswalk.summary.allValidateCommandsHaveTemplate,
      allProductionRequiredRowsHaveDowngradePath:
        blockerCrosswalk.summary.allProductionRequiredRowsHaveDowngradePath,
      source: BLOCKER_CROSSWALK_PATH,
    },
    actionQueue: {
      status: actionQueue.status,
      actionCount: actionQueue.summary.actionCount,
      openRequirementIds: actionQueue.summary.openRequirementIds,
      externalInputBlockedCount: actionQueue.summary.externalInputBlockedCount,
      allActionsHaveOwner: actionQueue.summary.allActionsHaveOwner,
      allActionsHaveValidateTemplates:
        actionQueue.summary.allActionsHaveValidateTemplates,
      allActionsHaveTemplateSafety:
        actionQueue.summary.allActionsHaveTemplateSafety,
      allActionTemplateSkeletonsBlocked:
        actionQueue.summary.allActionTemplateSkeletonsBlocked,
      source: ACTION_QUEUE_PATH,
    },
    ownerNextActions: {
      status: ownerNextActions.status,
      ownerCount: ownerNextActions.summary.ownerCount,
      actionCount: ownerNextActions.summary.actionCount,
      readyActionCount: ownerNextActions.summary.readyActionCount,
      privateInputRequiredActionIds:
        ownerNextActions.summary.privateInputRequiredActionIds,
      readyWithoutPrivateInputActionIds:
        ownerNextActions.summary.readyWithoutPrivateInputActionIds,
      blockedByExternalInputActionCount:
        ownerNextActions.summary.blockedByExternalInputActionCount,
      waitingOnDependencyActionCount:
        ownerNextActions.summary.waitingOnDependencyActionCount,
      allActionTemplateSkeletonsBlocked:
        ownerNextActions.summary.allActionTemplateSkeletonsBlocked,
      source: OWNER_NEXT_ACTIONS_PATH,
    },
    localReadySlice: {
      status: localReadySlice.status,
      readyOwnerCount: localReadySlice.summary.readyOwnerCount,
      readyActionCount: localReadySlice.summary.readyActionCount,
      noCredentialRequiredActionIds:
        localReadySlice.summary.noCredentialRequiredActionIds,
      privateInputRequiredActionIds:
        localReadySlice.summary.privateInputRequiredActionIds,
      readyWithoutPrivateInputActionIds:
        localReadySlice.summary.readyWithoutPrivateInputActionIds,
      allReadyActionTemplateSkeletonsBlocked:
        localReadySlice.summary.allReadyActionTemplateSkeletonsBlocked,
      stillNoGo: localReadySlice.summary.stillNoGo,
      source: LOCAL_READY_SLICE_PATH,
    },
    counts: {
      owners: ownerHandoff.counts.owners,
      mustCloseBeforeProduction: mustCloseBeforeProduction.length,
      grayCanStayDisabled: grayCanStayDisabled.length,
      parallelOpsFollowups: parallelOpsFollowups.length,
      ownersWithRequiredItems: ownerHandoff.owners.filter((ownerGroup) =>
        ownerGroup.items.some((item) => item.requiredForProduction === true),
      ).length,
    },
    mustCloseBeforeProduction,
    grayCanStayDisabled,
    parallelOpsFollowups,
    ownerAgenda: buildOwnerAgenda(ownerHandoff),
    reviewChecklist: [
      "Run the owner handoff commands only in approved dev, staging, WDT, or real-device contexts.",
      "Use ops/release/v1-launch-blocker-crosswalk.json to verify each open requirement has an owner, validate command, template, and downgrade path.",
      "Use ops/release/v1-launch-action-queue.json and ops/release/v1-launch-owner-next-actions.json to route owner work without closing evidence gaps.",
      "Use ops/release/v1-launch-local-ready-slice.json only for current no-credential actions; stillNoGo=true remains until live/WDT/Feishu evidence or owner downgrade is accepted.",
      "Review submissionReadiness and closureReadiness before owner writeback; releasePreflightGuards must keep release safety and blocking input freshness visible.",
      "Review ops/release/v1-launch-release-safety-scan.json before go/no-go; violationCount must stay 0, but stillNoGo=true remains until evidence closes.",
      "Treat templateSafety as a skeleton rejection boundary: template skeletons must stay blocked and are not evidence.",
      "Write back only redacted evidence ids, request-id summaries, owner conclusions, and fallback decisions.",
      "Keep production no-go while any mustCloseBeforeProduction item remains blocked, needs_review, or pass_local without owner downgrade.",
      "Keep optional gray-only switches disabled unless their platform evidence is accepted.",
      "Keep M17 Dry Run and 100+ gray expansion blocked until OPS-01 mapping review intake and OPS-02 readiness guard are accepted.",
    ],
    generatedFrom: [
      READINESS_SUMMARY_PATH,
      OWNER_HANDOFF_PATH,
      COMPLETION_AUDIT_PATH,
      BLOCKER_CROSSWALK_PATH,
      ACTION_QUEUE_PATH,
      OWNER_NEXT_ACTIONS_PATH,
      LOCAL_READY_SLICE_PATH,
      BLOCKING_INPUT_REQUEST_PACK_PATH,
    ],
  };
}

function writeSnapshot(repoRoot, outputPath = SNAPSHOT_PATH) {
  const snapshot = buildReviewSnapshot({ repoRoot });
  const absolutePath = path.join(repoRoot, outputPath);

  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, `${JSON.stringify(snapshot, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : SNAPSHOT_PATH;

  writeSnapshot(repoRootDefault, outputPath);
}
