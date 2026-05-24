import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildOwnerHandoff } from "./w4-02-owner-handoff.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const stagingLoadReviewCommand =
  "node tools/release/w3-04-staging-load-review-intake.mjs --validate ops/release/w3-04-staging-load-review-intake-report.json --output ops/release/w3-04-staging-load-review-intake-result.json";
const telemetryLiveReviewCommand =
  "node tools/release/w3-02-telemetry-live-review-intake.mjs --validate ops/release/w3-02-telemetry-live-review-intake-report.json --output ops/release/w3-02-telemetry-live-review-intake-result.json";
const cloudbaseLiveReviewCommand =
  "node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json";
const dataSourceLiveReviewCommand =
  "node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json";
const pkGuiReviewCommand =
  "node tools/release/w2-03-pk-gui-review-intake.mjs --validate ops/release/w2-03-pk-gui-review-intake-report.json --output ops/release/w2-03-pk-gui-review-intake-result.json";
const m17MappingReviewCommand =
  "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json";
const m17DryRunGuardCommand =
  "node tools/release/m17-dryrun-readiness-guard.mjs";
const releaseOwnerDowngradeCommand =
  "node tools/release/w4-02-release-owner-downgrade-intake.mjs --validate ops/release/w4-02-release-owner-downgrade-intake-report.json --output ops/release/w4-02-release-owner-downgrade-intake-result.json";
const w0ExternalReadinessCurrentnessCommand =
  "node tools/release/w0-external-readiness-currentness.mjs --print";
const w0ExternalReadinessProbeCommand =
  "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print";
const w0ExternalLegacyProbeCommand =
  "node tools/release/w0-external-readiness-snapshot.mjs --print";
const w0ExternalSubmissionIntegrityCommand =
  "node tools/release/v1-launch-w0-external-submission-integrity.mjs --print";
const guiEvidencePreflightCommand =
  "node tools/release/v1-launch-gui-evidence-preflight.mjs --print";
const guiSubmissionIntegrityCommand =
  "node tools/release/v1-launch-gui-submission-integrity.mjs --print";
const opsSubmissionIntegrityCommand =
  "node tools/release/v1-launch-ops-submission-integrity.mjs --print";
const opsDecisionSubmissionIntegrityCommand =
  "node tools/release/v1-launch-ops-decision-submission-integrity.mjs --print";
const submissionReadinessIndexCommand =
  "node tools/release/v1-launch-submission-readiness-index.mjs --print";
const closureReadinessIndexCommand =
  "node tools/release/v1-launch-closure-readiness-index.mjs --print";
const releaseSafetyScanCommand =
  "node tools/release/v1-launch-release-safety-scan.mjs --print";
const blockingInputRequestPackCommand =
  "node tools/release/v1-launch-blocking-input-request-pack.mjs --print";
const guiEvidencePreflightOutput = "ops/release/v1-launch-gui-evidence-preflight.json";
const guiSubmissionIntegrityOutput =
  "ops/release/v1-launch-gui-submission-integrity.json";
const w0ExternalSubmissionIntegrityOutput =
  "ops/release/v1-launch-w0-external-submission-integrity.json";
const opsSubmissionIntegrityOutput =
  "ops/release/v1-launch-ops-submission-integrity.json";
const opsDecisionSubmissionIntegrityOutput =
  "ops/release/v1-launch-ops-decision-submission-integrity.json";
const submissionReadinessIndexOutput =
  "ops/release/v1-launch-submission-readiness-index.json";
const closureReadinessIndexOutput =
  "ops/release/v1-launch-closure-readiness-index.json";
const releaseSafetyScanOutput =
  "ops/release/v1-launch-release-safety-scan.json";
const blockingInputRequestPackOutput =
  "ops/release/v1-launch-blocking-input-request-pack.json";
const releaseOwnerDowngradeContract =
  "ops/release/w4-02-release-owner-downgrade-intake-contract.json";
const releaseOwnerDowngradeResult =
  "ops/release/w4-02-release-owner-downgrade-intake-result.json";
const expectedReviewWindowStaleness = {
  sourcePath: "ops/release/w4-02-readiness-summary.json",
  owner: "release owner",
  checkedAt: "2026-05-20T21:00:00+08:00",
  nextReviewAt: "2026-05-20T18:00:00+08:00",
  status: "elapsed_no_go_review_window",
  nextReviewElapsed: true,
  recommendedNextReviewAt: "2026-05-21T18:00:00+08:00",
  action: "schedule_next_owner_review_slot",
  keepsNoGo: true,
  nextAction:
    "manual: schedule release owner no-go review at 2026-05-21T18:00:00+08:00 before go/no-go or downgrade decision",
};
const expectedReviewWindowCurrentness = {
  sourcePath: "ops/release/v1-launch-review-window-currentness.json",
  owner: "release owner",
  status: "review_window_recheck_required",
  checkedAt: "2026-05-24T09:00:00+08:00",
  priorRecommendedNextReviewAt: "2026-05-21T18:00:00+08:00",
  priorRecommendationElapsed: true,
  recommendedNextReviewAt: "2026-05-24T18:00:00+08:00",
  keepsNoGo: true,
  stillNoGo: true,
  nextAction:
    "manual: schedule release owner no-go review at 2026-05-24T18:00:00+08:00 before go/no-go or downgrade decision",
};
const expectedReleaseSafetyScanGuard = {
  status: "pass",
  sourcePath: "ops/release/v1-launch-release-safety-scan.json",
  violationCount: 0,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
};
const expectedBlockingInputRequestFreshnessGuard = {
  status: "pass",
  sourcePath: "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
  requestCount: 9,
  blockingReasonCount: 0,
  noCredentialPrivateInputPolicyMatches: true,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
};

const handoff = buildOwnerHandoff({ repoRoot });
const persisted = readJson("ops/release/w4-02-owner-handoff.json");
const readinessSummary = readJson("ops/release/w4-02-readiness-summary.json");
const submissionReadinessIndex = readJson(submissionReadinessIndexOutput);
const closureReadinessIndex = readJson(closureReadinessIndexOutput);
const releaseSafetyScan = readJson(releaseSafetyScanOutput);
const blockingInputRequestPack = readJson(blockingInputRequestPackOutput);
const releaseDecisionRequest = blockingInputRequestPack.requests.find(
  (request) => request.requestId === "release_decision_guard",
);

assert.deepEqual(persisted, handoff);
assert.equal(handoff.version, "w4-02-owner-handoff-20260520");
assert.equal(handoff.project, "夏日足球杯");
assert.equal(handoff.releaseDate, "2026-06-11");
assert.equal(handoff.updatedAt, "2026-05-20T09:00:00+08:00");
assert.equal(handoff.releaseDecision.status, "no_go_to_production");
assert.equal(
  handoff.releaseDecision.lastScheduledReviewAt,
  "2026-05-19T18:00:00+08:00",
);
assert.equal(handoff.releaseDecision.nextReviewAt, "2026-05-20T18:00:00+08:00");
assert.equal(handoff.releaseDecision.rolloverStatus, "overdue_no_go_review");
assert.equal(
  handoff.releaseDecision.source,
  "ops/release/w4-02-readiness-summary.json",
);
assert.equal(handoff.policy.redactedHandoffOnly, true);
assert.equal(handoff.policy.rawEvidenceCommitted, false);
assert.equal(
  handoff.policy.sourceOfTruth,
  "ops/release/w4-02-readiness-summary.json",
);
assert.equal(handoff.policy.aggregateSubmissionReadinessOnly, true);
assert.equal(handoff.policy.aggregateClosureReadinessOnly, true);
assert.equal(handoff.policy.reviewWindowStalenessOnly, true);
assert.equal(handoff.policy.releaseSafetyScanOnly, true);
assert.deepEqual(
  handoff.reviewWindowStaleness,
  expectedReviewWindowStaleness,
  "owner handoff should expose the elapsed no-go review window before release decisions",
);
assert.deepEqual(
  handoff.reviewWindowCurrentness,
  expectedReviewWindowCurrentness,
  "owner handoff should expose the current 2026-05-23 no-go review recommendation before release decisions",
);
assert.equal(
  handoff.generatedFrom.includes(submissionReadinessIndexOutput),
  true,
  "owner handoff should cite the aggregate submission readiness index",
);
assert.equal(
  handoff.generatedFrom.includes(closureReadinessIndexOutput),
  true,
  "owner handoff should cite the aggregate closure readiness index",
);
assert.equal(
  handoff.generatedFrom.includes(releaseSafetyScanOutput),
  true,
  "owner handoff should cite the release artifact safety scan",
);
assert.equal(
  handoff.generatedFrom.includes(blockingInputRequestPackOutput),
  true,
  "owner handoff should cite the blocking input request pack",
);
assert.equal(
  handoff.submissionReadiness.sourcePath,
  submissionReadinessIndexOutput,
);
assert.equal(
  handoff.submissionReadiness.status,
  submissionReadinessIndex.status,
);
assert.equal(
  handoff.submissionReadiness.nextCommand,
  submissionReadinessIndexCommand,
);
assert.equal(handoff.submissionReadiness.summary.submissionCount, 12);
assert.deepEqual(
  handoff.submissionReadiness.summary.blockedRequirementIds,
  submissionReadinessIndex.summary.blockedRequirementIds,
);
assert.deepEqual(
  handoff.submissionReadiness.summary.blockedGuardIds,
  submissionReadinessIndex.summary.blockedGuardIds,
);
assert.equal(handoff.submissionReadiness.policy.doesNotCloseRequirements, true);
assert.equal(handoff.submissionReadiness.policy.canApplyAutomatically, false);
assert.equal(handoff.submissionReadiness.policy.stillNoGo, true);
assert.deepEqual(
  handoff.submissionReadiness.releasePreflightGuards,
  {
    ...submissionReadinessIndex.releasePreflightGuards,
    releaseSafetyScanGuard: expectedReleaseSafetyScanGuard,
    blockingInputRequestFreshnessGuard:
      expectedBlockingInputRequestFreshnessGuard,
  },
);
assert.deepEqual(
  handoff.submissionReadiness.releasePreflightGuards.releaseSafetyScanGuard,
  expectedReleaseSafetyScanGuard,
);
assert.deepEqual(
  handoff.submissionReadiness.releasePreflightGuards
    .blockingInputRequestFreshnessGuard,
  expectedBlockingInputRequestFreshnessGuard,
);
assert.equal(
  handoff.closureReadiness.sourcePath,
  closureReadinessIndexOutput,
);
assert.equal(
  handoff.closureReadiness.status,
  closureReadinessIndex.status,
);
assert.equal(
  handoff.closureReadiness.nextCommand,
  closureReadinessIndexCommand,
);
assert.equal(handoff.closureReadiness.summary.requirementCount, 8);
assert.deepEqual(
  handoff.closureReadiness.summary.blockedRequirementIds,
  closureReadinessIndex.summary.blockedRequirementIds,
);
assert.deepEqual(
  handoff.closureReadiness.summary.blockedGuardIds,
  closureReadinessIndex.summary.blockedGuardIds,
);
assert.equal(
  handoff.closureReadiness.summary.canProceedToAllClosureWriteback,
  false,
);
assert.equal(handoff.closureReadiness.policy.doesNotCloseRequirements, true);
assert.equal(handoff.closureReadiness.policy.canApplyAutomatically, false);
assert.equal(handoff.closureReadiness.policy.stillNoGo, true);
assert.deepEqual(
  handoff.closureReadiness.releasePreflightGuards,
  {
    ...closureReadinessIndex.releasePreflightGuards,
    releaseSafetyScanGuard: expectedReleaseSafetyScanGuard,
    blockingInputRequestFreshnessGuard:
      expectedBlockingInputRequestFreshnessGuard,
  },
);
assert.deepEqual(
  handoff.closureReadiness.releasePreflightGuards.releaseSafetyScanGuard,
  expectedReleaseSafetyScanGuard,
);
assert.deepEqual(
  handoff.closureReadiness.releasePreflightGuards
    .blockingInputRequestFreshnessGuard,
  expectedBlockingInputRequestFreshnessGuard,
);
assert.equal(handoff.releaseSafetyScan.sourcePath, releaseSafetyScanOutput);
assert.equal(handoff.releaseSafetyScan.status, releaseSafetyScan.status);
assert.equal(handoff.releaseSafetyScan.nextCommand, releaseSafetyScanCommand);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedArtifactCount,
  releaseSafetyScan.summary.scannedArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.requiredArtifactCount,
  releaseSafetyScan.summary.requiredArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.violationCount,
  releaseSafetyScan.summary.violationCount,
);
assert.equal(handoff.releaseSafetyScan.summary.violationCount, 0);
assert.equal(
  handoff.releaseSafetyScan.summary.rawEvidenceFileCount,
  releaseSafetyScan.summary.rawEvidenceFileCount,
);
assert.equal(handoff.releaseSafetyScan.summary.rawEvidenceFileCount, 0);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedLaunchSupportJsonArtifactCount,
  releaseSafetyScan.summary.scannedLaunchSupportJsonArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedLaunchSupportJsonArtifactCount,
  6,
);
assert.equal(
  handoff.releaseSafetyScan.summary.launchSupportJsonViolationCount,
  releaseSafetyScan.summary.launchSupportJsonViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.launchSupportJsonViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedSourceConfigJsonArtifactCount,
  releaseSafetyScan.summary.scannedSourceConfigJsonArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedSourceConfigJsonArtifactCount,
  11,
);
assert.equal(
  handoff.releaseSafetyScan.summary.sourceConfigJsonViolationCount,
  releaseSafetyScan.summary.sourceConfigJsonViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.sourceConfigJsonViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedCocosProfileJsonArtifactCount,
  releaseSafetyScan.summary.scannedCocosProfileJsonArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedCocosProfileJsonArtifactCount,
  10,
);
assert.equal(
  handoff.releaseSafetyScan.summary.cocosProfileJsonViolationCount,
  releaseSafetyScan.summary.cocosProfileJsonViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.cocosProfileJsonViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedCocosAssetJsonArtifactCount,
  releaseSafetyScan.summary.scannedCocosAssetJsonArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedCocosAssetJsonArtifactCount,
  81,
);
assert.equal(
  handoff.releaseSafetyScan.summary.cocosAssetJsonViolationCount,
  releaseSafetyScan.summary.cocosAssetJsonViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.cocosAssetJsonViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedClientRuntimeTypeScriptArtifactCount,
  releaseSafetyScan.summary.scannedClientRuntimeTypeScriptArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedClientRuntimeTypeScriptArtifactCount,
  62,
);
assert.equal(
  handoff.releaseSafetyScan.summary.clientRuntimeTypeScriptViolationCount,
  releaseSafetyScan.summary.clientRuntimeTypeScriptViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.clientRuntimeTypeScriptViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedCloudBaseRuntimeJavaScriptArtifactCount,
  releaseSafetyScan.summary.scannedCloudBaseRuntimeJavaScriptArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedCloudBaseRuntimeJavaScriptArtifactCount,
  18,
);
assert.equal(
  handoff.releaseSafetyScan.summary.cloudBaseRuntimeJavaScriptViolationCount,
  releaseSafetyScan.summary.cloudBaseRuntimeJavaScriptViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.cloudBaseRuntimeJavaScriptViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedSharedPackageTypeScriptArtifactCount,
  releaseSafetyScan.summary.scannedSharedPackageTypeScriptArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedSharedPackageTypeScriptArtifactCount,
  29,
);
assert.equal(
  handoff.releaseSafetyScan.summary.sharedPackageTypeScriptViolationCount,
  releaseSafetyScan.summary.sharedPackageTypeScriptViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.sharedPackageTypeScriptViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedToolSupportRuntimeMjsArtifactCount,
  releaseSafetyScan.summary.scannedToolSupportRuntimeMjsArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedToolSupportRuntimeMjsArtifactCount,
  6,
);
assert.equal(
  handoff.releaseSafetyScan.summary.toolSupportRuntimeMjsViolationCount,
  releaseSafetyScan.summary.toolSupportRuntimeMjsViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.toolSupportRuntimeMjsViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedPosterPreviewHtmlArtifactCount,
  releaseSafetyScan.summary.scannedPosterPreviewHtmlArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedPosterPreviewHtmlArtifactCount,
  1,
);
assert.equal(
  handoff.releaseSafetyScan.summary.posterPreviewHtmlViolationCount,
  releaseSafetyScan.summary.posterPreviewHtmlViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.posterPreviewHtmlViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedReleaseToolingRuntimeMjsArtifactCount,
  releaseSafetyScan.summary.scannedReleaseToolingRuntimeMjsArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedReleaseToolingRuntimeMjsArtifactCount,
  48,
);
assert.equal(
  handoff.releaseSafetyScan.summary.releaseToolingRuntimeMjsViolationCount,
  releaseSafetyScan.summary.releaseToolingRuntimeMjsViolationCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.releaseToolingRuntimeMjsViolationCount,
  0,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedMarkdownArtifactCount,
  releaseSafetyScan.summary.scannedMarkdownArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.markdownViolationCount,
  releaseSafetyScan.summary.markdownViolationCount,
);
assert.equal(handoff.releaseSafetyScan.summary.markdownViolationCount, 0);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedReleaseMarkdownArtifactCount,
  releaseSafetyScan.summary.scannedReleaseMarkdownArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedReleaseMarkdownArtifactCount,
  52,
);
assert.equal(
  handoff.releaseSafetyScan.summary.docMarkdownViolationCount,
  releaseSafetyScan.summary.docMarkdownViolationCount,
);
assert.equal(handoff.releaseSafetyScan.summary.docMarkdownViolationCount, 0);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedHarnessArtifactCount,
  releaseSafetyScan.summary.scannedHarnessArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.harnessViolationCount,
  releaseSafetyScan.summary.harnessViolationCount,
);
assert.equal(handoff.releaseSafetyScan.summary.harnessViolationCount, 0);
assert.equal(
  handoff.releaseSafetyScan.summary.scannedDataSourceArtifactCount,
  releaseSafetyScan.summary.scannedDataSourceArtifactCount,
);
assert.equal(
  handoff.releaseSafetyScan.summary.dataSourceViolationCount,
  releaseSafetyScan.summary.dataSourceViolationCount,
);
assert.equal(handoff.releaseSafetyScan.summary.dataSourceViolationCount, 0);
assert.equal(handoff.releaseSafetyScan.summary.stillNoGo, true);
assert.equal(
  handoff.releaseSafetyScan.policy.scansJsonArtifactsOnly,
  false,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansRawEvidenceFiles,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansPlaytestMarkdown,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansReleaseMarkdownDocs,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansLongRunHarness,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansDataSourceReports,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansCocosProfileJson,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansCocosAssetJson,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansClientRuntimeTypeScript,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansCloudBaseRuntimeJavaScript,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansSharedPackageTypeScript,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansToolSupportRuntimeMjs,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansPosterPreviewHtml,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.scansReleaseToolingRuntimeMjs,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.doesNotCloseRequirements,
  true,
);
assert.equal(
  handoff.blockingInputRequests.sourcePath,
  blockingInputRequestPackOutput,
);
assert.equal(
  handoff.blockingInputRequests.status,
  blockingInputRequestPack.status,
);
assert.equal(
  handoff.blockingInputRequests.nextCommand,
  blockingInputRequestPackCommand,
);
assert.equal(
  handoff.blockingInputRequests.policy.doesNotCloseRequirements,
  true,
);
assert.equal(
  handoff.blockingInputRequests.policy.generatedReportsAreNotEvidence,
  true,
);
assert.equal(
  handoff.blockingInputRequests.policy.safeForOwnerDispatch,
  true,
);
assert.equal(
  handoff.blockingInputRequests.policy.noCredentialDoesNotMeanNoPrivateInput,
  true,
);
assert.equal(
  handoff.blockingInputRequests.summary.requestCount,
  blockingInputRequestPack.summary.requestCount,
);
assert.equal(handoff.blockingInputRequests.summary.requestCount, 9);
assert.equal(
  handoff.blockingInputRequests.summary.ownerCount,
  blockingInputRequestPack.summary.ownerCount,
);
assert.equal(
  handoff.blockingInputRequests.summary.externalInputRequestCount,
  2,
);
assert.equal(
  handoff.blockingInputRequests.summary.manualEvidenceRequestCount,
  2,
);
assert.equal(
  handoff.blockingInputRequests.summary.privateInputRequestCount,
  1,
);
assert.equal(
  handoff.blockingInputRequests.summary.dependencyWaitingRequestCount,
  4,
);
assert.equal(
  handoff.blockingInputRequests.summary.releaseDecisionRequestCount,
  1,
);
assert.equal(
  handoff.blockingInputRequests.summary.allRequestsAreRedacted,
  true,
);
assert.equal(handoff.blockingInputRequests.summary.stillNoGo, true);
assert.deepEqual(
  handoff.blockingInputRequests.reviewWindowCurrentness,
  expectedReviewWindowCurrentness,
  "blocking input checkpoint should carry the current release-owner review-window recommendation",
);
assert.equal(
  handoff.blockingInputRequests.reviewWindowCurrentness.recommendedNextReviewAt,
  "2026-05-24T18:00:00+08:00",
);
assert.equal(
  handoff.blockingInputRequests.reviewWindowCurrentness.stillNoGo,
  true,
);
assert.deepEqual(
  handoff.blockingInputRequests.releaseOwnerDowngradeGuard,
  releaseDecisionRequest.releaseOwnerDowngradeGuard,
  "blocking input checkpoint should expose the release-owner downgrade guard from the release decision request",
);
assert.deepEqual(
  handoff.blockingInputRequests.summary.readyWithoutPrivateInputRequestIds,
  ["wave1_gui_evidence", "ux_game_feel_review"],
);
assert.deepEqual(
  handoff.blockingInputRequests.summary.privateInputRequiredRequestIds,
  ["ops_m17_mapping_review"],
);
assert.equal(
  handoff.blockingInputRequests.summary.noCredentialDoesNotMeanNoPrivateInput,
  true,
);
assert.equal(
  handoff.releaseSafetyScan.policy.generatedReportsAreNotEvidence,
  true,
);

assert.deepEqual(
  handoff.handoffOrder,
  [
    ...readinessSummary.nextReviewQueue,
    ...readinessSummary.parallelOpsReviewQueue,
  ].map((item) => item.id),
);
assert.equal(handoff.handoffOrder[0], "cloudbase_live_smoke");
assert.equal(handoff.handoffOrder.at(-1), "m17_mapping_review");
assert.deepEqual(handoff.ownerOrder, [
  "C",
  "D",
  "E",
  "观测负责人",
  "压测负责人",
  "社交传播负责人",
  "商业化负责人",
  "A",
]);

assert.equal(
  handoff.counts.handoffItems,
  readinessSummary.nextReviewQueue.length +
    readinessSummary.parallelOpsReviewQueue.length,
);
assert.equal(handoff.counts.requiredForProductionItems, 10);
assert.equal(handoff.counts.grayOnlyItems, 4);

const items = handoff.owners.flatMap((owner) => owner.items);
assert.equal(items.length, handoff.handoffOrder.length);

for (const item of items) {
  assert.equal(typeof item.owner, "string");
  assert.equal(item.owner.length > 0, true);
  assert.match(item.status, /^(blocked|needs_review|pass_local)$/);
  assert.equal(Array.isArray(item.operatorSteps), true);
  assert.equal(
    item.operatorSteps.length >= 3,
    true,
    `${item.id} should include concrete operator steps`,
  );
  assert.equal(Array.isArray(item.allowedRecordOnly), true);
  assert.equal(
    item.allowedRecordOnly.includes("evidence id"),
    true,
    `${item.id} should record redacted evidence ids`,
  );
  assert.equal(
    item.allowedRecordOnly.includes("owner conclusion"),
    true,
    `${item.id} should record owner conclusions`,
  );
  assert.equal(Array.isArray(item.doNotRecord), true);
  assert.equal(
    item.doNotRecord.includes("raw evidence file"),
    true,
    `${item.id} should ban raw evidence files in repository`,
  );
  assert.equal(Array.isArray(item.outputRefs), true);
  assert.equal(item.outputRefs.length > 0, true);
  assert.equal(typeof item.fallbackDecision, "string");
  assert.equal(item.fallbackDecision.length > 0, true);
}

for (const item of items.filter(
  (candidate) =>
    candidate.requiredForProduction === true &&
    candidate.action.includes("record_owner_downgrade"),
)) {
  assert.equal(
    item.primaryCommands.includes(releaseOwnerDowngradeCommand),
    false,
    `${item.id} primary commands should not include the release-owner downgrade alternative`,
  );
  assert.equal(
    item.downgradeCommands.includes(releaseOwnerDowngradeCommand),
    true,
    `${item.id} should expose the release-owner downgrade intake command separately`,
  );
  assert.equal(
    item.downgradeCommands.includes(opsDecisionSubmissionIntegrityCommand),
    true,
    `${item.id} should expose OPS decision submission integrity after downgrade separately`,
  );
  assert.equal(
    item.downgradeOutputRefs.includes(releaseOwnerDowngradeContract),
    true,
    `${item.id} should cite the release-owner downgrade contract separately`,
  );
  assert.equal(
    item.downgradeOutputRefs.includes(releaseOwnerDowngradeResult),
    true,
    `${item.id} should cite the release-owner downgrade result separately`,
  );
  assert.equal(
    item.commands.includes(releaseOwnerDowngradeCommand),
    true,
    `${item.id} should expose the release-owner downgrade intake command`,
  );
  assert.equal(
    item.commands.includes(opsDecisionSubmissionIntegrityCommand),
    true,
    `${item.id} should run OPS decision submission integrity after release-owner downgrade intake`,
  );
  assert.equal(
    item.outputRefs.includes(releaseOwnerDowngradeContract),
    true,
    `${item.id} should cite the release-owner downgrade intake contract`,
  );
  assert.equal(
    item.outputRefs.includes(releaseOwnerDowngradeResult),
    true,
    `${item.id} should cite the release-owner downgrade intake result`,
  );
  assert.equal(
    item.outputRefs.includes(opsDecisionSubmissionIntegrityOutput),
    true,
    `${item.id} should cite OPS decision submission integrity`,
  );
}

const cloudbase = items.find((item) => item.id === "cloudbase_live_smoke");
assert.equal(cloudbase.owner, "C");
assert.equal(cloudbase.sourceType, "rc_gate");
assert.equal(cloudbase.requiredForProduction, true);
assert.equal(
  cloudbase.commands.some((command) =>
    command.includes("tools/seed/w0-01-cloudbase-live-smoke-suite.mjs"),
  ),
  true,
);
assert.equal(
  cloudbase.commands.some((command) =>
    command.includes("tools/release/w0-external-readiness-snapshot.test.mjs"),
  ),
  true,
  "CloudBase live handoff should run the W0 external readiness snapshot preflight",
);
assert.equal(
  cloudbase.commands.some((command) =>
    command.includes(w0ExternalReadinessProbeCommand),
  ),
  true,
  "CloudBase live handoff should print the current W0 external readiness probe for operators",
);
assert.equal(
  cloudbase.commands.includes(w0ExternalReadinessCurrentnessCommand),
  true,
  "CloudBase live handoff should check W0 external currentness before live commands",
);
assert.equal(cloudbase.commands.includes(w0ExternalLegacyProbeCommand), false);
assert.equal(
  cloudbase.commands.indexOf(w0ExternalReadinessCurrentnessCommand) <
    cloudbase.commands.indexOf(w0ExternalReadinessProbeCommand),
  true,
  "CloudBase live handoff should run currentness before the dated readiness probe",
);
assert.equal(
  cloudbase.commands.some((command) =>
    command.includes("tools/release/w0-01-live-smoke-report-intake.mjs --validate") &&
    command.includes("--output ops/release/w0-01-live-smoke-report-intake-result.<env>.json"),
  ),
  true,
);
assert.equal(
  cloudbase.commands.some((command) =>
    command.includes(cloudbaseLiveReviewCommand),
  ),
  true,
  "CloudBase live handoff should run W0-01 review intake CLI",
);
assert.equal(
  cloudbase.commands.includes(w0ExternalSubmissionIntegrityCommand),
  true,
  "CloudBase live handoff should run W0 external submission integrity before evidence-index writeback",
);
assert.equal(
  cloudbase.outputRefs.includes("ops/release/w0-01-cloudbase-live-evidence-index.json"),
  true,
);
assert.equal(
  cloudbase.outputRefs.includes(
    "ops/release/w0-01-cloudbase-live-review-intake-contract.json",
  ),
  true,
);
assert.equal(
  cloudbase.outputRefs.includes(
    "ops/release/w0-01-cloudbase-live-review-intake-result.json",
  ),
  true,
  "CloudBase live handoff should cite W0-01 review intake result",
);
assert.equal(
  cloudbase.outputRefs.includes("ops/release/w0-01-live-smoke-report-intake-contract.json"),
  true,
);
assert.equal(
  cloudbase.outputRefs.includes("ops/release/w0-01-live-smoke-report-intake-result.<env>.json"),
  true,
);
assert.equal(
  cloudbase.outputRefs.includes(w0ExternalSubmissionIntegrityOutput),
  true,
  "CloudBase live handoff should cite W0 external submission integrity",
);
assert.equal(
  cloudbase.sourceRefs.includes("ops/release/w0-external-readiness-snapshot.json"),
  true,
  "CloudBase live handoff should cite the W0 readiness snapshot as a source ref",
);

const dataSource = items.find((item) => item.id === "data_source_live_sample");
assert.equal(dataSource.owner, "D");
assert.equal(
  dataSource.commands.some((command) =>
    command.includes("tools/seed/w0-02-live-sample.mjs"),
  ),
  true,
);
assert.equal(
  dataSource.commands.some((command) =>
    command.includes("tools/release/w0-external-readiness-snapshot.test.mjs"),
  ),
  true,
  "data source handoff should run the W0 external readiness snapshot preflight",
);
assert.equal(
  dataSource.commands.some((command) =>
    command.includes(w0ExternalReadinessProbeCommand),
  ),
  true,
  "data source handoff should print the current W0 external readiness probe for operators",
);
assert.equal(
  dataSource.commands.includes(w0ExternalReadinessCurrentnessCommand),
  true,
  "data source handoff should check W0 external currentness before live commands",
);
assert.equal(dataSource.commands.includes(w0ExternalLegacyProbeCommand), false);
assert.equal(
  dataSource.commands.indexOf(w0ExternalReadinessCurrentnessCommand) <
    dataSource.commands.indexOf(w0ExternalReadinessProbeCommand),
  true,
  "data source handoff should run currentness before the dated readiness probe",
);
assert.equal(
  dataSource.commands.some((command) =>
    command.includes("tools/release/w0-02-live-sample-report-intake.mjs --validate") &&
    command.includes("--output ops/data-source/w0-02-live-sample-report-intake-result.json"),
  ),
  true,
);
assert.equal(
  dataSource.commands.some((command) =>
    command.includes(dataSourceLiveReviewCommand),
  ),
  true,
  "data source handoff should run W0-02 review intake CLI",
);
assert.equal(
  dataSource.commands.includes(w0ExternalSubmissionIntegrityCommand),
  true,
  "data source handoff should run W0 external submission integrity before evidence-index writeback",
);
assert.equal(
  dataSource.outputRefs.includes("ops/data-source/w0-02-live-sample-report.json"),
  true,
);
assert.equal(
  dataSource.outputRefs.includes("ops/release/w0-02-live-sample-report-intake-contract.json"),
  true,
);
assert.equal(
  dataSource.outputRefs.includes("ops/data-source/w0-02-live-sample-report-intake-result.json"),
  true,
);
assert.equal(
  dataSource.outputRefs.includes(
    "ops/release/w0-02-data-source-live-review-intake-contract.json",
  ),
  true,
);
assert.equal(
  dataSource.outputRefs.includes(
    "ops/release/w0-02-data-source-live-review-intake-result.json",
  ),
  true,
  "data source handoff should cite W0-02 review intake result",
);
assert.equal(
  dataSource.outputRefs.includes(w0ExternalSubmissionIntegrityOutput),
  true,
  "data source handoff should cite W0 external submission integrity",
);
assert.equal(
  dataSource.sourceRefs.includes("ops/release/w0-external-readiness-snapshot.json"),
  true,
  "data source handoff should cite the W0 readiness snapshot as a source ref",
);

const cocosWdt = items.find((item) => item.id === "cocos_wdt_manual");
assert.equal(cocosWdt.owner, "E");
assert.equal(
  cocosWdt.commands.includes(guiEvidencePreflightCommand),
  true,
  "W1 GUI handoff should start from the current GUI evidence preflight",
);
assert.equal(
  cocosWdt.commands.some((command) =>
    command.includes("tools/release/w1-core-flow-review-intake.mjs --validate") &&
    command.includes("--output ops/release/w1-core-flow-review-intake-result.json"),
  ),
  true,
);
assert.equal(
  cocosWdt.commands.includes(guiSubmissionIntegrityCommand),
  true,
  "W1 GUI handoff should run GUI submission integrity before evidence-index writeback",
);
assert.equal(
  cocosWdt.outputRefs.includes("ops/release/w1-core-flow-review-intake-contract.json"),
  true,
);
assert.equal(
  cocosWdt.outputRefs.includes("ops/release/w1-core-flow-review-intake-result.json"),
  true,
);
assert.equal(
  cocosWdt.outputRefs.includes(guiEvidencePreflightOutput),
  true,
  "W1 GUI handoff should cite the preflight artifact",
);
assert.equal(
  cocosWdt.outputRefs.includes(guiSubmissionIntegrityOutput),
  true,
  "W1 GUI handoff should cite the submission integrity artifact",
);

const uxGameFeel = items.find((item) => item.id === "ux_game_feel_review");
assert.equal(uxGameFeel.owner, "E");
assert.equal(
  uxGameFeel.commands.includes(guiEvidencePreflightCommand),
  true,
  "UX game-feel handoff should start from the current GUI evidence preflight",
);
assert.equal(
  uxGameFeel.commands.some((command) =>
    command.includes("tools/release/ux-game-feel-review-intake.mjs --validate") &&
    command.includes("--output ops/release/ux-game-feel-review-intake-result.json"),
  ),
  true,
);
assert.equal(
  uxGameFeel.commands.includes(guiSubmissionIntegrityCommand),
  true,
  "UX game-feel handoff should run GUI submission integrity before evidence-index writeback",
);
assert.equal(
  uxGameFeel.outputRefs.includes("ops/release/ux-game-feel-review-intake-contract.json"),
  true,
);
assert.equal(
  uxGameFeel.outputRefs.includes("ops/release/ux-game-feel-review-intake-result.json"),
  true,
);
assert.equal(
  uxGameFeel.outputRefs.includes(guiEvidencePreflightOutput),
  true,
  "UX game-feel handoff should cite the preflight artifact",
);
assert.equal(
  uxGameFeel.outputRefs.includes(guiSubmissionIntegrityOutput),
  true,
  "UX game-feel handoff should cite the submission integrity artifact",
);

const telemetryLive = items.find((item) => item.id === "telemetry_live");
assert.equal(telemetryLive.owner, "观测负责人");
assert.equal(telemetryLive.sourceType, "rc_gate");
assert.equal(
  telemetryLive.commands.some((command) =>
    command.includes(telemetryLiveReviewCommand),
  ),
  true,
  "telemetry live handoff should run W3-02 review intake CLI",
);
assert.equal(
  telemetryLive.outputRefs.includes(
    "ops/release/w3-02-telemetry-live-review-intake-contract.json",
  ),
  true,
);
assert.equal(
  telemetryLive.outputRefs.includes(
    "ops/release/w3-02-telemetry-live-review-intake-result.json",
  ),
  true,
  "telemetry live handoff should cite W3-02 review intake result",
);
assert.equal(
  telemetryLive.commands.includes(opsSubmissionIntegrityCommand),
  true,
  "telemetry live handoff should run OPS submission integrity before evidence-index writeback",
);
assert.equal(
  telemetryLive.outputRefs.includes(opsSubmissionIntegrityOutput),
  true,
  "telemetry live handoff should cite OPS submission integrity",
);

const stagingLoad = items.find((item) => item.id === "staging_load_test");
assert.equal(stagingLoad.owner, "压测负责人");
assert.equal(stagingLoad.sourceType, "rc_gate");
assert.equal(
  stagingLoad.commands.some((command) =>
    command.includes(stagingLoadReviewCommand),
  ),
  true,
  "staging load handoff should run W3-04 review intake CLI",
);
assert.equal(
  stagingLoad.outputRefs.includes(
    "ops/release/w3-04-staging-load-review-intake-contract.json",
  ),
  true,
  "staging load handoff should cite W3-04 review intake contract",
);
assert.equal(
  stagingLoad.outputRefs.includes(
    "ops/release/w3-04-staging-load-review-intake-result.json",
  ),
  true,
  "staging load handoff should cite W3-04 review intake result",
);
assert.equal(
  stagingLoad.outputRefs.includes(
    "ops/release/w3-04-staging-load-evidence-index.json",
  ),
  true,
);
assert.equal(
  stagingLoad.commands.includes(opsSubmissionIntegrityCommand),
  true,
  "staging load handoff should run OPS submission integrity before evidence-index writeback",
);
assert.equal(
  stagingLoad.outputRefs.includes(opsSubmissionIntegrityOutput),
  true,
  "staging load handoff should cite OPS submission integrity",
);

const groupDecrypt = items.find((item) => item.id === "group_code2session_decrypt");
assert.equal(groupDecrypt.owner, "社交传播负责人");
assert.equal(groupDecrypt.sourceType, "platform_flow");
assert.equal(groupDecrypt.status, "blocked");
assert.equal(groupDecrypt.requiredForProduction, true);
assert.equal(groupDecrypt.remoteSwitch, "groupShare.enabled");
assert.equal(
  groupDecrypt.action,
  "close_required_platform_flow_or_record_owner_downgrade",
);
assert.equal(
  groupDecrypt.outputRefs.includes("ops/release/w0-01-cloudbase-live-evidence-index.json"),
  true,
);
assert.equal(
  groupDecrypt.commands.some((command) =>
    command.includes("tools/release/w4-02-platform-evidence-review-intake.mjs --validate") &&
    command.includes(
      "--output ops/release/w4-02-platform-evidence-review-intake-result.json",
    ),
  ),
  true,
);
assert.equal(
  groupDecrypt.outputRefs.includes(
    "ops/release/w4-02-platform-evidence-review-intake-contract.json",
  ),
  true,
);
assert.equal(
  groupDecrypt.outputRefs.includes(
    "ops/release/w4-02-platform-evidence-review-intake-result.json",
  ),
  true,
);
assert.equal(
  groupDecrypt.commands.includes(opsSubmissionIntegrityCommand),
  true,
  "platform flow handoff should run OPS submission integrity before evidence-index writeback",
);
assert.equal(
  groupDecrypt.outputRefs.includes(opsSubmissionIntegrityOutput),
  true,
  "platform flow handoff should cite OPS submission integrity",
);
for (const bannedField of ["session key", "encryptedData", "iv", "openGId"]) {
  assert.equal(
    groupDecrypt.doNotRecord.includes(bannedField),
    true,
    `group decrypt handoff should ban ${bannedField}`,
  );
}

assert.equal(
  items.find((item) => item.id === "poster_save_share").requiredForProduction,
  true,
);
for (const itemId of [
  "poster_share",
  "poster_save_share",
  "pk_opponent_gui",
  "ad_complete_watch",
  "leaderboard_recalculate",
]) {
  const item = items.find((candidate) => candidate.id === itemId);

  assert.ok(item, `missing platform review handoff item: ${itemId}`);
  assert.equal(
    item.commands.some((command) =>
      command.includes("tools/release/w4-02-platform-evidence-review-intake.mjs --validate") &&
      command.includes(
        "--output ops/release/w4-02-platform-evidence-review-intake-result.json",
      ),
    ),
    true,
    `${itemId} should run the real platform evidence review intake report`,
  );
  assert.equal(
    item.outputRefs.includes(
      "ops/release/w4-02-platform-evidence-review-intake-contract.json",
    ),
    true,
    `${itemId} should cite the platform evidence review intake contract`,
  );
  assert.equal(
    item.outputRefs.includes(
      "ops/release/w4-02-platform-evidence-review-intake-result.json",
    ),
    true,
    `${itemId} should cite the platform evidence review intake result`,
  );
  assert.equal(
    item.commands.includes(opsSubmissionIntegrityCommand),
    true,
    `${itemId} should run OPS submission integrity after platform review intake`,
  );
  assert.equal(
    item.outputRefs.includes(opsSubmissionIntegrityOutput),
    true,
    `${itemId} should cite OPS submission integrity`,
  );
}
const pkOpponentGui = items.find((item) => item.id === "pk_opponent_gui");
assert.equal(
  pkOpponentGui.requiredForProduction,
  false,
);
assert.equal(
  pkOpponentGui.commands.includes(releaseOwnerDowngradeCommand),
  false,
  "gray-only PK handoff should not offer the production release-owner downgrade path",
);
assert.deepEqual(
  pkOpponentGui.downgradeCommands,
  [],
  "gray-only PK handoff should not expose release-owner downgrade commands",
);
assert.equal(
  pkOpponentGui.commands.some((command) =>
    command.includes(pkGuiReviewCommand),
  ),
  true,
);
assert.equal(
  pkOpponentGui.outputRefs.includes(
    "ops/release/w2-03-pk-gui-review-intake-contract.json",
  ),
  true,
);
assert.equal(
  pkOpponentGui.outputRefs.includes(
    "ops/release/w2-03-pk-gui-review-intake-result.json",
  ),
  true,
);

const m17MappingReview = items.find((item) => item.id === "m17_mapping_review");
assert.equal(m17MappingReview.owner, "A");
assert.equal(m17MappingReview.sourceType, "ops_track");
assert.equal(m17MappingReview.sourceRiskId, "RC-P1-005");
assert.equal(m17MappingReview.requiredForProduction, false);
assert.equal(
  m17MappingReview.action,
  "close_before_dryrun_or_keep_gray_blocked",
);
assert.equal(
  m17MappingReview.commands.some((command) =>
    command.includes(m17MappingReviewCommand),
  ),
  true,
  "M17 mapping handoff should validate the real redacted OPS-01 review report",
);
assert.equal(
  m17MappingReview.commands.includes(opsDecisionSubmissionIntegrityCommand),
  true,
  "M17 mapping handoff should run OPS decision submission integrity after OPS-01 intake",
);
assert.equal(
  m17MappingReview.commands.some((command) =>
    command.includes(m17DryRunGuardCommand),
  ),
  true,
  "M17 mapping handoff should regenerate OPS-02 Dry Run readiness guard after OPS-01 review",
);
assert.equal(
  m17MappingReview.operatorSteps.some((step) =>
    step.includes(m17MappingReviewCommand),
  ),
  true,
  "M17 mapping handoff should name the real OPS-01 review intake CLI in operator steps",
);
assert.equal(
  m17MappingReview.outputRefs.includes(opsDecisionSubmissionIntegrityOutput),
  true,
  "M17 mapping handoff should cite OPS decision submission integrity output",
);
assert.equal(
  m17MappingReview.outputRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
  ),
  true,
  "M17 mapping handoff should cite the OPS-02 readiness guard output",
);
assert.equal(
  m17MappingReview.outputRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
  ),
  true,
  "M17 mapping handoff should cite the OPS-01 intake contract",
);
assert.equal(
  m17MappingReview.outputRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
  ),
  true,
  "M17 mapping handoff should include the real review intake result",
);
assert.equal(
  m17MappingReview.outputRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-dryrun-report.md",
  ),
  true,
);
assert.equal(
  m17MappingReview.doNotRecord.includes("private mapping table"),
  true,
  "M17 mapping handoff should ban private mapping tables",
);

const serialized = JSON.stringify(handoff);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|openid|unionid/i.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

console.log("W4-02 owner handoff passed");
