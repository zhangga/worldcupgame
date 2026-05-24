import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

const EXPECTED_STAMP = "20260520";
const REVIEW_AT = "2026-05-20T09:00:00+08:00";
const LAST_SCHEDULED_REVIEW_AT = "2026-05-19T18:00:00+08:00";
const NEXT_REVIEW_AT = "2026-05-20T18:00:00+08:00";
const ROLLOVER_STATUS = "overdue_no_go_review";

const artifactPaths = {
  checklist: "ops/release/w4-02-rc-checklist.json",
  readinessSummary: "ops/release/w4-02-readiness-summary.json",
  ownerHandoff: "ops/release/w4-02-owner-handoff.json",
  ownerTemplatePack: "ops/release/w4-02-owner-review-template-pack.json",
  reviewSnapshot: "ops/release/w4-02-review-snapshot.json",
  releaseGuard: "ops/release/w4-02-release-decision-guard.json",
  completionAudit: "ops/release/v1-launch-completion-audit.json",
  blockerCrosswalk: "ops/release/v1-launch-blocker-crosswalk.json",
  actionQueue: "ops/release/v1-launch-action-queue.json",
  ownerNextActions: "ops/release/v1-launch-owner-next-actions.json",
  localReadySlice: "ops/release/v1-launch-local-ready-slice.json",
  w0ExternalClosureReadiness: "ops/release/w0-external-closure-readiness.json",
  w0ExternalReviewDraftPack:
    "ops/release/v1-launch-w0-external-review-draft-pack.json",
  w0ExternalSubmissionIntegrity:
    "ops/release/v1-launch-w0-external-submission-integrity.json",
  opsClosureReadiness: "ops/release/v1-launch-ops-closure-readiness.json",
  opsReviewDraftPack: "ops/release/v1-launch-ops-review-draft-pack.json",
  opsSubmissionIntegrity:
    "ops/release/v1-launch-ops-submission-integrity.json",
  opsDecisionDraftPack: "ops/release/v1-launch-ops-decision-draft-pack.json",
  opsDecisionSubmissionIntegrity:
    "ops/release/v1-launch-ops-decision-submission-integrity.json",
  submissionReadinessIndex:
    "ops/release/v1-launch-submission-readiness-index.json",
  closureReadinessIndex:
    "ops/release/v1-launch-closure-readiness-index.json",
  releaseSafetyScan: "ops/release/v1-launch-release-safety-scan.json",
  guiSubmissionIntegrity:
    "ops/release/v1-launch-gui-submission-integrity.json",
  guiClosureReadiness: "ops/release/v1-launch-gui-closure-readiness.json",
  guiReviewDraftPack: "ops/release/v1-launch-gui-review-draft-pack.json",
  m17OpsClosureReadiness:
    "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
};
const RELEASE_OWNER_DOWNGRADE_RESULT_PATH =
  "ops/release/w4-02-release-owner-downgrade-intake-result.json";

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

function assertVersionStamp(name, artifact) {
  assert.equal(
    String(artifact.version || "").includes(EXPECTED_STAMP),
    true,
    `${name} should carry the ${EXPECTED_STAMP} release artifact stamp`,
  );
}

const artifacts = Object.fromEntries(
  Object.entries(artifactPaths).map(([name, relativePath]) => [
    name,
    readJson(relativePath),
  ]),
);

for (const [name, artifact] of Object.entries(artifacts)) {
  assertVersionStamp(name, artifact);
}

assert.equal(artifacts.checklist.updatedAt, REVIEW_AT);
assert.equal(artifacts.readinessSummary.updatedAt, REVIEW_AT);
assert.equal(artifacts.ownerHandoff.updatedAt, REVIEW_AT);
assert.equal(artifacts.reviewSnapshot.reviewAt, REVIEW_AT);
assert.equal(artifacts.releaseGuard.reviewedAt, REVIEW_AT);
assert.equal(artifacts.completionAudit.generatedAt, "2026-05-20T01:00:00.000Z");
assert.equal(
  artifacts.blockerCrosswalk.generatedAt,
  "2026-05-20T00:00:00.000+08:00",
);
assert.equal(
  artifacts.actionQueue.generatedAt,
  "2026-05-20T02:00:00.000+08:00",
);
assert.equal(
  artifacts.ownerNextActions.generatedAt,
  "2026-05-20T03:00:00.000+08:00",
);
assert.equal(
  artifacts.localReadySlice.generatedAt,
  "2026-05-20T04:00:00.000+08:00",
);
assert.equal(
  artifacts.w0ExternalClosureReadiness.generatedAt,
  "2026-05-20T11:00:00.000+08:00",
);
assert.equal(
  artifacts.w0ExternalReviewDraftPack.generatedAt,
  "2026-05-20T14:00:00.000+08:00",
);
assert.equal(
  artifacts.w0ExternalSubmissionIntegrity.generatedAt,
  "2026-05-20T18:00:00.000+08:00",
);
assert.equal(
  artifacts.opsClosureReadiness.generatedAt,
  "2026-05-20T12:00:00.000+08:00",
);
assert.equal(
  artifacts.opsReviewDraftPack.generatedAt,
  "2026-05-20T13:00:00.000+08:00",
);
assert.equal(
  artifacts.opsSubmissionIntegrity.generatedAt,
  "2026-05-20T19:00:00.000+08:00",
);
assert.equal(
  artifacts.opsDecisionDraftPack.generatedAt,
  "2026-05-20T15:00:00.000+08:00",
);
assert.equal(
  artifacts.submissionReadinessIndex.generatedAt,
  "2026-05-20T21:00:00.000+08:00",
);
assert.equal(
  artifacts.closureReadinessIndex.generatedAt,
  "2026-05-20T22:30:00.000+08:00",
);
assert.equal(
  artifacts.releaseSafetyScan.generatedAt,
  "2026-05-20T16:00:00.000+08:00",
);
assert.equal(
  artifacts.guiSubmissionIntegrity.generatedAt,
  "2026-05-20T17:00:00.000+08:00",
);
assert.equal(
  artifacts.guiClosureReadiness.generatedAt,
  "2026-05-20T08:00:00.000+08:00",
);
assert.equal(
  artifacts.guiReviewDraftPack.generatedAt,
  "2026-05-20T10:00:00.000+08:00",
);
assert.equal(
  artifacts.m17OpsClosureReadiness.generatedAt,
  "2026-05-20T08:30:00.000+08:00",
);

for (const [name, artifact] of [
  ["checklist", artifacts.checklist],
  ["readinessSummary", artifacts.readinessSummary],
  ["ownerHandoff", artifacts.ownerHandoff],
]) {
  assert.equal(
    artifact.releaseDecision.lastScheduledReviewAt,
    LAST_SCHEDULED_REVIEW_AT,
    `${name} should preserve the stale review slot as lastScheduledReviewAt`,
  );
  assert.equal(
    artifact.releaseDecision.nextReviewAt,
    NEXT_REVIEW_AT,
    `${name} should point owner review to the current rollover slot`,
  );
  assert.equal(
    artifact.releaseDecision.rolloverStatus,
    ROLLOVER_STATUS,
    `${name} should expose overdue no-go rollover status`,
  );
}

assert.deepEqual(artifacts.reviewSnapshot.reviewWindow, {
  lastScheduledReviewAt: LAST_SCHEDULED_REVIEW_AT,
  nextReviewAt: NEXT_REVIEW_AT,
  status: "overdue",
  action: "hold_no_go_until_required_items_close_or_owner_downgrade",
});
assert.deepEqual(artifacts.reviewSnapshot.rollover, {
  status: ROLLOVER_STATUS,
  nextReviewAt: NEXT_REVIEW_AT,
  action: "schedule_same_day_owner_review",
});
assert.deepEqual(artifacts.reviewSnapshot.reviewWindowStaleness, {
  checkedAt: "2026-05-20T21:00:00+08:00",
  nextReviewAt: NEXT_REVIEW_AT,
  status: "elapsed_no_go_review_window",
  nextReviewElapsed: true,
  recommendedNextReviewAt: "2026-05-21T18:00:00+08:00",
  action: "schedule_next_owner_review_slot",
  keepsNoGo: true,
});

const recordedStatus = artifacts.checklist.releaseDecision.status;
assert.equal(recordedStatus, "no_go_to_production");
assert.equal(artifacts.readinessSummary.releaseDecision.status, recordedStatus);
assert.equal(artifacts.ownerHandoff.releaseDecision.status, recordedStatus);
assert.equal(artifacts.reviewSnapshot.releaseDecision.status, recordedStatus);
assert.equal(artifacts.releaseGuard.recordedDecision.status, recordedStatus);
assert.equal(artifacts.releaseGuard.computedDecision.status, recordedStatus);
assert.equal(artifacts.releaseGuard.statusMatchesComputed, true);
assert.equal(artifacts.releaseGuard.canEnterProductionRc, false);
assert.equal(
  artifacts.releaseGuard.generatedFrom.includes(artifactPaths.releaseSafetyScan),
  true,
);
assert.deepEqual(artifacts.releaseGuard.releaseSafetyScanGuard, {
  status: artifacts.releaseSafetyScan.status,
  sourcePath: artifactPaths.releaseSafetyScan,
  violationCount: artifacts.releaseSafetyScan.summary.violationCount,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
});
assert.deepEqual(artifacts.releaseGuard.releaseOwnerDowngradeGuard, {
  status: "not_recorded",
  resultPresent: false,
  resultValidationReasons: [
    "release-owner downgrade intake result is missing",
  ],
  canSatisfyReleaseGuardDowngradePath: false,
  canSatisfyCurrentProductionBlockers: false,
  acceptedProductionItemIds: [],
  acceptedProductionEvidenceIndexPaths: [],
  missingCurrentProductionItemIds: artifacts.releaseGuard.requiredOpenItemIds,
  missingCurrentProductionEvidenceIndexPaths:
    artifacts.releaseGuard.evidenceIndexGuard.openIndexPaths,
  sourceRef: RELEASE_OWNER_DOWNGRADE_RESULT_PATH,
});
assert.equal(artifacts.completionAudit.status, "not_complete");
assert.equal(artifacts.completionAudit.canEnterProductionRc, false);
assert.equal(artifacts.completionAudit.canExpandFullGray, false);

assert.equal(
  artifacts.readinessSummary.generatedFrom.includes(artifactPaths.checklist),
  true,
);
assert.equal(
  artifacts.ownerHandoff.generatedFrom.includes(artifactPaths.readinessSummary),
  true,
);
assert.equal(
  artifacts.ownerHandoff.generatedFrom.includes(
    artifactPaths.submissionReadinessIndex,
  ),
  true,
);
assert.equal(
  artifacts.ownerHandoff.generatedFrom.includes(
    artifactPaths.closureReadinessIndex,
  ),
  true,
);
assert.equal(
  artifacts.ownerHandoff.generatedFrom.includes(artifactPaths.releaseSafetyScan),
  true,
);
assert.equal(
  artifacts.ownerHandoff.submissionReadiness.sourcePath,
  artifactPaths.submissionReadinessIndex,
);
assert.equal(
  artifacts.ownerHandoff.submissionReadiness.status,
  artifacts.submissionReadinessIndex.status,
);
assert.deepEqual(
  artifacts.ownerHandoff.submissionReadiness.summary.blockedRequirementIds,
  artifacts.submissionReadinessIndex.summary.blockedRequirementIds,
);
assert.equal(
  artifacts.ownerHandoff.submissionReadiness.policy.stillNoGo,
  true,
);
assert.equal(
  artifacts.ownerHandoff.closureReadiness.sourcePath,
  artifactPaths.closureReadinessIndex,
);
assert.equal(
  artifacts.ownerHandoff.closureReadiness.status,
  artifacts.closureReadinessIndex.status,
);
assert.deepEqual(
  artifacts.ownerHandoff.closureReadiness.summary.blockedRequirementIds,
  artifacts.closureReadinessIndex.summary.blockedRequirementIds,
);
assert.equal(
  artifacts.ownerHandoff.closureReadiness.policy.stillNoGo,
  true,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.sourcePath,
  artifactPaths.releaseSafetyScan,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.status,
  artifacts.releaseSafetyScan.status,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.summary.violationCount,
  artifacts.releaseSafetyScan.summary.violationCount,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.summary.scannedMarkdownArtifactCount,
  artifacts.releaseSafetyScan.summary.scannedMarkdownArtifactCount,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.summary.scannedHarnessArtifactCount,
  artifacts.releaseSafetyScan.summary.scannedHarnessArtifactCount,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.summary.markdownViolationCount,
  artifacts.releaseSafetyScan.summary.markdownViolationCount,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.summary.harnessViolationCount,
  artifacts.releaseSafetyScan.summary.harnessViolationCount,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.summary.scannedDataSourceArtifactCount,
  artifacts.releaseSafetyScan.summary.scannedDataSourceArtifactCount,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.summary.dataSourceViolationCount,
  artifacts.releaseSafetyScan.summary.dataSourceViolationCount,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.summary.stillNoGo,
  true,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.policy.scansPlaytestMarkdown,
  true,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.policy.scansLongRunHarness,
  true,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.policy.scansDataSourceReports,
  true,
);
assert.equal(
  artifacts.ownerHandoff.releaseSafetyScan.policy.doesNotCloseRequirements,
  true,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.sourcePath,
  artifactPaths.releaseSafetyScan,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.status,
  artifacts.ownerHandoff.releaseSafetyScan.status,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.summary.violationCount,
  artifacts.releaseSafetyScan.summary.violationCount,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.summary.scannedMarkdownArtifactCount,
  artifacts.releaseSafetyScan.summary.scannedMarkdownArtifactCount,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.summary.scannedHarnessArtifactCount,
  artifacts.releaseSafetyScan.summary.scannedHarnessArtifactCount,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.summary.markdownViolationCount,
  artifacts.releaseSafetyScan.summary.markdownViolationCount,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.summary.harnessViolationCount,
  artifacts.releaseSafetyScan.summary.harnessViolationCount,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.summary.scannedDataSourceArtifactCount,
  artifacts.releaseSafetyScan.summary.scannedDataSourceArtifactCount,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.summary.dataSourceViolationCount,
  artifacts.releaseSafetyScan.summary.dataSourceViolationCount,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.summary.stillNoGo,
  true,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.policy.scansPlaytestMarkdown,
  true,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.policy.scansLongRunHarness,
  true,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.policy.scansDataSourceReports,
  true,
);
assert.equal(
  artifacts.reviewSnapshot.releaseSafetyScan.policy.doesNotCloseRequirements,
  true,
);
assert.equal(
  artifacts.ownerTemplatePack.generatedFrom.includes(artifactPaths.ownerHandoff),
  true,
);
assert.equal(
  artifacts.reviewSnapshot.generatedFrom.includes(artifactPaths.ownerHandoff),
  true,
);
assert.equal(
  artifacts.reviewSnapshot.generatedFrom.includes(artifactPaths.completionAudit),
  true,
);
assert.equal(
  artifacts.releaseGuard.generatedFrom.includes(artifactPaths.reviewSnapshot),
  true,
);
assert.equal(
  artifacts.releaseGuard.generatedFrom.includes(
    RELEASE_OWNER_DOWNGRADE_RESULT_PATH,
  ),
  true,
);
assert.equal(
  artifacts.completionAudit.generatedFrom.includes(artifactPaths.releaseGuard),
  true,
);
assert.equal(
  artifacts.blockerCrosswalk.policy.sourceOfTruth,
  artifactPaths.completionAudit,
);
assert.equal(
  artifacts.actionQueue.policy.sourceOfTruth,
  artifactPaths.completionAudit,
);
assert.equal(
  artifacts.actionQueue.generatedFrom.includes(artifactPaths.blockerCrosswalk),
  true,
);
assert.equal(
  artifacts.actionQueue.generatedFrom.includes(artifactPaths.ownerHandoff),
  true,
);
assert.equal(
  artifacts.ownerNextActions.policy.sourceOfTruth,
  artifactPaths.actionQueue,
);
assert.equal(
  artifacts.ownerNextActions.generatedFrom.includes(artifactPaths.actionQueue),
  true,
);
assert.equal(
  artifacts.localReadySlice.policy.sourceOfTruth,
  artifactPaths.ownerNextActions,
);
assert.equal(
  artifacts.localReadySlice.generatedFrom.includes(artifactPaths.ownerNextActions),
  true,
);
assert.equal(
  artifacts.localReadySlice.generatedFrom.includes(artifactPaths.completionAudit),
  true,
);
assert.equal(
  artifacts.w0ExternalClosureReadiness.generatedFrom.includes(
    "ops/release/w0-external-readiness-snapshot.json",
  ),
  true,
);
assert.equal(
  artifacts.w0ExternalClosureReadiness.generatedFrom.includes(
    "ops/release/w0-01-cloudbase-live-evidence-index.json",
  ),
  true,
);
assert.equal(
  artifacts.w0ExternalClosureReadiness.generatedFrom.includes(
    "ops/release/w0-02-data-source-live-evidence-index.json",
  ),
  true,
);
assert.equal(
  artifacts.w0ExternalReviewDraftPack.generatedFrom.includes(
    "ops/release/w4-02-owner-review-template-pack.json",
  ),
  true,
);
assert.equal(
  artifacts.w0ExternalReviewDraftPack.generatedFrom.includes(
    "ops/release/w0-external-closure-readiness.json",
  ),
  true,
);
assert.equal(
  artifacts.w0ExternalSubmissionIntegrity.generatedFrom.includes(
    "ops/release/v1-launch-w0-external-review-draft-pack.json",
  ),
  true,
);
assert.equal(
  artifacts.w0ExternalSubmissionIntegrity.generatedFrom.includes(
    "ops/release/w0-external-closure-readiness.json",
  ),
  true,
);
assert.equal(artifacts.w0ExternalSubmissionIntegrity.summary.stillNoGo, true);
assert.equal(
  artifacts.opsClosureReadiness.generatedFrom.includes(
    "ops/release/w3-02-telemetry-live-evidence-index.json",
  ),
  true,
);
assert.equal(
  artifacts.opsClosureReadiness.generatedFrom.includes(
    "ops/release/w3-04-staging-load-evidence-index.json",
  ),
  true,
);
assert.equal(
  artifacts.opsClosureReadiness.generatedFrom.includes(
    "ops/release/w4-02-platform-evidence-index.json",
  ),
  true,
);
assert.equal(
  artifacts.opsReviewDraftPack.generatedFrom.includes(
    "ops/release/w4-02-owner-review-template-pack.json",
  ),
  true,
);
assert.equal(
  artifacts.opsReviewDraftPack.generatedFrom.includes(
    "ops/release/v1-launch-ops-closure-readiness.json",
  ),
  true,
);
assert.equal(
  artifacts.opsDecisionDraftPack.generatedFrom.includes(
    "ops/release/w4-02-owner-review-template-pack.json",
  ),
  true,
);
assert.equal(
  artifacts.opsDecisionDraftPack.generatedFrom.includes(
    "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
  ),
  true,
);
assert.equal(
  artifacts.opsDecisionDraftPack.generatedFrom.includes(
    "ops/release/w4-02-release-decision-guard.json",
  ),
  true,
);
assert.equal(
  artifacts.opsDecisionSubmissionIntegrity.generatedFrom.includes(
    "ops/release/v1-launch-ops-decision-draft-pack.json",
  ),
  true,
);
assert.equal(
  artifacts.opsDecisionSubmissionIntegrity.generatedFrom.includes(
    "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
  ),
  true,
);
assert.equal(
  artifacts.opsDecisionSubmissionIntegrity.generatedFrom.includes(
    "ops/release/w4-02-release-decision-guard.json",
  ),
  true,
);
assert.equal(artifacts.opsDecisionSubmissionIntegrity.summary.stillNoGo, true);
assert.deepEqual(artifacts.submissionReadinessIndex.generatedFrom, [
  "ops/release/v1-launch-gui-submission-integrity.json",
  "ops/release/v1-launch-w0-external-submission-integrity.json",
  "ops/release/v1-launch-ops-submission-integrity.json",
  "ops/release/v1-launch-ops-decision-submission-integrity.json",
]);
assert.equal(artifacts.submissionReadinessIndex.summary.submissionCount, 12);
assert.equal(artifacts.submissionReadinessIndex.summary.stillNoGo, true);
assert.deepEqual(artifacts.closureReadinessIndex.generatedFrom, [
  "ops/release/v1-launch-gui-closure-readiness.json",
  "ops/release/w0-external-closure-readiness.json",
  "ops/release/v1-launch-ops-closure-readiness.json",
  "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
  "ops/release/v1-launch-submission-readiness-index.json",
]);
assert.equal(
  artifacts.closureReadinessIndex.releasePreflightGuards.sourceIndexPath,
  "ops/release/v1-launch-submission-readiness-index.json",
);
assert.equal(artifacts.closureReadinessIndex.summary.requirementCount, 8);
assert.equal(artifacts.closureReadinessIndex.summary.stillNoGo, true);
assert.equal(
  artifacts.releaseSafetyScan.generatedFrom.includes(
    "ops/release/v1-launch-completion-audit.json",
  ),
  true,
);
assert.equal(artifacts.releaseSafetyScan.summary.violationCount, 0);
assert.equal(artifacts.releaseSafetyScan.summary.rawEvidenceFileCount, 0);
assert.equal(artifacts.releaseSafetyScan.summary.markdownViolationCount, 0);
assert.equal(artifacts.releaseSafetyScan.summary.harnessViolationCount, 0);
assert.equal(artifacts.releaseSafetyScan.summary.dataSourceViolationCount, 0);
assert.equal(
  artifacts.releaseSafetyScan.summary.scannedMarkdownArtifactCount >= 1,
  true,
);
assert.equal(artifacts.releaseSafetyScan.summary.scannedHarnessArtifactCount, 2);
assert.equal(artifacts.releaseSafetyScan.summary.scannedDataSourceArtifactCount, 0);
assert.deepEqual(artifacts.releaseSafetyScan.rawEvidenceFiles, []);
assert.equal(
  artifacts.releaseSafetyScan.generatedFrom.includes("ops/playtest/**/evidence/*"),
  true,
);
assert.equal(
  artifacts.releaseSafetyScan.generatedFrom.includes("ops/playtest/**/*.md"),
  true,
);
assert.equal(
  artifacts.releaseSafetyScan.generatedFrom.includes("task_list.json"),
  true,
);
assert.equal(
  artifacts.releaseSafetyScan.generatedFrom.includes("progress.md"),
  true,
);
assert.equal(
  artifacts.releaseSafetyScan.generatedFrom.includes("ops/data-source/**/*.json"),
  true,
);
assert.equal(
  artifacts.guiSubmissionIntegrity.generatedFrom.includes(
    "ops/release/v1-launch-gui-review-draft-pack.json",
  ),
  true,
);
assert.equal(
  artifacts.guiSubmissionIntegrity.generatedFrom.includes(
    "ops/release/v1-launch-gui-closure-readiness.json",
  ),
  true,
);
assert.equal(artifacts.guiSubmissionIntegrity.summary.stillNoGo, true);
assert.equal(
  artifacts.guiClosureReadiness.generatedFrom.includes(
    "ops/release/v1-launch-gui-owner-checklist.json",
  ),
  true,
);
assert.equal(
  artifacts.guiReviewDraftPack.generatedFrom.includes(
    "ops/release/v1-launch-gui-owner-checklist.json",
  ),
  true,
);
assert.equal(
  artifacts.guiReviewDraftPack.generatedFrom.includes(
    "ops/release/w4-02-owner-review-template-pack.json",
  ),
  true,
);
assert.equal(
  artifacts.m17OpsClosureReadiness.generatedFrom.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
  ),
  true,
);

assert.deepEqual(
  artifacts.reviewSnapshot.completionAudit.openRequiredRequirementIds,
  artifacts.completionAudit.blockingRequirementIds,
);
assert.equal(
  artifacts.reviewSnapshot.blockerCrosswalk.openRequiredRequirementCount,
  artifacts.blockerCrosswalk.summary.openRequiredRequirementCount,
);
assert.equal(
  artifacts.reviewSnapshot.blockerCrosswalk.productionRequiredOpenCount,
  artifacts.blockerCrosswalk.summary.productionRequiredOpenCount,
);
assert.deepEqual(
  artifacts.actionQueue.summary.openRequirementIds,
  artifacts.completionAudit.blockingRequirementIds,
);
assert.equal(
  artifacts.actionQueue.summary.actionCount,
  artifacts.blockerCrosswalk.summary.openRequiredRequirementCount,
);
assert.equal(
  artifacts.ownerNextActions.summary.actionCount,
  artifacts.actionQueue.summary.actionCount,
);
assert.equal(
  artifacts.ownerNextActions.summary.ownerCount,
  artifacts.actionQueue.summary.ownerCount,
);
assert.equal(
  artifacts.localReadySlice.summary.readyActionCount,
  artifacts.ownerNextActions.summary.readyActionCount,
);
assert.equal(
  artifacts.localReadySlice.summary.noCredentialRequiredActionIds.length,
  artifacts.ownerNextActions.summary.readyActionCount,
);
assert.equal(artifacts.localReadySlice.summary.stillNoGo, true);

const serialized = JSON.stringify(artifacts);
assert.equal(
  /w4-02-rc-checklist-20260518|w4-02-readiness-summary-20260518|w4-02-owner-handoff-20260518|w4-02-release-decision-guard-20260519|v1-launch-completion-audit-20260519/.test(
    serialized,
  ),
  false,
  "release artifacts should not retain stale version stamps",
);
assert.equal(
  /"nextReviewAt":"2026-05-19T18:00:00\+08:00"/.test(serialized),
  false,
  "the old owner review slot may only appear as lastScheduledReviewAt",
);
assert.equal(
  /ops\/playtest\/[^"'\s]+\/evidence\/[^"'\s]+\.(?:png|jpe?g|gif|webp|mp4|mov|m4v|avi|zip)\b/i.test(
    serialized,
  ),
  false,
);
assert.equal(/API[_-]?KEY=|TOKEN=|SECRET=|SESSION_KEY=|openid|unionid/i.test(serialized), false);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

console.log("W4-02 release artifact freshness passed");
