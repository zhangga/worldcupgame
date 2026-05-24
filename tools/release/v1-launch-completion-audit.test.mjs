import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchCompletionAudit } from "./v1-launch-completion-audit.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");
const scriptPath = path.join(path.dirname(__filename), "v1-launch-completion-audit.mjs");
const execFileAsync = promisify(execFile);
const { REGRESSION_CHECKS } = await import("../test/mvp-regression.mjs");
const currentRegressionBaseline = `${REGRESSION_CHECKS.length}/${REGRESSION_CHECKS.length}`;

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function writeJson(root, relativePath, value) {
  const absolutePath = path.join(root, relativePath);

  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, `${JSON.stringify(value, null, 2)}\n`);
}

const audit = buildV1LaunchCompletionAudit({ repoRoot });
const persisted = readJson("ops/release/v1-launch-completion-audit.json");
const reviewSnapshot = readJson("ops/release/w4-02-review-snapshot.json");
const ownerCommandIntegrity = readJson(
  "ops/release/v1-launch-owner-command-integrity.json",
);
const releaseDecisionGuardArtifact = readJson(
  "ops/release/w4-02-release-decision-guard.json",
);
const platformEvidenceReviewCommand =
  "node tools/release/w4-02-platform-evidence-review-intake.mjs --validate ops/release/w4-02-platform-evidence-review-intake-report.json --output ops/release/w4-02-platform-evidence-review-intake-result.json";
const m17MappingReviewCommand =
  "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json";
const guiEvidencePreflightCommand =
  "node tools/release/v1-launch-gui-evidence-preflight.mjs --print";
const guiSubmissionIntegrityCommand =
  "node tools/release/v1-launch-gui-submission-integrity.mjs --print";
const wave1CaptureCommand =
  "manual: capture Cocos Preview and WDT 720x1280 Wave 1 core-flow evidence ids";
const wave1IntakeCommand =
  "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json";
const wave1EvidenceIndexTestCommand =
  "node tools/release/w1-core-flow-gui-evidence-index.test.mjs";
const uxCaptureCommand =
  "manual: capture Player Home game-feel Cocos Preview and WDT 720x1280 evidence ids";
const uxIntakeCommand =
  "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json";
const uxEvidenceIndexTestCommand =
  "node tools/release/ux-game-feel-evidence-index.test.mjs";
const w0ExternalSubmissionIntegrityCommand =
  "node tools/release/v1-launch-w0-external-submission-integrity.mjs --print";
const opsSubmissionIntegrityCommand =
  "node tools/release/v1-launch-ops-submission-integrity.mjs --print";
const opsDecisionSubmissionIntegrityCommand =
  "node tools/release/v1-launch-ops-decision-submission-integrity.mjs --print";
const ownerCommandIntegrityCommand =
  "node tools/release/v1-launch-owner-command-integrity.mjs --print";
const releaseOwnerDowngradeCommand =
  "node tools/release/w4-02-release-owner-downgrade-intake.mjs --validate ops/release/w4-02-release-owner-downgrade-intake-report.json --output ops/release/w4-02-release-owner-downgrade-intake-result.json";
const blockingInputRequestPackPath =
  "ops/release/v1-launch-blocking-input-request-pack.json";
const blockingInputRequestPackCommand =
  "node tools/release/v1-launch-blocking-input-request-pack.mjs --print";
const blockingInputRequestPack = readJson(blockingInputRequestPackPath);

assert.deepEqual(persisted, audit);
assert.equal(audit.version, "v1-launch-completion-audit-20260520");
assert.equal(audit.project, "夏日足球杯");
assert.equal(audit.releaseDate, "2026-06-11");
assert.equal(audit.generatedAt, "2026-05-20T01:00:00.000Z");
assert.equal(audit.status, "not_complete");
assert.equal(audit.canMarkGoalComplete, false);
assert.equal(audit.canEnterProductionRc, false);
assert.equal(audit.canExpandFullGray, false);
assert.equal(audit.policy.redactedAuditOnly, true);
assert.equal(audit.policy.rawEvidenceCommitted, false);
assert.deepEqual(audit.reviewWindowStaleness, {
  sourcePath: "ops/release/w4-02-review-snapshot.json",
  checkedAt: "2026-05-20T21:00:00+08:00",
  nextReviewAt: "2026-05-20T18:00:00+08:00",
  status: "elapsed_no_go_review_window",
  nextReviewElapsed: true,
  recommendedNextReviewAt: "2026-05-21T18:00:00+08:00",
  action: "schedule_next_owner_review_slot",
  keepsNoGo: true,
});
assert.deepEqual(audit.reviewWindowCurrentness, {
  sourcePath: "ops/release/v1-launch-review-window-currentness.json",
  status: "review_window_recheck_required",
  checkedAt: "2026-05-24T09:00:00+08:00",
  priorRecommendedNextReviewAt: "2026-05-21T18:00:00+08:00",
  priorRecommendationElapsed: true,
  recommendedNextReviewAt: "2026-05-24T18:00:00+08:00",
  keepsNoGo: true,
  stillNoGo: true,
});
assert.deepEqual(audit.w0ExternalReadinessCurrentness, {
  sourcePath: "ops/release/w0-external-readiness-currentness.json",
  status: "external_probe_current_but_blocked",
  checkedAt: "2026-05-24T12:00:00+08:00",
  persistedSnapshotReviewDate: "2026-05-24",
  currentReviewDate: "2026-05-24",
  ownerProbeStaleForCurrentReviewDate: false,
  ownerProbeRequiredBeforeLiveCommands: true,
  missingEnvCount: 3,
  missingInputKinds: ["provider credential env", "CloudBase environment id"],
  canRunW0LiveCommands: false,
  canCloseW0External: false,
  stillNoGo: true,
});
assert.equal(
  audit.generatedFrom.includes(blockingInputRequestPackPath),
  true,
  "completion audit should cite the blocking input request pack",
);
assert.equal(
  audit.blockingInputRequests.sourcePath,
  blockingInputRequestPackPath,
);
assert.equal(
  audit.blockingInputRequests.status,
  "blocking_inputs_open",
);
assert.equal(
  audit.blockingInputRequests.nextCommand,
  blockingInputRequestPackCommand,
);
assert.equal(
  audit.blockingInputRequests.policy.doesNotCloseRequirements,
  true,
);
assert.equal(
  audit.blockingInputRequests.policy.generatedReportsAreNotEvidence,
  true,
);
assert.equal(
  audit.blockingInputRequests.policy.noCredentialDoesNotMeanNoPrivateInput,
  true,
);
assert.equal(
  audit.blockingInputRequests.summary.requestCount,
  audit.blockingRequirementIds.length,
);
assert.equal(audit.blockingInputRequests.summary.requestCount, 9);
assert.deepEqual(
  audit.blockingInputRequests.summary.readyWithoutPrivateInputRequestIds,
  ["wave1_gui_evidence", "ux_game_feel_review"],
);
assert.deepEqual(
  audit.blockingInputRequests.summary.privateInputRequiredRequestIds,
  ["ops_m17_mapping_review"],
);
assert.equal(
  audit.blockingInputRequests.summary.noCredentialDoesNotMeanNoPrivateInput,
  true,
);
assert.equal(audit.blockingInputRequests.summary.allRequestsAreRedacted, true);
assert.equal(audit.blockingInputRequests.summary.stillNoGo, true);
assert.deepEqual(
  audit.blockingInputRequests.reviewWindowCurrentness,
  audit.reviewWindowCurrentness,
  "completion audit blocking input checkpoint should carry review-window currentness",
);
assert.equal(
  audit.blockingInputRequests.reviewWindowCurrentness.recommendedNextReviewAt,
  "2026-05-24T18:00:00+08:00",
);
assert.equal(
  audit.blockingInputRequests.reviewWindowCurrentness.stillNoGo,
  true,
);
assert.deepEqual(
  audit.blockingInputRequests.releaseOwnerDowngradeGuard,
  blockingInputRequestPack.requests.find(
    (request) => request.requestId === "release_decision_guard",
  ).releaseOwnerDowngradeGuard,
  "completion audit blocking input checkpoint should carry the release-owner downgrade guard",
);
assert.equal(
  audit.submissionReadiness.sourcePath,
  "ops/release/w4-02-review-snapshot.json",
);
assert.equal(
  audit.submissionReadiness.sourceCheckpointPath,
  reviewSnapshot.submissionReadiness.sourcePath,
);
assert.equal(
  audit.submissionReadiness.status,
  "blocked_missing_submission_reports",
);
assert.equal(audit.submissionReadiness.policy.stillNoGo, true);
assert.equal(audit.submissionReadiness.policy.canApplyAutomatically, false);
assert.equal(
  audit.submissionReadiness.releasePreflightGuards.releaseSafetyScanGuard.status,
  "pass",
);
assert.equal(
  audit.submissionReadiness.releasePreflightGuards
    .blockingInputRequestFreshnessGuard.status,
  "pass",
);
assert.equal(
  audit.closureReadiness.sourcePath,
  "ops/release/w4-02-review-snapshot.json",
);
assert.equal(
  audit.closureReadiness.sourceCheckpointPath,
  reviewSnapshot.closureReadiness.sourcePath,
);
assert.equal(audit.closureReadiness.status, "blocked_missing_closure_results");
assert.equal(audit.closureReadiness.policy.stillNoGo, true);
assert.equal(audit.closureReadiness.policy.canApplyAutomatically, false);
assert.equal(
  audit.closureReadiness.releasePreflightGuards.releaseSafetyScanGuard.status,
  "pass",
);
assert.equal(
  audit.closureReadiness.releasePreflightGuards
    .blockingInputRequestFreshnessGuard.status,
  "pass",
);

assert.deepEqual(
  audit.requirements.map((requirement) => requirement.id),
  [
    "mvp_regression",
    "typecheck",
    "build_matrix",
    "release_day_policy",
    "release_artifact_safety_scan",
    "blocking_input_request_freshness",
    "owner_command_integrity",
    "cloudbase_live_smoke",
    "data_source_live_sample",
    "wave1_gui_evidence",
    "ux_game_feel_review",
    "required_platform_flows",
    "telemetry_live",
    "staging_load_test",
    "ops_m17_mapping_review",
    "release_decision_guard",
    "unresolved_p0_zero",
  ],
);

const regression = audit.requirements.find(
  (requirement) => requirement.id === "mvp_regression",
);
const regressionDate = regression.evidence
  .join(" ")
  .match(/\d{4}-\d{2}-\d{2}/)?.[0];
assert.equal(regression.status, "pass");
assert.equal(
  regression.evidence.some((item) => item.includes(currentRegressionBaseline)),
  true,
  "completion audit should cite the current full regression baseline",
);
assert.equal(
  regression.evidence.some((item) => item.includes("98/98")),
  false,
  "completion audit should not keep a stale 98/98 regression baseline",
);

for (const requirementId of [
  "cloudbase_live_smoke",
  "data_source_live_sample",
]) {
  const requirement = audit.requirements.find(
    (item) => item.id === requirementId,
  );

  assert.equal(
    requirement.sourceRefs.includes("ops/release/w0-external-closure-readiness.json"),
    true,
    `${requirementId} should cite the W0 external closure readiness preflight`,
  );
  assert.equal(
    requirement.sourceRefs.includes(
      "ops/release/v1-launch-w0-external-submission-integrity.json",
    ),
    true,
    `${requirementId} should cite the W0 external submission integrity guard`,
  );
  assert.equal(
    requirement.sourceRefs.includes(
      "ops/release/w0-external-readiness-currentness.json",
    ),
    true,
    `${requirementId} should cite the W0 external currentness guard`,
  );
  assert.equal(
    requirement.evidence.some((item) =>
      item.includes(
        "W0 external readiness currentness status=external_probe_current_but_blocked",
      ),
    ),
    true,
    `${requirementId} should surface the current 2026-05-24 W0 owner probe status`,
  );
  assert.equal(
    requirement.nextCommands.includes(w0ExternalSubmissionIntegrityCommand),
    true,
    `${requirementId} should run W0 external submission integrity before evidence-index writeback`,
  );
}

for (const requirementId of [
  "required_platform_flows",
  "telemetry_live",
  "staging_load_test",
]) {
  const requirement = audit.requirements.find(
    (item) => item.id === requirementId,
  );

  assert.equal(
    requirement.sourceRefs.includes("ops/release/v1-launch-ops-closure-readiness.json"),
    true,
    `${requirementId} should cite the W3/W4 ops closure readiness preflight`,
  );
}

for (const requirementId of [
  "required_platform_flows",
  "telemetry_live",
  "staging_load_test",
]) {
  const requirement = audit.requirements.find(
    (item) => item.id === requirementId,
  );

  assert.equal(
    requirement.sourceRefs.includes("ops/release/v1-launch-ops-review-draft-pack.json"),
    true,
    `${requirementId} should cite the W3/W4 ops review draft pack`,
  );
}

const typecheck = audit.requirements.find(
  (requirement) => requirement.id === "typecheck",
);
assert.equal(typecheck.status, "pass");
assert.equal(typecheck.sourceRefs.includes("ops/release/w4-02-rc-checklist.json"), true);
assert.equal(typecheck.evidence.some((item) => item.includes("shared")), true);
assert.equal(typecheck.evidence.some((item) => item.includes("client")), true);
assert.equal(
  typecheck.evidence.every((item) => item.includes(regressionDate)),
  true,
  "completion audit typecheck evidence should use the current regression date",
);
assert.equal(
  typecheck.evidence.some((item) => item.includes("2026-05-18")),
  false,
  "completion audit typecheck evidence should not cite a stale 2026-05-18 baseline",
);

const buildMatrix = audit.requirements.find(
  (requirement) => requirement.id === "build_matrix",
);
assert.equal(buildMatrix.status, "pass");
assert.equal(
  buildMatrix.sourceRefs.includes("client/build-matrix/w4-01-build-matrix.json"),
  true,
);

const releaseDayPolicy = audit.requirements.find(
  (requirement) => requirement.id === "release_day_policy",
);
assert.equal(releaseDayPolicy.status, "pass");
assert.equal(releaseDayPolicy.evidence.includes("noLargeFeatures=true"), true);
assert.equal(
  releaseDayPolicy.evidence.some((item) => item.includes("new payment or pass entry")),
  true,
);

const releaseSafetyScan = audit.requirements.find(
  (requirement) => requirement.id === "release_artifact_safety_scan",
);
assert.equal(releaseSafetyScan.status, "pass");
assert.equal(releaseSafetyScan.owner, "release owner");
assert.equal(
  releaseSafetyScan.sourceRefs.includes(
    "ops/release/v1-launch-release-safety-scan.json",
  ),
  true,
);
assert.equal(
  releaseSafetyScan.evidence.some((item) => item.includes("violationCount=0")),
  true,
  "release artifact safety scan should expose zero current violations",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) => item.includes("scannedArtifactCount=")),
  true,
  "release artifact safety scan should expose scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) => item.includes("rawEvidenceFileCount=0")),
  true,
  "release artifact safety scan should expose the raw evidence file sweep result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedLaunchSupportJsonArtifactCount=6"),
  ),
  true,
  "release artifact safety scan should expose launch-support JSON scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("launchSupportJsonViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose launch-support JSON leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedSourceConfigJsonArtifactCount=11"),
  ),
  true,
  "release artifact safety scan should expose source config JSON scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("sourceConfigJsonViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose source config JSON leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedCocosProfileJsonArtifactCount=10"),
  ),
  true,
  "release artifact safety scan should expose Cocos profile JSON scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("cocosProfileJsonViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose Cocos profile JSON leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedCocosAssetJsonArtifactCount=81"),
  ),
  true,
  "release artifact safety scan should expose Cocos asset JSON scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("cocosAssetJsonViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose Cocos asset JSON leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedClientRuntimeTypeScriptArtifactCount=62"),
  ),
  true,
  "release artifact safety scan should expose client runtime TypeScript scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("clientRuntimeTypeScriptViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose client runtime TypeScript leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedCloudBaseRuntimeJavaScriptArtifactCount=18"),
  ),
  true,
  "release artifact safety scan should expose CloudBase runtime JavaScript scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("cloudBaseRuntimeJavaScriptViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose CloudBase runtime JavaScript leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedSharedPackageTypeScriptArtifactCount=29"),
  ),
  true,
  "release artifact safety scan should expose shared package TypeScript scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("sharedPackageTypeScriptViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose shared package TypeScript leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedToolSupportRuntimeMjsArtifactCount=6"),
  ),
  true,
  "release artifact safety scan should expose tool-support runtime MJS scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("toolSupportRuntimeMjsViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose tool-support runtime MJS leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedPosterPreviewHtmlArtifactCount=1"),
  ),
  true,
  "release artifact safety scan should expose poster preview HTML scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("posterPreviewHtmlViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose poster preview HTML leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedReleaseToolingRuntimeMjsArtifactCount=48"),
  ),
  true,
  "release artifact safety scan should expose release tooling runtime MJS scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("releaseToolingRuntimeMjsViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose release tooling runtime MJS leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) => item.includes("markdownViolationCount=0")),
  true,
  "release artifact safety scan should expose playtest Markdown leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedReleaseMarkdownArtifactCount=52"),
  ),
  true,
  "release artifact safety scan should expose owner-facing Markdown doc scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("docMarkdownViolationCount=0"),
  ),
  true,
  "release artifact safety scan should expose owner-facing Markdown doc leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) => item.includes("harnessViolationCount=0")),
  true,
  "release artifact safety scan should expose long-run harness leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) => item.includes("dataSourceViolationCount=0")),
  true,
  "release artifact safety scan should expose W0 data-source report leak scan result",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedMarkdownArtifactCount="),
  ),
  true,
  "release artifact safety scan should expose playtest Markdown scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedHarnessArtifactCount=2"),
  ),
  true,
  "release artifact safety scan should expose long-run harness scan coverage",
);
assert.equal(
  releaseSafetyScan.evidence.some((item) =>
    item.includes("scannedDataSourceArtifactCount="),
  ),
  true,
  "release artifact safety scan should expose W0 data-source report scan coverage",
);
assert.deepEqual(releaseSafetyScan.openItemIds, []);

const blockingInputFreshness = audit.requirements.find(
  (requirement) => requirement.id === "blocking_input_request_freshness",
);
assert.equal(blockingInputFreshness.status, "pass");
assert.equal(blockingInputFreshness.owner, "release owner");
assert.equal(
  blockingInputFreshness.sourceRefs.includes(
    "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
  ),
  true,
  "blocking input freshness requirement should cite its freshness artifact",
);
assert.equal(
  blockingInputFreshness.evidence.some((item) =>
    item.includes("noCredentialPrivateInputPolicyMatches=true"),
  ),
  true,
  "blocking input freshness requirement should expose the private-input policy match",
);
assert.equal(
  blockingInputFreshness.evidence.some((item) =>
    item.includes("blockingReasonCount=0"),
  ),
  true,
  "blocking input freshness requirement should expose zero blocking freshness reasons",
);
assert.deepEqual(blockingInputFreshness.openItemIds, []);

const ownerCommandIntegrityRequirement = audit.requirements.find(
  (requirement) => requirement.id === "owner_command_integrity",
);
assert.equal(ownerCommandIntegrityRequirement.status, "pass");
assert.equal(ownerCommandIntegrityRequirement.owner, "release owner");
assert.deepEqual(ownerCommandIntegrityRequirement.sourceRefs, [
  "ops/release/v1-launch-owner-command-integrity.json",
]);
assert.equal(
  ownerCommandIntegrityRequirement.evidence.some((item) =>
    item.includes(`commandCount=${ownerCommandIntegrity.summary.commandCount}`),
  ),
  true,
  "owner command integrity requirement should expose command scan coverage",
);
assert.equal(
  ownerCommandIntegrityRequirement.evidence.includes("scriptMissingCount=0"),
  true,
);
assert.equal(
  ownerCommandIntegrityRequirement.evidence.includes("unsafeCommandCount=0"),
  true,
);
assert.equal(
  ownerCommandIntegrityRequirement.evidence.includes("outputPathViolationCount=0"),
  true,
);
assert.equal(
  ownerCommandIntegrityRequirement.evidence.includes("validatePathViolationCount=0"),
  true,
);
assert.equal(
  ownerCommandIntegrityRequirement.evidence.includes("envAssignmentViolationCount=0"),
  true,
);
assert.equal(
  ownerCommandIntegrityRequirement.evidence.includes("stillNoGo=true"),
  true,
);
assert.deepEqual(ownerCommandIntegrityRequirement.openItemIds, []);
assert.deepEqual(ownerCommandIntegrityRequirement.nextCommands, [
  "node tools/release/v1-launch-owner-command-integrity.mjs",
  "node tools/release/v1-launch-owner-command-integrity.test.mjs",
]);

const cloudbase = audit.requirements.find(
  (requirement) => requirement.id === "cloudbase_live_smoke",
);
assert.equal(cloudbase.status, "blocked");
assert.equal(cloudbase.owner, "C");
assert.deepEqual(cloudbase.dependsOnRequirementIds, []);
assert.equal(
  cloudbase.sourceRefs.includes("ops/release/w0-01-cloudbase-live-evidence-index.json"),
  true,
);
assert.equal(
  cloudbase.sourceRefs.includes(
    "ops/release/v1-launch-w0-external-review-draft-pack.json",
  ),
  true,
);
assert.equal(
  cloudbase.evidence.some((item) =>
    item.includes(
      "ops/release/v1-launch-w0-external-submission-integrity.json remains blocked_missing_external_reports for cloudbase_live_smoke",
    ),
  ),
  true,
  "CloudBase audit should expose W0 submission integrity status",
);
assert.equal(
  cloudbase.evidence.some((item) =>
    item.includes(
      "ops/release/w0-01-cloudbase-live-evidence-index.json remains blocked_missing_live_run with 8 open items",
    ),
  ),
  true,
  "CloudBase audit should expose the blocking live evidence index summary",
);

const dataSource = audit.requirements.find(
  (requirement) => requirement.id === "data_source_live_sample",
);
assert.equal(dataSource.status, "blocked");
assert.equal(dataSource.owner, "D");
assert.deepEqual(dataSource.dependsOnRequirementIds, []);
assert.equal(
  dataSource.sourceRefs.includes("ops/release/w0-02-data-source-live-evidence-index.json"),
  true,
);
assert.equal(
  dataSource.sourceRefs.includes(
    "ops/release/w0-02-data-source-live-review-intake-result.json",
  ),
  true,
);
assert.equal(
  dataSource.sourceRefs.includes(
    "ops/release/v1-launch-w0-external-review-draft-pack.json",
  ),
  true,
);
assert.equal(
  dataSource.evidence.some((item) =>
    item.includes(
      "ops/release/v1-launch-w0-external-submission-integrity.json remains blocked_missing_external_reports for data_source_live_sample",
    ),
  ),
  true,
  "data-source audit should expose W0 submission integrity status",
);
assert.equal(
  dataSource.evidence.some((item) =>
    item.includes(
      "ops/release/w0-02-data-source-live-evidence-index.json remains blocked_missing_live_sample with 7 open items",
    ),
  ),
  true,
  "data-source audit should expose the blocking live evidence index summary",
);

const wave1Gui = audit.requirements.find(
  (requirement) => requirement.id === "wave1_gui_evidence",
);
assert.deepEqual(wave1Gui.dependsOnRequirementIds, []);
assert.deepEqual(wave1Gui.commandScope, {
  type: "coordinated_owner_group",
  owner: "E",
  scopeId: "e_owner_gui_evidence",
  requirementIds: ["wave1_gui_evidence", "ux_game_feel_review"],
  reason:
    "Wave 1 GUI and UX game-feel share the E owner capture/intake chain; GUI submission integrity must see both report/result pairs.",
});
assert.equal(
  wave1Gui.nextCommands[0],
  guiEvidencePreflightCommand,
  "Wave 1 GUI audit should send E owner through the GUI evidence preflight first",
);
assert.equal(
  wave1Gui.nextCommands.includes(guiSubmissionIntegrityCommand),
  true,
  "Wave 1 GUI audit should expose the GUI submission integrity guard",
);
assert.deepEqual(
  wave1Gui.nextCommands.slice(0, 6),
  [
    guiEvidencePreflightCommand,
    wave1CaptureCommand,
    wave1IntakeCommand,
    uxCaptureCommand,
    uxIntakeCommand,
    guiSubmissionIntegrityCommand,
  ],
  "Wave 1 GUI audit single-requirement commands should run GUI submission integrity only after both W1 and UX intake validators",
);
assert.equal(
  wave1Gui.nextCommands.indexOf(wave1EvidenceIndexTestCommand) >
    wave1Gui.nextCommands.indexOf(guiSubmissionIntegrityCommand),
  true,
  "Wave 1 GUI evidence-index test should come after GUI submission integrity",
);
assert.equal(
  wave1Gui.nextCommands.indexOf(uxEvidenceIndexTestCommand) >
    wave1Gui.nextCommands.indexOf(guiSubmissionIntegrityCommand),
  true,
  "UX evidence-index test should come after GUI submission integrity in the grouped audit path",
);
assert.equal(
  wave1Gui.nextCommands.includes(releaseOwnerDowngradeCommand),
  false,
  "Wave 1 GUI audit primary commands should not include release-owner downgrade",
);
assert.equal(
  wave1Gui.nextCommands.includes(opsDecisionSubmissionIntegrityCommand),
  false,
  "Wave 1 GUI audit primary commands should not include downgrade follow-up checks",
);
assert.deepEqual(wave1Gui.downgradeCommands, [
  releaseOwnerDowngradeCommand,
  opsDecisionSubmissionIntegrityCommand,
]);
assert.equal(
  wave1Gui.sourceRefs.includes(
    "ops/release/v1-launch-gui-submission-integrity.json",
  ),
  true,
  "Wave 1 GUI audit should cite the GUI submission integrity artifact",
);
assert.equal(
  wave1Gui.evidence.some((item) =>
    item.includes(
      "ops/release/w1-core-flow-gui-evidence-index.json remains needs_review with 6 open items",
    ),
  ),
  true,
  "Wave 1 GUI audit should expose the fresh evidence index summary",
);
assert.equal(
  wave1Gui.evidence.some((item) =>
    item.includes(
      "ops/release/v1-launch-gui-submission-integrity.json remains blocked_missing_owner_reports for wave1_gui_evidence",
    ),
  ),
  true,
  "Wave 1 GUI audit should expose report/result submission integrity status",
);

const platformFlows = audit.requirements.find(
  (requirement) => requirement.id === "required_platform_flows",
);
assert.equal(platformFlows.status, "blocked");
assert.deepEqual(
  platformFlows.dependsOnRequirementIds,
  ["cloudbase_live_smoke", "wave1_gui_evidence"],
  "required platform flows should show CloudBase and Wave 1 GUI prerequisites in audit rows",
);
assert.deepEqual(platformFlows.openItemIds, [
  "cocos_wdt_rc_flow",
  "poster_save_share",
  "group_code2session_decrypt",
]);
assert.equal(
  platformFlows.sourceRefs.includes(
    "ops/release/w4-02-platform-evidence-review-intake-result.json",
  ),
  true,
  "platform flow audit should cite the platform evidence review intake result",
);
assert.equal(
  platformFlows.sourceRefs.includes(
    "ops/release/v1-launch-ops-submission-integrity.json",
  ),
  true,
  "platform flow audit should cite the OPS submission integrity guard",
);
assert.equal(
  platformFlows.nextCommands.some((command) =>
    command.includes(platformEvidenceReviewCommand),
  ),
  true,
  "platform flow audit should expose the real platform review intake CLI",
);
assert.equal(
  platformFlows.nextCommands.includes(opsSubmissionIntegrityCommand),
  true,
  "platform flow audit should run OPS submission integrity before evidence-index writeback",
);
assert.equal(
  platformFlows.evidence.some((item) =>
    item.includes(
      "group_code2session_decrypt remains blocked via groupShare.enabled",
    ),
  ),
  true,
  "platform flow audit should expose the open required platform flow statuses",
);
assert.equal(
  platformFlows.evidence.some((item) =>
    item.includes(
      "ops/release/w4-02-platform-evidence-index.json remains blocked with 6 open items",
    ),
  ),
  true,
  "platform flow audit should expose the platform evidence index summary",
);
assert.equal(
  platformFlows.evidence.some((item) =>
    item.includes(
      "ops/release/v1-launch-ops-submission-integrity.json remains blocked_missing_ops_reports for required_platform_flows",
    ),
  ),
  true,
  "platform flow audit should expose OPS submission integrity status",
);

const uxGameFeel = audit.requirements.find(
  (requirement) => requirement.id === "ux_game_feel_review",
);
assert.deepEqual(uxGameFeel.dependsOnRequirementIds, []);
assert.deepEqual(uxGameFeel.commandScope, {
  type: "coordinated_owner_group",
  owner: "E",
  scopeId: "e_owner_gui_evidence",
  requirementIds: ["wave1_gui_evidence", "ux_game_feel_review"],
  reason:
    "Wave 1 GUI and UX game-feel share the E owner capture/intake chain; GUI submission integrity must see both report/result pairs.",
});
assert.equal(
  uxGameFeel.nextCommands[0],
  guiEvidencePreflightCommand,
  "UX game-feel audit should send E owner through the GUI evidence preflight first",
);
assert.equal(
  uxGameFeel.nextCommands.includes(guiSubmissionIntegrityCommand),
  true,
  "UX game-feel audit should expose the GUI submission integrity guard",
);
assert.deepEqual(
  uxGameFeel.nextCommands.slice(0, 6),
  [
    guiEvidencePreflightCommand,
    wave1CaptureCommand,
    wave1IntakeCommand,
    uxCaptureCommand,
    uxIntakeCommand,
    guiSubmissionIntegrityCommand,
  ],
  "UX game-feel audit single-requirement commands should run GUI submission integrity only after both W1 and UX intake validators",
);
assert.equal(
  uxGameFeel.nextCommands.indexOf(wave1EvidenceIndexTestCommand) >
    uxGameFeel.nextCommands.indexOf(guiSubmissionIntegrityCommand),
  true,
  "Wave 1 evidence-index test should come after GUI submission integrity in the grouped audit path",
);
assert.equal(
  uxGameFeel.nextCommands.indexOf(uxEvidenceIndexTestCommand) >
    uxGameFeel.nextCommands.indexOf(guiSubmissionIntegrityCommand),
  true,
  "UX evidence-index test should come after GUI submission integrity",
);
assert.equal(
  uxGameFeel.nextCommands.includes(releaseOwnerDowngradeCommand),
  false,
  "UX game-feel audit primary commands should not include release-owner downgrade",
);
assert.equal(
  uxGameFeel.nextCommands.includes(opsDecisionSubmissionIntegrityCommand),
  false,
  "UX game-feel audit primary commands should not include downgrade follow-up checks",
);
assert.deepEqual(uxGameFeel.downgradeCommands, [
  releaseOwnerDowngradeCommand,
  opsDecisionSubmissionIntegrityCommand,
]);
assert.equal(
  uxGameFeel.sourceRefs.includes(
    "ops/release/v1-launch-gui-submission-integrity.json",
  ),
  true,
  "UX game-feel audit should cite the GUI submission integrity artifact",
);
assert.equal(
  uxGameFeel.sourceRefs.includes(
    "ops/release/ux-game-feel-review-intake-result.json",
  ),
  true,
  "UX game-feel audit should cite the real review intake result",
);
assert.equal(
  uxGameFeel.nextCommands.some((command) =>
    command.includes("tools/release/ux-game-feel-review-intake.mjs --validate") &&
    command.includes("--output ops/release/ux-game-feel-review-intake-result.json"),
  ),
  true,
  "UX game-feel audit should expose the real UX review intake CLI",
);
assert.equal(
  uxGameFeel.evidence.some((item) =>
    item.includes(
      "ops/release/v1-launch-gui-submission-integrity.json remains blocked_missing_owner_reports for ux_game_feel_review",
    ),
  ),
  true,
  "UX game-feel audit should expose report/result submission integrity status",
);
assert.equal(
  uxGameFeel.evidence.some((item) =>
    item.includes(
      "ops/release/ux-game-feel-evidence-index.json remains needs_review with 2 open items",
    ),
  ),
  true,
  "UX game-feel audit should expose the blocking evidence index summary",
);

const telemetryLive = audit.requirements.find(
  (requirement) => requirement.id === "telemetry_live",
);
assert.deepEqual(
  telemetryLive.dependsOnRequirementIds,
  ["cloudbase_live_smoke"],
  "telemetry live should show its CloudBase live dependency in the audit row",
);
assert.equal(
  telemetryLive.sourceRefs.includes(
    "ops/release/w3-02-telemetry-live-review-intake-result.json",
  ),
  true,
  "telemetry audit should cite the telemetry live review intake result",
);
assert.equal(
  telemetryLive.sourceRefs.includes(
    "ops/release/v1-launch-ops-submission-integrity.json",
  ),
  true,
  "telemetry audit should cite the OPS submission integrity artifact",
);
assert.equal(
  telemetryLive.nextCommands.includes(opsSubmissionIntegrityCommand),
  true,
  "telemetry audit should run OPS submission integrity before evidence-index writeback",
);
assert.equal(
  telemetryLive.evidence.some((item) =>
    item.includes(
      "ops/release/w3-02-telemetry-live-evidence-index.json remains blocked_live_evidence with 5 open items",
    ),
  ),
  true,
  "telemetry audit should expose the blocking live evidence index summary",
);
assert.equal(
  telemetryLive.evidence.some((item) =>
    item.includes(
      "ops/release/v1-launch-ops-submission-integrity.json remains blocked_missing_ops_reports for telemetry_live",
    ),
  ),
  true,
  "telemetry audit should expose report/result submission integrity status",
);

const stagingLoad = audit.requirements.find(
  (requirement) => requirement.id === "staging_load_test",
);
assert.deepEqual(
  stagingLoad.dependsOnRequirementIds,
  ["cloudbase_live_smoke"],
  "staging load should show its CloudBase live dependency in the audit row",
);
assert.equal(
  stagingLoad.sourceRefs.includes(
    "ops/release/w3-04-staging-load-review-intake-result.json",
  ),
  true,
  "staging load audit should cite the staging load review intake result",
);
assert.equal(
  stagingLoad.sourceRefs.includes(
    "ops/release/v1-launch-ops-submission-integrity.json",
  ),
  true,
  "staging load audit should cite the OPS submission integrity artifact",
);
assert.equal(
  stagingLoad.nextCommands.includes(opsSubmissionIntegrityCommand),
  true,
  "staging load audit should run OPS submission integrity before evidence-index writeback",
);
assert.equal(
  stagingLoad.evidence.some((item) =>
    item.includes(
      "ops/release/w3-04-staging-load-evidence-index.json remains blocked_staging_live with 7 open items",
    ),
  ),
  true,
  "staging load audit should expose the blocking evidence index summary",
);
assert.equal(
  stagingLoad.evidence.some((item) =>
    item.includes(
      "ops/release/v1-launch-ops-submission-integrity.json remains blocked_missing_ops_reports for staging_load_test",
    ),
  ),
  true,
  "staging load audit should expose report/result submission integrity status",
);

for (const requirement of [
  cloudbase,
  dataSource,
  wave1Gui,
  uxGameFeel,
  platformFlows,
  telemetryLive,
  stagingLoad,
]) {
  assert.equal(
    requirement.nextCommands.includes(releaseOwnerDowngradeCommand),
    false,
    `${requirement.id} audit primary commands should not include release-owner downgrade`,
  );
  assert.equal(
    requirement.nextCommands.includes(opsDecisionSubmissionIntegrityCommand),
    false,
    `${requirement.id} audit primary commands should not include downgrade follow-up checks`,
  );
  assert.deepEqual(
    requirement.downgradeCommands,
    [releaseOwnerDowngradeCommand, opsDecisionSubmissionIntegrityCommand],
    `${requirement.id} audit should keep release-owner downgrade commands separate`,
  );
}

const opsMapping = audit.requirements.find(
  (requirement) => requirement.id === "ops_m17_mapping_review",
);
assert.equal(opsMapping.status, "blocked");
assert.deepEqual(opsMapping.dependsOnRequirementIds, []);
assert.deepEqual(opsMapping.openItemIds, [
  "m17_mapping_review",
  "m17_mapping_review_result",
  "m17_dryrun_not_executed",
  "m17_100_plus_metrics_not_met",
]);
assert.equal(
  opsMapping.sourceRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
  ),
  true,
);
assert.equal(
  opsMapping.sourceRefs.includes(
    "ops/release/v1-launch-ops-decision-draft-pack.json",
  ),
  true,
);
assert.equal(
  opsMapping.sourceRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
  ),
  true,
);
assert.equal(
  opsMapping.sourceRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
  ),
  true,
);
assert.equal(
  opsMapping.nextCommands.some((command) =>
    command.includes(m17MappingReviewCommand),
  ),
  true,
  "OPS mapping audit should expose the real M17 review intake CLI",
);

const releaseGuard = audit.requirements.find(
  (requirement) => requirement.id === "release_decision_guard",
);
assert.equal(releaseGuard.status, "blocked");
assert.deepEqual(
  releaseGuard.dependsOnRequirementIds,
  [
    "release_artifact_safety_scan",
    "blocking_input_request_freshness",
    "owner_command_integrity",
    "cloudbase_live_smoke",
    "data_source_live_sample",
    "wave1_gui_evidence",
    "ux_game_feel_review",
    "required_platform_flows",
    "telemetry_live",
    "staging_load_test",
    "ops_m17_mapping_review",
  ],
  "release decision guard should show every prerequisite requirement before owner can use it as a go signal",
);
assert.equal(releaseGuard.canChangeToGo, false);
assert.equal(releaseGuard.canEnterProductionRc, false);
assert.equal(releaseGuard.grayExpansionStatus, "no_go_to_full_gray");
assert.equal(releaseGuard.evidenceIndexStatus, "fail");
assert.equal(releaseGuard.evidenceIndexOpenCount, 7);
assert.equal(releaseGuard.evidenceIndexOpenItemCount, 41);
assert.deepEqual(
  releaseGuard.reviewWindowStaleness,
  audit.reviewWindowStaleness,
  "release decision guard row should carry the elapsed owner review window as structured action data",
);
assert.deepEqual(
  releaseGuard.reviewWindowCurrentness,
  audit.reviewWindowCurrentness,
  "release decision guard row should carry the 2026-05-24 review currentness action data",
);
assert.deepEqual(
  releaseGuard.releaseSafetyScanGuard,
  {
    status: "pass",
    sourcePath: "ops/release/v1-launch-release-safety-scan.json",
    violationCount: 0,
    stillNoGo: true,
    canSatisfyReleaseGuard: true,
    blockingReasons: [],
  },
  "release decision guard row should expose the release artifact safety scan gate",
);
assert.deepEqual(
  releaseGuard.blockingInputRequestFreshnessGuard,
  {
    status: "pass",
    sourcePath: "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
    requestCount: 9,
    blockingReasonCount: 0,
    noCredentialPrivateInputPolicyMatches: true,
    stillNoGo: true,
    canSatisfyReleaseGuard: true,
    blockingReasons: [],
  },
  "release decision guard row should expose the blocking input freshness gate",
);
assert.deepEqual(
  releaseGuard.ownerCommandIntegrityGuard,
  {
    status: "pass",
    sourcePath: "ops/release/v1-launch-owner-command-integrity.json",
    commandCount: ownerCommandIntegrity.summary.commandCount,
    scriptMissingCount: 0,
    unsafeCommandCount: 0,
    outputPathViolationCount: 0,
    validatePathViolationCount: 0,
    envAssignmentViolationCount: 0,
    stillNoGo: true,
    canSatisfyReleaseGuard: true,
    blockingReasons: [],
  },
  "release decision guard row should expose the owner command integrity gate",
);
assert.deepEqual(
  releaseGuard.releaseOwnerDowngradeGuard,
  releaseDecisionGuardArtifact.releaseOwnerDowngradeGuard,
  "release decision guard row should expose structured release-owner downgrade guard data",
);
assert.equal(
  releaseGuard.evidence.includes(
    `owner command integrity status=pass; commandCount=${ownerCommandIntegrity.summary.commandCount}; scriptMissingCount=0; unsafeCommandCount=0; outputPathViolationCount=0; validatePathViolationCount=0; envAssignmentViolationCount=0; canSatisfyReleaseGuard=true; stillNoGo=true`,
  ),
  true,
  "release decision guard evidence should summarize owner command integrity",
);
assert.equal(
  releaseGuard.nextCommands.includes(ownerCommandIntegrityCommand),
  true,
  "release decision guard nextCommands should tell owner to rerun owner command integrity before the release guard",
);
assert.equal(
  releaseGuard.sourceRefs.includes("ops/release/w4-02-readiness-summary.json"),
  true,
);
assert.equal(
  releaseGuard.sourceRefs.includes(
    "ops/release/v1-launch-release-safety-scan.json",
  ),
  true,
  "release decision audit should cite the release artifact safety scan source",
);
assert.equal(
  releaseGuard.sourceRefs.includes(
    "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
  ),
  true,
  "release decision audit should cite the blocking input freshness source",
);
assert.equal(
  releaseGuard.sourceRefs.includes(
    "ops/release/v1-launch-owner-command-integrity.json",
  ),
  true,
  "release decision audit should cite the owner command integrity source",
);
assert.equal(
  releaseGuard.sourceRefs.includes(
    "ops/release/v1-launch-review-window-currentness.json",
  ),
  true,
  "release decision audit should cite the review window currentness source",
);
assert.equal(
  releaseGuard.evidence.some((item) =>
    item.includes("review window currentness status=review_window_recheck_required"),
  ),
  true,
  "release decision audit should surface the current review window recheck status",
);
assert.equal(
  releaseGuard.sourceRefs.includes(
    "ops/release/v1-launch-ops-decision-draft-pack.json",
  ),
  true,
);
assert.equal(
  releaseGuard.evidence.some((item) =>
    item.includes(
      "production evidence index ops/release/w0-01-cloudbase-live-evidence-index.json",
    ),
  ),
  true,
);
assert.equal(
  releaseGuard.evidence.some((item) =>
    item.includes("release-owner downgrade intake result is missing"),
  ),
  true,
  "release decision audit should expose release-owner downgrade result validation reasons",
);
assert.equal(
  releaseGuard.sourceRefs.includes("ops/release/w4-02-review-snapshot.json"),
  true,
  "release decision audit should cite the review snapshot for no-go review window freshness",
);
assert.equal(
  releaseGuard.evidence.some((item) =>
    item.includes(
      "review window elapsed; schedule next owner review at 2026-05-21T18:00:00+08:00",
    ),
  ),
  true,
  "release decision audit should surface elapsed review window follow-up",
);
assert.equal(
  releaseGuard.evidence.some((item) =>
    item.includes(
      "release artifact safety scan status=pass; violationCount=0; canSatisfyReleaseGuard=true",
    ),
  ),
  true,
  "release decision audit should surface the safety scan prerequisite summary",
);
assert.equal(
  releaseGuard.evidence.some((item) =>
    item.includes(
      "blocking input request freshness status=pass; blockingReasonCount=0; noCredentialPrivateInputPolicyMatches=true; canSatisfyReleaseGuard=true",
    ),
  ),
  true,
  "release decision audit should surface the blocking input freshness prerequisite summary",
);

assert.deepEqual(audit.blockingSummary, {
  productionRequiredOpenCount: 10,
  productionEvidenceIndexOpenCount: 7,
  grayExpansionOpenCount: 4,
  opsDryRunOpenCount: 3,
  externalInputBlockerIds: ["W0-01", "W0-02"],
  evidenceIndexOpenCount: 8,
});
assert.deepEqual(audit.nextLocalProgress, {
  stillNoGo: true,
  noCredentialRequiredRequirementIds: [
    "wave1_gui_evidence",
    "ux_game_feel_review",
    "ops_m17_mapping_review",
  ],
  readyWithoutPrivateInputRequirementIds: [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ],
  privateInputRequiredRequirementIds: ["ops_m17_mapping_review"],
  externalInputBlockedRequirementIds: [
    "cloudbase_live_smoke",
    "data_source_live_sample",
  ],
  dependencyWaitingRequirementIds: [
    "required_platform_flows",
    "telemetry_live",
    "staging_load_test",
    "release_decision_guard",
  ],
  evidenceOnly: true,
  doesNotCloseRequirements: true,
  noCredentialDoesNotMeanNoPrivateInput: true,
});
assert.deepEqual(audit.nextRequiredActions, [
  "Provide dev/staging CloudBase environment and close W0-01 live evidence intake.",
  "Provide provider credentials and close W0-02 live sample intake.",
  "Collect fresh Cocos/WDT 720x1280 Wave 1 and UX game-feel owner evidence.",
  "Close W4 platform evidence for required live sharing and group flows.",
  "Accept OPS-01 M17 mapping review and close OPS-02 Dry Run readiness before 100+ gray expansion.",
]);

const { stdout: cloudbaseAuditStdout } = await execFileAsync(
  process.execPath,
  [scriptPath, "--print", "--requirement", "cloudbase_live_smoke"],
  {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  },
);
const cloudbaseAuditPrint = JSON.parse(cloudbaseAuditStdout);
assert.equal(cloudbaseAuditPrint.status, "requirement_view");
assert.equal(cloudbaseAuditPrint.policy.scopedRequirementOnly, true);
assert.equal(cloudbaseAuditPrint.policy.doesNotCloseRequirements, true);
assert.equal(cloudbaseAuditPrint.sourceAudit.status, "not_complete");
assert.equal(cloudbaseAuditPrint.sourceAudit.blockingRequirementCount, 9);
assert.equal(cloudbaseAuditPrint.sourceAudit.canMarkGoalComplete, false);
assert.deepEqual(
  cloudbaseAuditPrint.reviewWindowStaleness,
  audit.reviewWindowStaleness,
  "scoped requirement views should keep the release review recency warning visible",
);
assert.deepEqual(
  cloudbaseAuditPrint.reviewWindowCurrentness,
  audit.reviewWindowCurrentness,
  "scoped requirement views should keep the current release review recheck visible",
);
assert.deepEqual(
  cloudbaseAuditPrint.w0ExternalReadinessCurrentness,
  audit.w0ExternalReadinessCurrentness,
  "scoped requirement views should keep the W0 external probe currentness visible",
);
assert.deepEqual(cloudbaseAuditPrint.blockingRequirementIds, [
  "cloudbase_live_smoke",
]);
assert.equal(cloudbaseAuditPrint.requirement.id, "cloudbase_live_smoke");
assert.equal(cloudbaseAuditPrint.requirement.owner, "C");
assert.equal(cloudbaseAuditPrint.requirement.status, "blocked");
assert.deepEqual(cloudbaseAuditPrint.requirement.dependsOnRequirementIds, []);
assert.equal(
  cloudbaseAuditPrint.requirement.sourceRefs.includes(
    "ops/release/w0-01-cloudbase-live-evidence-index.json",
  ),
  true,
);
assert.deepEqual(cloudbaseAuditPrint.nextLocalProgress, {
  stillNoGo: true,
  noCredentialRequiredRequirementIds: [],
  readyWithoutPrivateInputRequirementIds: [],
  privateInputRequiredRequirementIds: [],
  externalInputBlockedRequirementIds: ["cloudbase_live_smoke"],
  dependencyWaitingRequirementIds: [],
  evidenceOnly: true,
  doesNotCloseRequirements: true,
  noCredentialDoesNotMeanNoPrivateInput: true,
});
const cloudbaseAuditSerialized = JSON.stringify(cloudbaseAuditPrint);
assert.equal(cloudbaseAuditSerialized.includes("data_source_live_sample"), false);
assert.equal(cloudbaseAuditSerialized.includes("wave1_gui_evidence"), false);

const { stdout: telemetryAuditStdout } = await execFileAsync(
  process.execPath,
  [scriptPath, "--print", "--requirement", "telemetry_live"],
  {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  },
);
const telemetryAuditPrint = JSON.parse(telemetryAuditStdout);
assert.equal(telemetryAuditPrint.status, "requirement_view");
assert.equal(telemetryAuditPrint.requirement.id, "telemetry_live");
assert.deepEqual(telemetryAuditPrint.requirement.dependsOnRequirementIds, [
  "cloudbase_live_smoke",
]);
assert.deepEqual(telemetryAuditPrint.nextLocalProgress, {
  stillNoGo: true,
  noCredentialRequiredRequirementIds: [],
  readyWithoutPrivateInputRequirementIds: [],
  privateInputRequiredRequirementIds: [],
  externalInputBlockedRequirementIds: [],
  dependencyWaitingRequirementIds: ["telemetry_live"],
  evidenceOnly: true,
  doesNotCloseRequirements: true,
  noCredentialDoesNotMeanNoPrivateInput: true,
});

const { stdout: wave1AuditStdout } = await execFileAsync(
  process.execPath,
  [scriptPath, "--print", "--requirement", "wave1_gui_evidence"],
  {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  },
);
const wave1AuditPrint = JSON.parse(wave1AuditStdout);
assert.equal(wave1AuditPrint.status, "requirement_view");
assert.deepEqual(wave1AuditPrint.requirement.commandScope, {
  type: "coordinated_owner_group",
  owner: "E",
  scopeId: "e_owner_gui_evidence",
  requirementIds: ["wave1_gui_evidence", "ux_game_feel_review"],
  reason:
    "Wave 1 GUI and UX game-feel share the E owner capture/intake chain; GUI submission integrity must see both report/result pairs.",
});
assert.deepEqual(
  wave1AuditPrint.requirement.nextCommands.slice(0, 6),
  [
    guiEvidencePreflightCommand,
    wave1CaptureCommand,
    wave1IntakeCommand,
    uxCaptureCommand,
    uxIntakeCommand,
    guiSubmissionIntegrityCommand,
  ],
  "scoped Wave 1 GUI view should explain its grouped E owner command scope while keeping the grouped command order",
);

assert.equal(
  audit.generatedFrom.includes("ops/release/v1-launch-release-safety-scan.json"),
  true,
);
assert.equal(
  audit.generatedFrom.includes("ops/release/w4-02-review-snapshot.json"),
  true,
);
assert.equal(
  audit.generatedFrom.includes(
    "ops/release/v1-launch-review-window-currentness.json",
  ),
  true,
);
assert.equal(
  audit.generatedFrom.includes(
    "ops/release/w0-external-readiness-currentness.json",
  ),
  true,
);
assert.equal(
  audit.generatedFrom.includes(
    "ops/release/v1-launch-gui-submission-integrity.json",
  ),
  true,
);
assert.equal(
  audit.generatedFrom.includes(
    "ops/release/v1-launch-w0-external-submission-integrity.json",
  ),
  true,
);
assert.equal(
  audit.generatedFrom.includes(
    "ops/release/v1-launch-submission-readiness-index.json",
  ),
  true,
);
assert.equal(
  audit.generatedFrom.includes(
    "ops/release/v1-launch-closure-readiness-index.json",
  ),
  true,
);
assert.equal(
  audit.generatedFrom.includes(
    "ops/release/v1-launch-owner-command-integrity.json",
  ),
  true,
);

const serialized = JSON.stringify(audit);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

const staleDecisionRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "v1-audit-stale-decision-"),
);

try {
  const syntheticChecklist = cloneJson(readJson("ops/release/w4-02-rc-checklist.json"));
  const syntheticSummary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const syntheticGuard = cloneJson(
    readJson("ops/release/w4-02-release-decision-guard.json"),
  );
  const syntheticHandoff = cloneJson(readJson("ops/release/w4-02-owner-handoff.json"));
  const syntheticReviewSnapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const syntheticW0Readiness = cloneJson(
    readJson("ops/release/w0-external-readiness-snapshot.json"),
  );
  const syntheticDryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );

  syntheticSummary.productionBlockers = [];
  syntheticSummary.requiredPlatformFlowBlockers = [];
  syntheticSummary.evidenceIndexes = syntheticSummary.evidenceIndexes.map((index) => ({
    ...index,
    status: "pass",
    productionStatus: "pass",
    blocksProduction: false,
    openItemCount: 0,
    openItems: [],
  }));
  syntheticGuard.recordedDecision = {
    ...syntheticGuard.recordedDecision,
    status: "no_go_to_production",
  };
  syntheticGuard.computedDecision = {
    ...syntheticGuard.computedDecision,
    status: "ready_for_release_owner_go_review",
  };
  syntheticGuard.statusMatchesComputed = false;
  syntheticGuard.canChangeToGo = true;
  syntheticGuard.canEnterProductionRc = false;
  syntheticGuard.requiredOpenItemCount = 0;
  syntheticGuard.requiredOpenItemIds = [];
  syntheticGuard.evidenceIndexGuard = {
    status: "pass",
    openIndexCount: 0,
    openItemCount: 0,
    openIndexPaths: [],
  };
  syntheticGuard.blockingReasons = [
    "recorded release decision remains no_go_to_production; update ops/release/w4-02-review-snapshot.json to ready_for_release_owner_go_review after release-owner go review before production RC",
  ];
  syntheticGuard.grayExpansionGuard = {
    ...syntheticGuard.grayExpansionGuard,
    status: "ready_for_gray_expansion_review",
    openItemIds: [],
    blockingReasons: [],
    canInviteDryRun: true,
    canExpand100Plus: true,
  };
  syntheticW0Readiness.blockedTasks = [];
  syntheticDryRunGuard.canInviteDryRun = true;
  syntheticDryRunGuard.canExpand100Plus = true;
  syntheticDryRunGuard.openBlockerIds = [];
  syntheticDryRunGuard.blockingReasons = [];

  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    syntheticChecklist,
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    syntheticSummary,
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w4-02-release-decision-guard.json",
    syntheticGuard,
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w4-02-owner-handoff.json",
    syntheticHandoff,
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    syntheticReviewSnapshot,
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/release/v1-launch-review-window-currentness.json",
    readJson("ops/release/v1-launch-review-window-currentness.json"),
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w0-external-readiness-snapshot.json",
    syntheticW0Readiness,
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w0-external-readiness-currentness.json",
    readJson("ops/release/w0-external-readiness-currentness.json"),
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
    readJson("ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json"),
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    syntheticDryRunGuard,
  );

  const staleDecisionAudit = buildV1LaunchCompletionAudit({
    repoRoot: staleDecisionRepoRoot,
  });
  const staleReleaseGuard = staleDecisionAudit.requirements.find(
    (requirement) => requirement.id === "release_decision_guard",
  );

  assert.equal(staleDecisionAudit.canEnterProductionRc, false);
  assert.equal(staleDecisionAudit.canMarkGoalComplete, false);
  assert.equal(staleDecisionAudit.status, "not_complete");
  assert.equal(staleReleaseGuard.status, "blocked");
  assert.equal(staleReleaseGuard.canChangeToGo, true);
  assert.equal(staleReleaseGuard.canEnterProductionRc, false);
  assert.equal(
    staleReleaseGuard.evidence.some((item) =>
      item.includes("recorded release decision remains no_go_to_production"),
    ),
    true,
  );
} finally {
  rmSync(staleDecisionRepoRoot, { recursive: true, force: true });
}

console.log("v1 launch completion audit passed");
