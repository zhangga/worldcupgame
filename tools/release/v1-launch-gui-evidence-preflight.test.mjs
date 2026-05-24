import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchGuiEvidencePreflight } from "./v1-launch-gui-evidence-preflight.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const preflightPath = path.join(
  repoRoot,
  "ops/release/v1-launch-gui-evidence-preflight.json",
);
const scriptPath = path.join(__dirname, "v1-launch-gui-evidence-preflight.mjs");
const execFileAsync = promisify(execFile);

async function main() {
  const preflight = await buildV1LaunchGuiEvidencePreflight({ repoRoot });
  const persisted = JSON.parse(await readFile(preflightPath, "utf8"));

  assert.deepEqual(persisted, preflight);
  assert.equal(preflight.version, "v1-launch-gui-evidence-preflight-20260520");
  assert.equal(preflight.project, "夏日足球杯");
  assert.equal(preflight.releaseDate, "2026-06-11");
  assert.equal(preflight.generatedAt, "2026-05-20T05:00:00.000+08:00");
  assert.equal(preflight.status, "manual_gui_evidence_needed");
  assert.equal(preflight.owner, "E");
  assert.equal(preflight.policy.redactedPreflightOnly, true);
  assert.equal(preflight.policy.rawEvidenceCommitted, false);
  assert.equal(preflight.policy.generatedReportsAreNotEvidence, true);
  assert.equal(preflight.policy.doesNotCloseRequirements, true);
  assert.equal(
    preflight.generatedFrom.includes(
      "ops/release/v1-launch-gui-tooling-readiness.json",
    ),
    true,
  );
  assert.equal(
    preflight.generatedFrom.includes(
      "ops/release/v1-launch-gui-tooling-currentness.json",
    ),
    true,
  );

  assert.deepEqual(preflight.readyRequirementIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.deepEqual(preflight.sourceLocalReadySlice.readyWithoutPrivateInputActionIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.equal(preflight.sourceCompletionAudit.status, "not_complete");
  assert.equal(preflight.sourceCompletionAudit.canMarkGoalComplete, false);
  assert.equal(preflight.sourceCompletionAudit.canEnterProductionRc, false);

  assert.deepEqual(preflight.visualBaseline, {
    orientation: "portrait",
    designResolution: "720x1280",
    safeContentWidth: 640,
  });

  assert.equal(preflight.summary.openCaptureItemCount, 8);
  assert.equal(preflight.summary.wave1OpenSurfaceCount, 6);
  assert.equal(preflight.summary.uxOpenSurfaceCount, 1);
  assert.equal(preflight.summary.clientSettingsOpenCount, 1);
  assert.equal(preflight.summary.missingEvidenceCount, 22);
  assert.equal(preflight.summary.allOpenItemsHavePlaybooks, true);
  assert.equal(preflight.summary.allOpenItemsHaveValidateCommands, true);
  assert.equal(preflight.summary.allOpenItemsBlockRawEvidence, true);
  assert.equal(preflight.summary.allVisualItemsRequire720x1280, true);
  assert.equal(preflight.summary.cocosInformationNeedsOwnerConfirmation, true);
  assert.equal(preflight.summary.guiToolingReadyForManualCapture, true);
  assert.equal(preflight.summary.guiToolingProbeStaleForCurrentReviewDate, false);
  assert.equal(preflight.summary.mustRerunToolingProbeBeforeManualCapture, false);
  assert.equal(preflight.summary.stillNoGo, true);

  assert.equal(
    preflight.guiToolingReadiness.sourcePath,
    "ops/release/v1-launch-gui-tooling-readiness.json",
  );
  assert.equal(preflight.guiToolingReadiness.status, "ready_for_manual_gui_capture");
  assert.equal(preflight.guiToolingReadiness.readyForManualGuiCapture, true);
  assert.deepEqual(preflight.guiToolingReadiness.blockingToolIds, []);
  assert.deepEqual(preflight.guiToolingReadiness.requiredViewport, {
    orientation: "portrait",
    width: 720,
    height: 1280,
  });
  assert.equal(
    preflight.guiToolingCurrentness.sourcePath,
    "ops/release/v1-launch-gui-tooling-currentness.json",
  );
  assert.equal(preflight.guiToolingCurrentness.status, "gui_tooling_current_ready_for_manual_capture");
  assert.equal(preflight.guiToolingCurrentness.currentReviewDate, "2026-05-23");
  assert.equal(preflight.guiToolingCurrentness.toolingProbeStaleForCurrentReviewDate, false);
  assert.equal(preflight.guiToolingCurrentness.mustRerunToolingProbeBeforeManualCapture, false);
  assert.equal(preflight.guiToolingCurrentness.stillNoGo, true);

  const itemIds = preflight.captureQueue.map((item) => item.id);
  assert.deepEqual(itemIds, [
    "onboarding_first_session",
    "match_center_scan",
    "match_detail_prediction_states",
    "settlement_claim_reveal",
    "growth_upgrade_flow",
    "post_match_share_band",
    "player_home_game_feel",
    "client/settings/v2/packages/information.json",
  ]);

  const onboarding = preflight.captureQueue.find(
    (item) => item.id === "onboarding_first_session",
  );
  assert.equal(onboarding.requirementId, "wave1_gui_evidence");
  assert.equal(onboarding.type, "visual_surface");
  assert.equal(onboarding.evidenceIndexPath, "ops/release/w1-core-flow-gui-evidence-index.json");
  assert.deepEqual(onboarding.validateCommands, [
    "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json",
  ]);
  assert.equal(
    onboarding.missingEvidence.includes("fresh_cocos_720x1280_onboarding_first_session"),
    true,
  );
  assert.equal(
    onboarding.missingEvidence.includes("fresh_wdt_720x1280_onboarding_first_session"),
    true,
  );
  assert.equal(onboarding.recordOnly.includes("evidence id"), true);
  assert.equal(onboarding.doNotRecord.includes("raw screenshot or recording"), true);
  assert.equal(onboarding.requires720x1280, true);

  const playerHome = preflight.captureQueue.find(
    (item) => item.id === "player_home_game_feel",
  );
  assert.equal(playerHome.requirementId, "ux_game_feel_review");
  assert.equal(playerHome.type, "visual_surface");
  assert.equal(playerHome.evidenceIndexPath, "ops/release/ux-game-feel-evidence-index.json");
  assert.deepEqual(playerHome.validateCommands, [
    "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
  ]);
  assert.equal(playerHome.missingEvidence.includes("ux_owner_signoff"), true);
  assert.deepEqual(playerHome.acceptanceChecks, [
    "playerHomeVisible",
    "promotionMomentVisible",
    "attributeUpgradeFeedbackVisible",
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
  ]);
  assert.equal(playerHome.requires720x1280, true);

  const settings = preflight.captureQueue.at(-1);
  assert.equal(settings.type, "client_settings_confirmation");
  assert.equal(settings.requirementId, "ux_game_feel_review");
  assert.equal(settings.status, "needs_review");
  assert.deepEqual(settings.missingEvidence, [
    "cocos_information_json_release_owner_confirmation",
  ]);
  assert.equal(settings.cocosInformation.customSplash.enable, true);
  assert.equal(settings.cocosInformation.customSplash.complete, false);
  assert.equal(settings.cocosInformation.customSplash.formHost, "creator-api.cocos.com");
  assert.equal(settings.cocosInformation.customSplash.formSidRedacted, true);
  assert.equal(settings.cocosInformation.removeSplash.enable, true);
  assert.equal(settings.cocosInformation.removeSplash.complete, false);
  assert.equal(settings.cocosInformation.removeSplash.formHost, "creator-api.cocos.com");
  assert.equal(settings.cocosInformation.removeSplash.formSidRedacted, true);
  assert.equal(settings.cocosInformation.releaseRisk, "needs_release_owner_confirmation");
  assert.deepEqual(settings.validateCommands, [
    "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
  ]);

  assert.deepEqual(preflight.minimumEvidenceOutputs, [
    "ops/release/w1-core-flow-review-intake-result.json",
    "ops/release/ux-game-feel-review-intake-result.json",
  ]);
  assert.equal(preflight.reportAssemblyPlan.stillNoGo, true);
  assert.equal(preflight.reportAssemblyPlan.generatedReportsAreNotEvidence, true);
  assert.equal(preflight.reportAssemblyPlan.summary.reportCount, 2);
  assert.equal(preflight.reportAssemblyPlan.summary.allReportsHaveValidateCommands, true);
  assert.equal(preflight.reportAssemblyPlan.summary.allReportsRequire720x1280, true);
  assert.equal(preflight.reportAssemblyPlan.summary.allReportsBlockRawEvidence, true);
  assert.equal(preflight.reportAssemblyPlan.summary.allReportsDeclareFreshReviewCutoff, true);
  assert.equal(preflight.reportAssemblyPlan.summary.allReportsRequireReviewedAt, true);

  const w1Report = preflight.reportAssemblyPlan.reports.find(
    (report) => report.requirementId === "wave1_gui_evidence",
  );
  assert.equal(w1Report.reportPath, "ops/release/w1-core-flow-review-intake-report.json");
  assert.equal(w1Report.resultPath, "ops/release/w1-core-flow-review-intake-result.json");
  assert.equal(w1Report.contractPath, "ops/release/w1-core-flow-review-intake-contract.json");
  assert.equal(w1Report.acceptedReviewVersion, "w1-core-flow-manual-review-report-20260519");
  assert.equal(w1Report.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");
  assert.deepEqual(w1Report.requiredReviewFields, [
    "version",
    "reviewedAt",
    "status",
    "orientation",
    "viewport",
  ]);
  assert.deepEqual(w1Report.reviewFreshness, {
    reviewedAtField: "reviewedAt",
    notBefore: "2026-05-22T00:00:00+08:00",
    enforcedByValidateCommand: true,
    staleResultStatus: "blocked_unsafe_review_record",
  });
  assert.equal(w1Report.requiredOrientation, "portrait");
  assert.equal(w1Report.requiredViewport, "720x1280");
  assert.deepEqual(w1Report.requiredTargetIds, [
    "onboarding_first_session",
    "match_center_scan",
    "match_detail_prediction_states",
    "settlement_claim_reveal",
    "growth_upgrade_flow",
    "post_match_share_band",
  ]);
  assert.equal(w1Report.requiredEvidenceKeys.length, 18);
  assert.deepEqual(w1Report.requiredChecks, [
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
  ]);
  assert.equal(w1Report.captureItemIds.length, 6);
  assert.equal(w1Report.rawEvidenceCommittedRequired, false);
  assert.equal(w1Report.templateSkeletonBlocked, true);
  assert.equal(w1Report.doNotRecord.includes("raw screenshot or recording"), true);

  const uxReport = preflight.reportAssemblyPlan.reports.find(
    (report) => report.requirementId === "ux_game_feel_review",
  );
  assert.equal(uxReport.reportPath, "ops/release/ux-game-feel-review-intake-report.json");
  assert.equal(uxReport.resultPath, "ops/release/ux-game-feel-review-intake-result.json");
  assert.equal(uxReport.contractPath, "ops/release/ux-game-feel-review-intake-contract.json");
  assert.equal(uxReport.acceptedReviewVersion, "ux-game-feel-manual-review-report-20260519");
  assert.equal(uxReport.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");
  assert.deepEqual(uxReport.requiredReviewFields, [
    "version",
    "reviewedAt",
    "status",
    "orientation",
    "viewport",
  ]);
  assert.deepEqual(uxReport.reviewFreshness, {
    reviewedAtField: "reviewedAt",
    notBefore: "2026-05-22T00:00:00+08:00",
    enforcedByValidateCommand: true,
    staleResultStatus: "blocked_unsafe_review_record",
  });
  assert.equal(uxReport.requiredViewport, "720x1280");
  assert.deepEqual(uxReport.requiredTargetIds, [
    "player_home_game_feel",
    "client/settings/v2/packages/information.json",
  ]);
  assert.deepEqual(uxReport.requiredEvidenceKeys, [
    "fresh_cocos_720x1280_player_home_game_feel",
    "fresh_wdt_720x1280_player_home_game_feel",
    "ux_owner_signoff",
    "cocos_information_json_release_owner_confirmation",
  ]);
  assert.deepEqual(uxReport.requiredChecks, [
    "playerHomeVisible",
    "promotionMomentVisible",
    "attributeUpgradeFeedbackVisible",
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
  ]);
  assert.deepEqual(uxReport.captureItemIds, [
    "player_home_game_feel",
    "client/settings/v2/packages/information.json",
  ]);
  assert.equal(uxReport.rawEvidenceCommittedRequired, false);
  assert.equal(uxReport.templateSkeletonBlocked, true);
  assert.equal(uxReport.doNotRecord.includes("raw SID URL"), true);

  assert.deepEqual(preflight.nextCommands, [
    "node tools/release/v1-launch-gui-tooling-readiness.mjs --print",
    "node tools/release/v1-launch-gui-tooling-currentness.mjs --print",
    "node tools/release/v1-launch-local-ready-slice.mjs --print --owner E",
    "manual: capture Cocos Preview and WDT 720x1280 Wave 1 core-flow evidence ids",
    "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json",
    "manual: capture Player Home game-feel Cocos Preview and WDT 720x1280 evidence ids",
    "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
    "node tools/release/v1-launch-gui-submission-integrity.mjs --print",
  ]);
  assert.equal(
    preflight.nextCommands.indexOf(
      "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
    ) <
      preflight.nextCommands.indexOf(
        "node tools/release/v1-launch-gui-submission-integrity.mjs --print",
      ),
    true,
    "GUI submission integrity should run after both W1 and UX intake validators",
  );
  assert.equal(
    preflight.nextCommands.includes(
      "node tools/release/v1-launch-gui-evidence-preflight.mjs --print",
    ),
    false,
  );

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  const printed = JSON.parse(stdout);
  assert.deepEqual(printed, preflight);

  const serialized = JSON.stringify(preflight);
  assert.equal(/sid=/.test(serialized), false);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch GUI evidence preflight passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
