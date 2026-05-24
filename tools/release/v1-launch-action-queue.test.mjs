import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildV1LaunchActionQueue } from "./v1-launch-action-queue.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const queuePath = path.join(repoRoot, "ops/release/v1-launch-action-queue.json");
const releaseOwnerDowngradeCommand =
  "node tools/release/w4-02-release-owner-downgrade-intake.mjs --validate ops/release/w4-02-release-owner-downgrade-intake-report.json --output ops/release/w4-02-release-owner-downgrade-intake-result.json";
const guiCommandScope = {
  type: "coordinated_owner_group",
  owner: "E",
  scopeId: "e_owner_gui_evidence",
  requirementIds: ["wave1_gui_evidence", "ux_game_feel_review"],
  reason:
    "Wave 1 GUI and UX game-feel share the E owner capture/intake chain; GUI submission integrity must see both report/result pairs.",
};
const opsDecisionSubmissionIntegrityCommand =
  "node tools/release/v1-launch-ops-decision-submission-integrity.mjs --print";
const w0ExternalCurrentnessCommand =
  "node tools/release/w0-external-readiness-currentness.mjs --print";
const w0ExternalCheckedProbeCommand =
  "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print";
const w0ExternalLegacyProbeCommand =
  "node tools/release/w0-external-readiness-snapshot.mjs --print";
const expectedReviewWindowCurrentness = {
  sourcePath: "ops/release/v1-launch-review-window-currentness.json",
  status: "review_window_recheck_required",
  checkedAt: "2026-05-24T09:00:00+08:00",
  priorRecommendedNextReviewAt: "2026-05-21T18:00:00+08:00",
  priorRecommendationElapsed: true,
  recommendedNextReviewAt: "2026-05-24T18:00:00+08:00",
  keepsNoGo: true,
  stillNoGo: true,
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

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function actionById(queue) {
  return new Map(queue.actions.map((action) => [action.requirementId, action]));
}

async function main() {
  const queue = await buildV1LaunchActionQueue({ repoRoot });
  const persisted = JSON.parse(await readFile(queuePath, "utf8"));
  const audit = await readJson("ops/release/v1-launch-completion-audit.json");
  const crosswalk = await readJson("ops/release/v1-launch-blocker-crosswalk.json");
  const releaseGuard = await readJson("ops/release/w4-02-release-decision-guard.json");
  const byId = actionById(queue);

  assert.deepEqual(persisted, queue);
  assert.equal(queue.version, "v1-launch-action-queue-20260520");
  assert.equal(queue.project, "夏日足球杯");
  assert.equal(queue.releaseDate, "2026-06-11");
  assert.equal(queue.status, "blocked_actions_open");
  assert.equal(queue.policy.redactedActionQueueOnly, true);
  assert.equal(queue.policy.rawEvidenceCommitted, false);
  assert.equal(queue.policy.generatedReportsAreNotEvidence, true);
  assert.equal(queue.policy.noCredentialDoesNotMeanNoPrivateInput, true);

  assert.deepEqual(
    queue.summary.openRequirementIds,
    audit.blockingRequirementIds,
  );
  assert.equal(queue.summary.actionCount, audit.blockingRequirementIds.length);
  assert.equal(queue.actions.length, audit.blockingRequirementIds.length);
  assert.equal(queue.summary.externalInputBlockedCount, 2);
  assert.equal(queue.summary.productionRequiredActionCount, 8);
  assert.equal(queue.summary.fullGrayBlocked, true);
  assert.deepEqual(queue.summary.noCredentialRequiredActionIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
    "ops_m17_mapping_review",
  ]);
  assert.deepEqual(queue.summary.privateInputRequiredActionIds, [
    "ops_m17_mapping_review",
  ]);
  assert.deepEqual(queue.summary.readyWithoutPrivateInputActionIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.equal(queue.summary.privateInputRequiredActionCount, 1);
  assert.equal(queue.summary.readyWithoutPrivateInputActionCount, 2);
  assert.equal(queue.summary.noCredentialDoesNotMeanNoPrivateInput, true);
  assert.equal(queue.summary.allActionsHaveOwner, true);
  assert.equal(queue.summary.allActionsHaveValidateTemplates, true);
  assert.equal(queue.summary.allActionsHaveTemplateSafety, true);
  assert.equal(queue.summary.allActionTemplateSkeletonsBlocked, true);
  assert.equal(queue.summary.allProductionActionsHaveDowngradePath, true);
  assert.deepEqual(queue.summary.rawEvidenceWarnings, []);

  assert.deepEqual(
    queue.actions.map((action) => action.requirementId),
    [
      "cloudbase_live_smoke",
      "data_source_live_sample",
      "wave1_gui_evidence",
      "ux_game_feel_review",
      "required_platform_flows",
      "telemetry_live",
      "staging_load_test",
      "ops_m17_mapping_review",
      "release_decision_guard",
    ],
  );

  const cloudbase = byId.get("cloudbase_live_smoke");
  assert.equal(cloudbase.sequence, 1);
  assert.equal(cloudbase.category, "external_input");
  assert.equal(cloudbase.owner, "C");
  assert.deepEqual(cloudbase.blockingExternalInputs, ["TCB_ENV"]);
  assert.equal(
    cloudbase.operatorCommands.includes(w0ExternalCurrentnessCommand),
    true,
  );
  assert.equal(
    cloudbase.operatorCommands.includes(w0ExternalCheckedProbeCommand),
    true,
  );
  assert.equal(cloudbase.operatorCommands.includes(w0ExternalLegacyProbeCommand), false);
  assert.equal(
    cloudbase.operatorCommands.indexOf(w0ExternalCurrentnessCommand) <
      cloudbase.operatorCommands.indexOf(w0ExternalCheckedProbeCommand),
    true,
    "CloudBase owner commands should check W0 currentness before rerunning the dated probe",
  );
  assert.equal(
    cloudbase.operatorCommands.some((command) =>
      command.includes("w0-external-readiness-env-probe.test.mjs"),
    ),
    false,
  );

  const dataSource = byId.get("data_source_live_sample");
  assert.equal(dataSource.sequence, 2);
  assert.deepEqual(dataSource.blockingExternalInputs, [
    "API_FOOTBALL_KEY",
    "FOOTBALL_DATA_TOKEN",
  ]);
  assert.equal(dataSource.category, "external_input");
  assert.equal(dataSource.operatorCommands.includes(w0ExternalCurrentnessCommand), true);
  assert.equal(dataSource.operatorCommands.includes(w0ExternalCheckedProbeCommand), true);
  assert.equal(dataSource.operatorCommands.includes(w0ExternalLegacyProbeCommand), false);
  assert.equal(
    dataSource.operatorCommands.indexOf(w0ExternalCurrentnessCommand) <
      dataSource.operatorCommands.indexOf(w0ExternalCheckedProbeCommand),
    true,
    "Data-source owner commands should check W0 currentness before rerunning the dated probe",
  );

  const wave1 = byId.get("wave1_gui_evidence");
  assert.equal(wave1.category, "manual_gui_evidence");
  assert.deepEqual(wave1.commandScope, guiCommandScope);
  assert.equal(
    wave1.operatorCommands.includes(releaseOwnerDowngradeCommand),
    false,
    "Wave 1 GUI primary operator commands should not include release-owner downgrade",
  );
  assert.equal(
    wave1.operatorCommands.includes(opsDecisionSubmissionIntegrityCommand),
    false,
    "Wave 1 GUI primary operator commands should not include release-owner downgrade follow-up checks",
  );
  assert.equal(
    wave1.validateCommands.includes(releaseOwnerDowngradeCommand),
    false,
    "Wave 1 GUI primary validate commands should not include release-owner downgrade",
  );
  assert.equal(
    wave1.downgradeCommand,
    releaseOwnerDowngradeCommand,
    "Wave 1 GUI should keep release-owner downgrade as a separate alternative",
  );
  assert.equal(
    wave1.templateReportPaths.includes(
      "ops/release/w1-core-flow-review-intake-report.json",
    ),
    true,
  );
  assert.equal(
    wave1.evidenceIndexes.some(
      (index) => index.path === "ops/release/w1-core-flow-gui-evidence-index.json",
    ),
    true,
  );

  const platform = byId.get("required_platform_flows");
  assert.equal(platform.category, "platform_live_flow");
  assert.deepEqual(platform.handoffItemIds, [
    "cocos_wdt_rc_flow",
    "poster_save_share",
    "group_code2session_decrypt",
  ]);
  assert.deepEqual(platform.dependsOnRequirementIds, [
    "cloudbase_live_smoke",
    "wave1_gui_evidence",
  ]);
  assert.equal(
    platform.manualSteps.some((step) =>
      step.includes("social.resolveGroupContext"),
    ),
    true,
  );
  assert.equal(
    platform.operatorCommands.some((command) =>
      command.includes("w4-02-platform-evidence-review-intake.mjs"),
    ),
    true,
  );

  const staging = byId.get("staging_load_test");
  assert.equal(staging.category, "staging_live");
  assert.deepEqual(staging.dependsOnRequirementIds, ["cloudbase_live_smoke"]);

  const telemetry = byId.get("telemetry_live");
  assert.equal(telemetry.category, "telemetry_live");
  assert.deepEqual(telemetry.dependsOnRequirementIds, ["cloudbase_live_smoke"]);
  assert.equal(
    telemetry.nextCheckpoint.includes("CloudBase live smoke"),
    true,
  );

  const ops = byId.get("ops_m17_mapping_review");
  assert.equal(ops.category, "ops_gray_readiness");
  assert.equal(ops.blocksFullGrayExpansion, true);
  assert.equal(ops.requiredForProduction, false);
  assert.equal(ops.requiresPrivateInput, true);
  assert.equal(
    ops.privateInputBoundary.requiredSource,
    "private M17 mapping source outside the repository",
  );
  assert.deepEqual(ops.privateInputBoundary.doNotRecord, [
    "phone number",
    "private mapping table",
  ]);
  assert.equal(
    ops.operatorCommands.includes(opsDecisionSubmissionIntegrityCommand),
    true,
    "M17 mapping review should keep OPS decision integrity on its primary path",
  );

  const decision = byId.get("release_decision_guard");
  assert.equal(decision.sequence, queue.actions.length);
  assert.equal(decision.category, "release_gate");
  assert.equal(
    decision.dependsOnRequirementIds.includes("cloudbase_live_smoke"),
    true,
  );
  assert.equal(
    decision.dependsOnRequirementIds.includes("release_artifact_safety_scan"),
    true,
    "release decision action should keep release artifact safety scan as an explicit prerequisite",
  );
  assert.equal(
    decision.dependsOnRequirementIds.includes("blocking_input_request_freshness"),
    true,
    "release decision action should keep blocking input freshness as an explicit prerequisite",
  );
  assert.equal(
    decision.dependsOnRequirementIds.includes("ops_m17_mapping_review"),
    true,
  );
  assert.deepEqual(
    decision.reviewWindowStaleness,
    audit.reviewWindowStaleness,
    "action queue release decision action should keep the elapsed review window visible",
  );
  assert.deepEqual(
    decision.reviewWindowCurrentness,
    expectedReviewWindowCurrentness,
    "action queue release decision action should expose the current 2026-05-23 owner review recommendation",
  );
  assert.deepEqual(
    decision.reviewWindowCurrentness,
    audit.reviewWindowCurrentness,
    "action queue release decision action should preserve structured review window currentness",
  );
  assert.deepEqual(
    decision.releaseSafetyScanGuard,
    audit.requirements.find(
      (requirement) => requirement.id === "release_decision_guard",
    ).releaseSafetyScanGuard,
    "action queue release decision action should keep the safety scan gate visible",
  );
  assert.deepEqual(
    decision.blockingInputRequestFreshnessGuard,
    expectedBlockingInputRequestFreshnessGuard,
    "action queue release decision action should keep the blocking-input freshness gate visible",
  );
  assert.deepEqual(
    decision.ownerCommandIntegrityGuard,
    releaseGuard.ownerCommandIntegrityGuard,
    "action queue release decision action should keep the owner command integrity gate visible",
  );
  assert.deepEqual(
    decision.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "action queue release decision action should keep the release-owner downgrade guard visible",
  );
  assert.equal(
    decision.validateCommands.includes(
      "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    ),
    true,
  );
  assert.equal(
    decision.templateReportPaths.includes(
      "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    ),
    true,
  );
  assert.equal(
    decision.templateOutputPaths.includes(
      "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    ),
    true,
  );
  assert.equal(
    decision.outputRefs.includes(
      "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    ),
    true,
  );
  assert.equal(decision.doNotRecord.includes("private mapping table"), true);
  assert.equal(decision.doNotRecord.includes("phone number"), true);
  assert.equal(
    decision.blockingReasons.includes(
      "release-owner downgrade intake result is missing",
    ),
    true,
  );

  for (const row of crosswalk.rows) {
    const action = byId.get(row.requirementId);
    assert.ok(action, `missing action for ${row.requirementId}`);
    assert.deepEqual(action.validateCommands, row.validateCommands);
    assert.deepEqual(action.templateReportPaths, row.templateReportPaths);
    assert.deepEqual(action.templateSafety, row.templateSafety);
    assert.deepEqual(action.allowedRecordOnly, row.allowedRecordOnly);
    assert.deepEqual(action.doNotRecord, row.doNotRecord);
  }

  for (const action of queue.actions) {
    assert.equal(typeof action.owner, "string");
    assert.equal(action.owner.length > 0, true);
    assert.equal(action.operatorCommands.length > 0, true);
    assert.equal(action.nextCheckpoint.length > 0, true);

    if (action.validateCommands.length > 0) {
      assert.equal(
        action.templateReportPaths.length > 0,
        true,
        `${action.requirementId} validate commands should have templates`,
      );
      assert.equal(
        action.templateSafety.allTemplatesHaveSkeletonValidation,
        true,
        `${action.requirementId} should expose template skeleton validation`,
      );
      assert.equal(
        action.templateSafety.allTemplateSkeletonsBlocked,
        true,
        `${action.requirementId} template skeletons should remain blocked`,
      );
      assert.deepEqual(action.templateSafety.unsafeTemplateReportPaths, []);
    }

    if (action.requiredForProduction) {
      assert.equal(
        action.downgradeCommand.includes(
          "w4-02-release-owner-downgrade-intake.mjs",
        ),
        true,
        `${action.requirementId} production action should expose downgrade command`,
      );
    }
  }

  const serialized = JSON.stringify(queue);
  const credentialAssignmentPattern = new RegExp(
    ["API[_-]?KEY" + "=", "FOOTBALL_DATA_TOKEN" + "=", "TCB_ENV=summer" + "-cup"].join("|"),
    "i",
  );
  const forbiddenCopyPattern = new RegExp(
    ["FI" + "FA", "World " + "Cup", "投" + "注", "下" + "注", "博" + "彩"].join("|"),
  );
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(credentialAssignmentPattern.test(serialized), false);
  assert.equal(forbiddenCopyPattern.test(serialized), false);

  console.log("V1 launch action queue passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
