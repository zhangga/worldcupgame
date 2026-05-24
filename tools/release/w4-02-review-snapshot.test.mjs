import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildReviewSnapshot } from "./w4-02-review-snapshot.mjs";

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
const blockingInputRequestPackCommand =
  "node tools/release/v1-launch-blocking-input-request-pack.mjs --print";
const m17DryRunGuardPath =
  "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json";

const snapshot = buildReviewSnapshot({ repoRoot });
const persisted = readJson("ops/release/w4-02-review-snapshot.json");
const ownerHandoff = readJson("ops/release/w4-02-owner-handoff.json");
const blockingInputRequestPack = readJson(
  "ops/release/v1-launch-blocking-input-request-pack.json",
);
const releaseDecisionRequest = blockingInputRequestPack.requests.find(
  (request) => request.requestId === "release_decision_guard",
);

assert.deepEqual(persisted, snapshot);
assert.equal(snapshot.version, "w4-02-review-snapshot-20260520");
assert.equal(snapshot.project, "夏日足球杯");
assert.equal(snapshot.releaseDate, "2026-06-11");
assert.equal(snapshot.reviewAt, "2026-05-20T09:00:00+08:00");
assert.equal(snapshot.policy.redactedSnapshotOnly, true);
assert.equal(snapshot.policy.rawEvidenceCommitted, false);
assert.equal(
  snapshot.policy.sourceOfTruth,
  "ops/release/w4-02-owner-handoff.json",
);

assert.equal(snapshot.releaseDecision.status, "no_go_to_production");
assert.equal(
  snapshot.reviewWindow.lastScheduledReviewAt,
  "2026-05-19T18:00:00+08:00",
);
assert.equal(snapshot.reviewWindow.nextReviewAt, "2026-05-20T18:00:00+08:00");
assert.equal(snapshot.reviewWindow.status, "overdue");
assert.equal(
  snapshot.reviewWindow.action,
  "hold_no_go_until_required_items_close_or_owner_downgrade",
);
assert.equal(snapshot.rollover.status, "overdue_no_go_review");
assert.equal(snapshot.rollover.nextReviewAt, "2026-05-20T18:00:00+08:00");
assert.equal(snapshot.rollover.action, "schedule_same_day_owner_review");
assert.deepEqual(snapshot.reviewWindowStaleness, {
  checkedAt: "2026-05-20T21:00:00+08:00",
  nextReviewAt: "2026-05-20T18:00:00+08:00",
  status: "elapsed_no_go_review_window",
  nextReviewElapsed: true,
  recommendedNextReviewAt: "2026-05-21T18:00:00+08:00",
  action: "schedule_next_owner_review_slot",
  keepsNoGo: true,
});
assert.deepEqual(
  snapshot.reviewWindowCurrentness,
  ownerHandoff.reviewWindowCurrentness,
);
assert.equal(
  snapshot.reviewWindowCurrentness.recommendedNextReviewAt,
  "2026-05-24T18:00:00+08:00",
);
assert.equal(
  snapshot.reviewWindowCurrentness.checkedAt,
  "2026-05-24T09:00:00+08:00",
);
assert.equal(snapshot.reviewWindowCurrentness.stillNoGo, true);
assert.deepEqual(
  snapshot.submissionReadiness,
  ownerHandoff.submissionReadiness,
  "review snapshot should carry aggregate submission readiness from owner handoff",
);
assert.equal(
  snapshot.submissionReadiness.status,
  "blocked_missing_submission_reports",
);
assert.equal(snapshot.submissionReadiness.policy.stillNoGo, true);
assert.equal(snapshot.submissionReadiness.policy.canApplyAutomatically, false);
assert.equal(
  snapshot.submissionReadiness.releasePreflightGuards.releaseSafetyScanGuard.status,
  "pass",
);
assert.equal(
  snapshot.submissionReadiness.releasePreflightGuards
    .blockingInputRequestFreshnessGuard.status,
  "pass",
);
assert.deepEqual(
  snapshot.closureReadiness,
  ownerHandoff.closureReadiness,
  "review snapshot should carry aggregate closure readiness from owner handoff",
);
assert.equal(snapshot.closureReadiness.status, "blocked_missing_closure_results");
assert.equal(snapshot.closureReadiness.policy.stillNoGo, true);
assert.equal(snapshot.closureReadiness.policy.canApplyAutomatically, false);
assert.equal(
  snapshot.closureReadiness.releasePreflightGuards.releaseSafetyScanGuard.status,
  "pass",
);
assert.equal(
  snapshot.closureReadiness.releasePreflightGuards
    .blockingInputRequestFreshnessGuard.status,
  "pass",
);
assert.equal(
  snapshot.releaseSafetyScan.sourcePath,
  "ops/release/v1-launch-release-safety-scan.json",
);
assert.equal(
  snapshot.releaseSafetyScan.status,
  ownerHandoff.releaseSafetyScan.status,
);
assert.equal(
  snapshot.releaseSafetyScan.nextCommand,
  "node tools/release/v1-launch-release-safety-scan.mjs --print",
);
assert.equal(
  snapshot.releaseSafetyScan.summary.violationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedLaunchSupportJsonArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedLaunchSupportJsonArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedLaunchSupportJsonArtifactCount,
  6,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.launchSupportJsonViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedSourceConfigJsonArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedSourceConfigJsonArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedSourceConfigJsonArtifactCount,
  11,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.sourceConfigJsonViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedCocosProfileJsonArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedCocosProfileJsonArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedCocosProfileJsonArtifactCount,
  10,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.cocosProfileJsonViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedCocosAssetJsonArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedCocosAssetJsonArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedCocosAssetJsonArtifactCount,
  81,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.cocosAssetJsonViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedClientRuntimeTypeScriptArtifactCount,
  ownerHandoff.releaseSafetyScan.summary
    .scannedClientRuntimeTypeScriptArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedClientRuntimeTypeScriptArtifactCount,
  62,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.clientRuntimeTypeScriptViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedCloudBaseRuntimeJavaScriptArtifactCount,
  ownerHandoff.releaseSafetyScan.summary
    .scannedCloudBaseRuntimeJavaScriptArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedCloudBaseRuntimeJavaScriptArtifactCount,
  18,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.cloudBaseRuntimeJavaScriptViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedSharedPackageTypeScriptArtifactCount,
  ownerHandoff.releaseSafetyScan.summary
    .scannedSharedPackageTypeScriptArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedSharedPackageTypeScriptArtifactCount,
  29,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.sharedPackageTypeScriptViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedToolSupportRuntimeMjsArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedToolSupportRuntimeMjsArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedToolSupportRuntimeMjsArtifactCount,
  6,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.toolSupportRuntimeMjsViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedPosterPreviewHtmlArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedPosterPreviewHtmlArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedPosterPreviewHtmlArtifactCount,
  1,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.posterPreviewHtmlViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedReleaseToolingRuntimeMjsArtifactCount,
  ownerHandoff.releaseSafetyScan.summary
    .scannedReleaseToolingRuntimeMjsArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedReleaseToolingRuntimeMjsArtifactCount,
  48,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.releaseToolingRuntimeMjsViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedMarkdownArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedMarkdownArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.markdownViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedReleaseMarkdownArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedReleaseMarkdownArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedReleaseMarkdownArtifactCount,
  52,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.docMarkdownViolationCount,
  ownerHandoff.releaseSafetyScan.summary.docMarkdownViolationCount,
);
assert.equal(snapshot.releaseSafetyScan.summary.docMarkdownViolationCount, 0);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedHarnessArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedHarnessArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.harnessViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.scannedDataSourceArtifactCount,
  ownerHandoff.releaseSafetyScan.summary.scannedDataSourceArtifactCount,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.dataSourceViolationCount,
  0,
);
assert.equal(
  snapshot.releaseSafetyScan.summary.stillNoGo,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansPlaytestMarkdown,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansReleaseMarkdownDocs,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansLongRunHarness,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansDataSourceReports,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansCocosProfileJson,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansCocosAssetJson,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansClientRuntimeTypeScript,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansCloudBaseRuntimeJavaScript,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansSharedPackageTypeScript,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansToolSupportRuntimeMjs,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansPosterPreviewHtml,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.scansReleaseToolingRuntimeMjs,
  true,
);
assert.equal(
  snapshot.releaseSafetyScan.policy.doesNotCloseRequirements,
  true,
);
assert.equal(
  snapshot.blockingInputRequests.sourcePath,
  "ops/release/v1-launch-blocking-input-request-pack.json",
);
assert.equal(
  snapshot.blockingInputRequests.status,
  ownerHandoff.blockingInputRequests.status,
);
assert.equal(
  snapshot.blockingInputRequests.nextCommand,
  blockingInputRequestPackCommand,
);
assert.equal(
  snapshot.blockingInputRequests.policy.doesNotCloseRequirements,
  true,
);
assert.equal(
  snapshot.blockingInputRequests.policy.generatedReportsAreNotEvidence,
  true,
);
assert.equal(
  snapshot.blockingInputRequests.policy.noCredentialDoesNotMeanNoPrivateInput,
  true,
);
assert.equal(
  snapshot.blockingInputRequests.summary.requestCount,
  9,
);
assert.equal(
  snapshot.blockingInputRequests.summary.ownerCount,
  ownerHandoff.blockingInputRequests.summary.ownerCount,
);
assert.deepEqual(
  snapshot.blockingInputRequests.summary.blockedByExternalInputRequestIds,
  ["cloudbase_live_smoke", "data_source_live_sample"],
);
assert.deepEqual(
  snapshot.blockingInputRequests.summary.readyWithoutPrivateInputRequestIds,
  ["wave1_gui_evidence", "ux_game_feel_review"],
);
assert.deepEqual(
  snapshot.blockingInputRequests.summary.privateInputRequiredRequestIds,
  ["ops_m17_mapping_review"],
);
assert.equal(
  snapshot.blockingInputRequests.summary.noCredentialDoesNotMeanNoPrivateInput,
  true,
);
assert.equal(
  snapshot.blockingInputRequests.summary.stillNoGo,
  true,
);
assert.deepEqual(
  snapshot.blockingInputRequests.reviewWindowCurrentness,
  ownerHandoff.reviewWindowCurrentness,
);
assert.equal(
  snapshot.blockingInputRequests.reviewWindowCurrentness.recommendedNextReviewAt,
  "2026-05-24T18:00:00+08:00",
);
assert.equal(
  snapshot.blockingInputRequests.reviewWindowCurrentness.stillNoGo,
  true,
);
assert.deepEqual(
  snapshot.blockingInputRequests.releaseOwnerDowngradeGuard,
  releaseDecisionRequest.releaseOwnerDowngradeGuard,
  "review snapshot blocking input checkpoint should carry the release-owner downgrade guard",
);
assert.equal(snapshot.completionAudit.status, "not_complete");
assert.equal(snapshot.completionAudit.canEnterProductionRc, false);
assert.equal(snapshot.completionAudit.canExpandFullGray, false);
assert.equal(snapshot.blockerCrosswalk.openRequiredRequirementCount, 9);
assert.equal(snapshot.blockerCrosswalk.allValidateCommandsHaveTemplate, true);
assert.equal(snapshot.blockerCrosswalk.allProductionRequiredRowsHaveDowngradePath, true);
assert.equal(snapshot.actionQueue.actionCount, 9);
assert.deepEqual(
  snapshot.actionQueue.openRequirementIds,
  snapshot.completionAudit.openRequiredRequirementIds,
);
assert.equal(snapshot.actionQueue.allActionsHaveTemplateSafety, true);
assert.equal(snapshot.actionQueue.allActionTemplateSkeletonsBlocked, true);
assert.equal(snapshot.ownerNextActions.readyActionCount, 3);
assert.deepEqual(snapshot.ownerNextActions.privateInputRequiredActionIds, [
  "ops_m17_mapping_review",
]);
assert.deepEqual(snapshot.ownerNextActions.readyWithoutPrivateInputActionIds, [
  "wave1_gui_evidence",
  "ux_game_feel_review",
]);
assert.equal(snapshot.ownerNextActions.allActionTemplateSkeletonsBlocked, true);
assert.equal(snapshot.localReadySlice.readyActionCount, 3);
assert.deepEqual(snapshot.localReadySlice.noCredentialRequiredActionIds, [
  "wave1_gui_evidence",
  "ux_game_feel_review",
  "ops_m17_mapping_review",
]);
assert.deepEqual(snapshot.localReadySlice.privateInputRequiredActionIds, [
  "ops_m17_mapping_review",
]);
assert.deepEqual(snapshot.localReadySlice.readyWithoutPrivateInputActionIds, [
  "wave1_gui_evidence",
  "ux_game_feel_review",
]);
assert.equal(snapshot.localReadySlice.stillNoGo, true);
assert.equal(snapshot.localReadySlice.allReadyActionTemplateSkeletonsBlocked, true);

assert.equal(snapshot.counts.mustCloseBeforeProduction, 10);
assert.equal(snapshot.counts.grayCanStayDisabled, 3);
assert.equal(snapshot.counts.parallelOpsFollowups, 1);
assert.equal(snapshot.counts.ownersWithRequiredItems, 6);

assert.deepEqual(
  snapshot.mustCloseBeforeProduction.map((item) => item.id),
  [
    "cloudbase_live_smoke",
    "data_source_live_sample",
    "cocos_wdt_manual",
    "ux_game_feel_review",
    "telemetry_live",
    "staging_load_test",
    "poster_share",
    "cocos_wdt_rc_flow",
    "poster_save_share",
    "group_code2session_decrypt",
  ],
);
assert.equal(
  snapshot.mustCloseBeforeProduction.every(
    (item) => item.requiredForProduction === true,
  ),
  true,
);

const cloudbase = snapshot.mustCloseBeforeProduction.find(
  (item) => item.id === "cloudbase_live_smoke",
);
assert.equal(cloudbase.owner, "C");
assert.equal(cloudbase.status, "blocked");
assert.equal(
  cloudbase.commands.some((command) =>
    command.includes("tools/seed/w0-01-cloudbase-live-smoke-suite.mjs"),
  ),
  true,
);
assert.equal(
  cloudbase.outputRefs.includes("ops/release/w0-01-cloudbase-live-evidence-index.json"),
  true,
);
assert.equal(
  cloudbase.commands.some((command) =>
    command.includes(cloudbaseLiveReviewCommand),
  ),
  true,
  "CloudBase snapshot should run the W0-01 review intake CLI",
);
assert.equal(
  cloudbase.outputRefs.includes(
    "ops/release/w0-01-cloudbase-live-review-intake-result.json",
  ),
  true,
  "CloudBase snapshot should cite W0-01 review intake result",
);

const dataSource = snapshot.mustCloseBeforeProduction.find(
  (item) => item.id === "data_source_live_sample",
);
assert.equal(dataSource.owner, "D");
assert.equal(dataSource.status, "blocked");
assert.equal(
  dataSource.commands.some((command) =>
    command.includes(dataSourceLiveReviewCommand),
  ),
  true,
  "data source snapshot should run the W0-02 review intake CLI",
);
assert.equal(
  dataSource.outputRefs.includes(
    "ops/release/w0-02-data-source-live-review-intake-result.json",
  ),
  true,
  "data source snapshot should cite W0-02 review intake result",
);

const telemetryLive = snapshot.mustCloseBeforeProduction.find(
  (item) => item.id === "telemetry_live",
);
assert.equal(telemetryLive.owner, "观测负责人");
assert.equal(telemetryLive.status, "blocked");
assert.equal(
  telemetryLive.commands.some((command) =>
    command.includes(telemetryLiveReviewCommand),
  ),
  true,
  "telemetry live snapshot should run the W3-02 review intake CLI",
);
assert.equal(
  telemetryLive.outputRefs.includes(
    "ops/release/w3-02-telemetry-live-review-intake-result.json",
  ),
  true,
  "telemetry live snapshot should cite W3-02 review intake result",
);

const stagingLoad = snapshot.mustCloseBeforeProduction.find(
  (item) => item.id === "staging_load_test",
);
assert.equal(stagingLoad.owner, "压测负责人");
assert.equal(stagingLoad.status, "blocked");
assert.equal(
  stagingLoad.commands.some((command) =>
    command.includes(stagingLoadReviewCommand),
  ),
  true,
  "staging load snapshot should run the W3-04 review intake CLI",
);
assert.equal(
  stagingLoad.outputRefs.includes(
    "ops/release/w3-04-staging-load-review-intake-result.json",
  ),
  true,
  "staging load snapshot should cite W3-04 review intake result",
);

const groupDecrypt = snapshot.mustCloseBeforeProduction.find(
  (item) => item.id === "group_code2session_decrypt",
);
assert.equal(groupDecrypt.owner, "社交传播负责人");
assert.equal(groupDecrypt.remoteSwitch, "groupShare.enabled");
assert.equal(groupDecrypt.status, "blocked");
assert.equal(
  snapshot.mustCloseBeforeProduction.findIndex(
    (item) => item.id === "group_code2session_decrypt",
  ) >
    snapshot.mustCloseBeforeProduction.findIndex(
      (item) => item.id === "poster_save_share",
    ),
  true,
  "group decrypt should stay in required production review after poster save/share",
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
    "ops/release/w4-02-platform-evidence-review-intake-result.json",
  ),
  true,
);

assert.deepEqual(
  snapshot.grayCanStayDisabled.map((item) => item.remoteSwitch),
  ["pk.enabled", "ad.enabled", "leaderboard.enabled"],
);
assert.equal(
  snapshot.grayCanStayDisabled.every(
    (item) => item.requiredForProduction === false,
  ),
  true,
);
const pkOpponentGui = snapshot.grayCanStayDisabled.find(
  (item) => item.id === "pk_opponent_gui",
);
assert.equal(
  pkOpponentGui.commands.some((command) => command.includes(pkGuiReviewCommand)),
  true,
  "PK gray-only snapshot should run the real W2-03 review intake CLI",
);
assert.equal(
  pkOpponentGui.outputRefs.includes(
    "ops/release/w2-03-pk-gui-review-intake-result.json",
  ),
  true,
  "PK gray-only snapshot should cite W2-03 review intake result",
);

assert.deepEqual(
  snapshot.parallelOpsFollowups.map((item) => item.id),
  ["m17_mapping_review"],
);
const m17MappingReview = snapshot.parallelOpsFollowups[0];
assert.equal(m17MappingReview.owner, "A");
assert.equal(m17MappingReview.sourceType, "ops_track");
assert.equal(m17MappingReview.requiredForProduction, false);
assert.equal(
  m17MappingReview.commands.some((command) =>
    command.includes("tools/release/m17-mapping-review-intake.mjs --validate") &&
    command.includes(
      "--output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    ),
  ),
  true,
);
assert.equal(
  m17MappingReview.outputRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
  ),
  true,
);
assert.equal(
  m17MappingReview.outputRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
  ),
  true,
);
assert.equal(
  m17MappingReview.outputRefs.includes(m17DryRunGuardPath),
  true,
  "M17 mapping review should cite the OPS-02 Dry Run readiness guard",
);

const uxGameFeel = snapshot.mustCloseBeforeProduction.find(
  (item) => item.id === "ux_game_feel_review",
);
assert.equal(
  uxGameFeel.commands.some((command) =>
    command.includes("tools/release/ux-game-feel-review-intake.mjs --validate") &&
    command.includes("--output ops/release/ux-game-feel-review-intake-result.json"),
  ),
  true,
);
assert.equal(
  uxGameFeel.outputRefs.includes(
    "ops/release/ux-game-feel-review-intake-result.json",
  ),
  true,
);

const w1CoreFlow = snapshot.mustCloseBeforeProduction.find(
  (item) => item.id === "cocos_wdt_manual",
);
assert.equal(
  w1CoreFlow.commands.some((command) =>
    command.includes("tools/release/w1-core-flow-review-intake.mjs --validate") &&
    command.includes("--output ops/release/w1-core-flow-review-intake-result.json"),
  ),
  true,
);
assert.equal(
  w1CoreFlow.outputRefs.includes(
    "ops/release/w1-core-flow-review-intake-result.json",
  ),
  true,
);

const posterShare = snapshot.mustCloseBeforeProduction.find(
  (item) => item.id === "poster_share",
);
assert.equal(
  posterShare.commands.some((command) =>
    command.includes("tools/release/w4-02-platform-evidence-review-intake.mjs --validate") &&
    command.includes(
      "--output ops/release/w4-02-platform-evidence-review-intake-result.json",
    ),
  ),
  true,
);
assert.equal(
  posterShare.outputRefs.includes(
    "ops/release/w4-02-platform-evidence-review-intake-result.json",
  ),
  true,
);

assert.deepEqual(
  snapshot.ownerAgenda.map((owner) => owner.owner),
  [
    "C",
    "D",
    "E",
    "观测负责人",
    "压测负责人",
    "社交传播负责人",
    "商业化负责人",
    "A",
  ],
);
assert.equal(
  snapshot.ownerAgenda.find((owner) => owner.owner === "社交传播负责人")
    .requiredItemCount,
  3,
);
assert.equal(
  snapshot.ownerAgenda.find((owner) => owner.owner === "商业化负责人")
    .grayOnlyItemCount,
  1,
);
assert.deepEqual(
  snapshot.ownerAgenda.find((owner) => owner.owner === "A").parallelOpsItemIds,
  ["m17_mapping_review"],
);

assert.deepEqual(snapshot.reviewChecklist, [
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
]);
assert.equal(
  snapshot.generatedFrom.includes("ops/release/v1-launch-completion-audit.json"),
  true,
);
assert.equal(
  snapshot.generatedFrom.includes("ops/release/v1-launch-blocker-crosswalk.json"),
  true,
);
assert.equal(
  snapshot.generatedFrom.includes("ops/release/v1-launch-action-queue.json"),
  true,
);
assert.equal(
  snapshot.generatedFrom.includes("ops/release/v1-launch-owner-next-actions.json"),
  true,
);
assert.equal(
  snapshot.generatedFrom.includes("ops/release/v1-launch-local-ready-slice.json"),
  true,
);

const serialized = JSON.stringify(snapshot);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

console.log("W4-02 review snapshot passed");
