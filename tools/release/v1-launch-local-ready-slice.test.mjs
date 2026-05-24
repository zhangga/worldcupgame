import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchLocalReadySlice } from "./v1-launch-local-ready-slice.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const slicePath = path.join(repoRoot, "ops/release/v1-launch-local-ready-slice.json");
const scriptPath = path.join(__dirname, "v1-launch-local-ready-slice.mjs");
const execFileAsync = promisify(execFile);
const releaseOwnerDowngradeCommand =
  "node tools/release/w4-02-release-owner-downgrade-intake.mjs --validate ops/release/w4-02-release-owner-downgrade-intake-report.json --output ops/release/w4-02-release-owner-downgrade-intake-result.json";
const opsDecisionSubmissionIntegrityCommand =
  "node tools/release/v1-launch-ops-decision-submission-integrity.mjs --print";
const guiSubmissionIntegrityCommand =
  "node tools/release/v1-launch-gui-submission-integrity.mjs --print";
const w1CaptureCommand =
  "manual: capture Cocos Preview and WDT 720x1280 Wave 1 core-flow evidence ids";
const w1IntakeCommand =
  "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json";
const uxCaptureCommand =
  "manual: capture Player Home game-feel Cocos Preview and WDT 720x1280 evidence ids";
const uxIntakeCommand =
  "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json";
const guiCommandScope = {
  type: "coordinated_owner_group",
  owner: "E",
  scopeId: "e_owner_gui_evidence",
  requirementIds: ["wave1_gui_evidence", "ux_game_feel_review"],
  reason:
    "Wave 1 GUI and UX game-feel share the E owner capture/intake chain; GUI submission integrity must see both report/result pairs.",
};
const expectedReviewWindowStaleness = {
  sourcePath: "ops/release/w4-02-review-snapshot.json",
  checkedAt: "2026-05-20T21:00:00+08:00",
  nextReviewAt: "2026-05-20T18:00:00+08:00",
  status: "elapsed_no_go_review_window",
  nextReviewElapsed: true,
  recommendedNextReviewAt: "2026-05-21T18:00:00+08:00",
  action: "schedule_next_owner_review_slot",
  keepsNoGo: true,
};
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

function groupByOwner(slice) {
  return new Map(slice.readyOwners.map((group) => [group.owner, group]));
}

async function main() {
  const slice = await buildV1LaunchLocalReadySlice({ repoRoot });
  const persisted = JSON.parse(await readFile(slicePath, "utf8"));
  const releaseGuard = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/w4-02-release-decision-guard.json"),
      "utf8",
    ),
  );
  const byOwner = groupByOwner(slice);

  assert.deepEqual(persisted, slice);
  assert.equal(slice.version, "v1-launch-local-ready-slice-20260520");
  assert.equal(slice.project, "夏日足球杯");
  assert.equal(slice.releaseDate, "2026-06-11");
  assert.equal(slice.generatedAt, "2026-05-20T04:00:00.000+08:00");
  assert.equal(slice.status, "local_ready_actions_open");
  assert.equal(slice.policy.sourceOfTruth, "ops/release/v1-launch-owner-next-actions.json");
  assert.equal(slice.policy.redactedOwnerSliceOnly, true);
  assert.equal(slice.policy.rawEvidenceCommitted, false);
  assert.equal(slice.policy.generatedReportsAreNotEvidence, true);
  assert.equal(slice.policy.doesNotCloseRequirements, true);
  assert.equal(slice.policy.noCredentialDoesNotMeanNoPrivateInput, true);
  assert.deepEqual(slice.generatedFrom, [
    "ops/release/v1-launch-owner-next-actions.json",
    "ops/release/v1-launch-completion-audit.json",
  ]);

  assert.deepEqual(slice.summary, {
    readyOwnerCount: 2,
    readyActionCount: 3,
    productionRequiredReadyActionCount: 2,
    fullGrayReadyActionCount: 1,
    blockedByExternalInputActionCount: 2,
    waitingOnDependencyActionCount: 4,
    noCredentialRequiredActionIds: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
      "ops_m17_mapping_review",
    ],
    privateInputRequiredActionIds: ["ops_m17_mapping_review"],
    readyWithoutPrivateInputActionIds: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
    ],
    allReadyActionsHaveTemplateSafety: true,
    allReadyActionTemplateSkeletonsBlocked: true,
    stillNoGo: true,
    rawEvidenceWarnings: [],
  });

  assert.deepEqual(
    slice.readyOwners.map((group) => group.owner),
    ["E", "A"],
  );

  assert.deepEqual(slice.executionPlan.summary, {
    ownerCount: 2,
    actionCount: 3,
    readyWithoutPrivateInputActionIds: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
    ],
    privateInputRequiredActionIds: ["ops_m17_mapping_review"],
    stillNoGo: true,
    doesNotCloseRequirements: true,
    noCredentialDoesNotMeanNoPrivateInput: true,
    allExecutionStepsHaveValidateCommands: true,
    allExecutionStepsHaveTemplateSafety: true,
    allExecutionStepsBlockTemplateSkeletons: true,
    rawEvidenceWarnings: [],
  });
  assert.deepEqual(slice.executionPlan.ownerOrder, ["E", "A"]);

  const waveGuiExecution = slice.executionPlan.owners.find(
    (group) => group.owner === "E",
  );
  assert.deepEqual(waveGuiExecution.actionIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.deepEqual(waveGuiExecution.readyWithoutPrivateInputActionIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.deepEqual(waveGuiExecution.privateInputRequiredActionIds, []);
  assert.equal(waveGuiExecution.requiresPrivateInput, false);
  assert.equal(waveGuiExecution.stillNoGo, true);
  assert.equal(waveGuiExecution.doesNotCloseRequirements, true);
  assert.equal(
    waveGuiExecution.commandOrder[0],
    "node tools/release/v1-launch-gui-evidence-preflight.mjs --print",
  );
  assert.equal(
    waveGuiExecution.commandOrder.includes(releaseOwnerDowngradeCommand),
    false,
    "E owner primary execution command order should not include release-owner downgrade",
  );
  assert.equal(
    waveGuiExecution.commandOrder.includes(opsDecisionSubmissionIntegrityCommand),
    false,
    "E owner primary execution command order should not include release-owner downgrade follow-up checks",
  );
  assert.equal(
    waveGuiExecution.commandOrder.filter(
      (command) => command === guiSubmissionIntegrityCommand,
    ).length,
    1,
    "E owner execution should run GUI submission integrity exactly once",
  );
  assert.equal(
    waveGuiExecution.commandOrder.indexOf(w1CaptureCommand) <
      waveGuiExecution.commandOrder.indexOf(w1IntakeCommand),
    true,
    "E owner execution should validate W1 only after W1 capture",
  );
  assert.equal(
    waveGuiExecution.commandOrder.indexOf(w1IntakeCommand) <
      waveGuiExecution.commandOrder.indexOf(uxCaptureCommand),
    true,
    "E owner execution should finish W1 intake before UX capture",
  );
  assert.equal(
    waveGuiExecution.commandOrder.indexOf(uxCaptureCommand) <
      waveGuiExecution.commandOrder.indexOf(uxIntakeCommand),
    true,
    "E owner execution should validate UX only after UX capture",
  );
  assert.equal(
    waveGuiExecution.commandOrder.indexOf(uxIntakeCommand) <
      waveGuiExecution.commandOrder.indexOf(guiSubmissionIntegrityCommand),
    true,
    "E owner execution should run GUI submission integrity after both W1 and UX intake validators",
  );
  assert.equal(
    waveGuiExecution.validateCommands.includes(releaseOwnerDowngradeCommand),
    false,
    "E owner primary execution validate commands should not include release-owner downgrade",
  );
  assert.deepEqual(waveGuiExecution.downgradeCommands, [
    releaseOwnerDowngradeCommand,
  ]);
  assert.deepEqual(waveGuiExecution.minimumEvidenceOutputs, [
    "ops/release/w1-core-flow-review-intake-result.json",
    "ops/release/ux-game-feel-review-intake-result.json",
  ]);
  assert.equal(
    waveGuiExecution.recordBoundary.doNotRecord.includes(
      "raw screenshot or recording",
    ),
    true,
  );
  assert.equal(
    waveGuiExecution.executionSteps.every(
      (step) => step.validateCommands.length > 0,
    ),
    true,
  );
  assert.equal(
    waveGuiExecution.executionSteps.every(
      (step) =>
        step.operatorCommands[0] ===
        "node tools/release/v1-launch-gui-evidence-preflight.mjs --print",
    ),
    true,
  );
  assert.equal(
    waveGuiExecution.executionSteps.every(
      (step) => !step.validateCommands.includes(releaseOwnerDowngradeCommand),
    ),
    true,
  );
  assert.equal(
    waveGuiExecution.executionSteps.every(
      (step) => !step.operatorCommands.includes(releaseOwnerDowngradeCommand),
    ),
    true,
  );
  assert.equal(
    waveGuiExecution.executionSteps.every(
      (step) => !step.operatorCommands.includes(opsDecisionSubmissionIntegrityCommand),
    ),
    true,
  );
  assert.equal(
    waveGuiExecution.executionSteps.every(
      (step) => step.templateSafety.allTemplateSkeletonsBlocked === true,
    ),
    true,
  );
  assert.equal(waveGuiExecution.templateSafety.templateCount, 2);
  assert.deepEqual(
    waveGuiExecution.executionSteps.map((step) => step.commandScope),
    [guiCommandScope, guiCommandScope],
  );
  const waveGuiExecutionTemplateReportPaths =
    waveGuiExecution.templateSafety.templates.map((template) => template.reportPath);
  assert.deepEqual(waveGuiExecutionTemplateReportPaths, [
    "ops/release/w1-core-flow-review-intake-report.json",
    "ops/release/ux-game-feel-review-intake-report.json",
  ]);
  assert.equal(
    new Set(waveGuiExecutionTemplateReportPaths).size,
    waveGuiExecutionTemplateReportPaths.length,
    "E owner execution template safety should list each GUI report template once",
  );

  const opsExecution = slice.executionPlan.owners.find(
    (group) => group.owner === "A",
  );
  assert.deepEqual(opsExecution.actionIds, ["ops_m17_mapping_review"]);
  assert.deepEqual(opsExecution.readyWithoutPrivateInputActionIds, []);
  assert.deepEqual(opsExecution.privateInputRequiredActionIds, [
    "ops_m17_mapping_review",
  ]);
  assert.equal(opsExecution.requiresPrivateInput, true);
  assert.equal(opsExecution.stillNoGo, true);
  assert.equal(opsExecution.doesNotCloseRequirements, true);
  assert.equal(
    opsExecution.commandOrder.includes(opsDecisionSubmissionIntegrityCommand),
    true,
  );
  assert.equal(
    opsExecution.privateInputBoundary.requiredSource,
    "private M17 mapping source outside the repository",
  );
  assert.deepEqual(opsExecution.minimumEvidenceOutputs, [
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
  ]);
  assert.equal(opsExecution.recordBoundary.doNotRecord.includes("phone number"), true);

  const { stdout: ownerAStdout } = await execFileAsync(
    process.execPath,
    [scriptPath, "--print", "--owner", "A"],
    {
      cwd: repoRoot,
      maxBuffer: 1024 * 1024 * 4,
    },
  );
  const ownerAPrint = JSON.parse(ownerAStdout);
  assert.deepEqual(
    ownerAPrint.readyOwners.map((group) => group.owner),
    ["A"],
  );
  assert.deepEqual(ownerAPrint.summary, {
    readyOwnerCount: 1,
    readyActionCount: 1,
    productionRequiredReadyActionCount: 0,
    fullGrayReadyActionCount: 1,
    blockedByExternalInputActionCount: 0,
    waitingOnDependencyActionCount: 0,
    noCredentialRequiredActionIds: ["ops_m17_mapping_review"],
    privateInputRequiredActionIds: ["ops_m17_mapping_review"],
    readyWithoutPrivateInputActionIds: [],
    allReadyActionsHaveTemplateSafety: true,
    allReadyActionTemplateSkeletonsBlocked: true,
    stillNoGo: true,
    rawEvidenceWarnings: [],
  });
  assert.deepEqual(ownerAPrint.executionPlan.ownerOrder, ["A"]);
  assert.deepEqual(
    ownerAPrint.executionPlan.owners.map((group) => group.owner),
    ["A"],
  );
  assert.deepEqual(ownerAPrint.executionPlan.summary, {
    ownerCount: 1,
    actionCount: 1,
    readyWithoutPrivateInputActionIds: [],
    privateInputRequiredActionIds: ["ops_m17_mapping_review"],
    stillNoGo: true,
    doesNotCloseRequirements: true,
    noCredentialDoesNotMeanNoPrivateInput: true,
    allExecutionStepsHaveValidateCommands: true,
    allExecutionStepsHaveTemplateSafety: true,
    allExecutionStepsBlockTemplateSkeletons: true,
    rawEvidenceWarnings: [],
  });
  assert.deepEqual(ownerAPrint.stillBlockedActions, {
    externalInput: [],
    dependencyWaiting: [],
  });
  assert.equal(
    JSON.stringify(ownerAPrint).includes("wave1_gui_evidence"),
    false,
  );

  for (const ownerPlan of slice.executionPlan.owners) {
    assert.equal(ownerPlan.executionSteps.length, ownerPlan.actionIds.length);
    assert.equal(ownerPlan.recordBoundary.allowedRecordOnly.length > 0, true);
    assert.equal(ownerPlan.recordBoundary.doNotRecord.length > 0, true);

    for (const step of ownerPlan.executionSteps) {
      assert.equal(step.owner, ownerPlan.owner);
      assert.equal(step.requirementId.length > 0, true);
      assert.equal(step.nextCheckpoint.length > 0, true);
      assert.equal(step.validateCommands.length > 0, true);
      assert.equal(step.templateReportPaths.length > 0, true);
      assert.equal(step.templateOutputPaths.length > 0, true);
      assert.equal(step.minimumEvidenceOutputs.length > 0, true);
      assert.equal(step.recordOnly.length > 0, true);
      assert.equal(step.doNotRecord.length > 0, true);
      assert.equal(step.templateSafety.allTemplatesHaveSkeletonValidation, true);
      assert.equal(step.templateSafety.allTemplateSkeletonsBlocked, true);
      assert.deepEqual(step.templateSafety.unsafeTemplateReportPaths, []);
      assert.equal(step.stillNoGo, true);
      assert.equal(step.doesNotCloseRequirements, true);
    }
  }

  const waveGui = byOwner.get("E");
  assert.equal(waveGui.status, "ready_for_owner_review");
  assert.equal(waveGui.requiresPrivateInput, false);
  assert.deepEqual(waveGui.privateInputRequiredActionIds, []);
  assert.deepEqual(waveGui.readyWithoutPrivateInputActionIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.equal(waveGui.nextCheckpoint.includes("720x1280"), true);
  assert.equal(
    waveGui.nextOperatorCommands[0],
    "node tools/release/v1-launch-gui-evidence-preflight.mjs --print",
  );
  assert.deepEqual(waveGui.readyActionIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.equal(waveGui.requiredForProduction, true);
  assert.equal(
    waveGui.validateCommands.includes(
      "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json",
    ),
    true,
  );
  assert.equal(
    waveGui.validateCommands.includes(
      "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
    ),
    true,
  );
  assert.equal(
    waveGui.templateReportPaths.includes(
      "ops/release/w1-core-flow-review-intake-report.json",
    ),
    true,
  );
  assert.equal(
    waveGui.templateReportPaths.includes(
      "ops/release/ux-game-feel-review-intake-report.json",
    ),
    true,
  );
  assert.equal(waveGui.templateSafety.templateCount, 2);
  assert.deepEqual(
    waveGui.actions.map((action) => action.commandScope),
    [guiCommandScope, guiCommandScope],
  );
  const waveGuiTemplateReportPaths = waveGui.templateSafety.templates.map(
    (template) => template.reportPath,
  );
  assert.deepEqual(waveGuiTemplateReportPaths, [
    "ops/release/w1-core-flow-review-intake-report.json",
    "ops/release/ux-game-feel-review-intake-report.json",
  ]);
  assert.equal(
    new Set(waveGuiTemplateReportPaths).size,
    waveGuiTemplateReportPaths.length,
    "E owner ready slice template safety should list each GUI report template once",
  );

  assert.equal(byOwner.has("观测负责人"), false);

  const ops = byOwner.get("A");
  assert.equal(ops.status, "ready_for_owner_review");
  assert.deepEqual(ops.readyActionIds, ["ops_m17_mapping_review"]);
  assert.equal(ops.requiresPrivateInput, true);
  assert.deepEqual(ops.privateInputRequiredActionIds, ["ops_m17_mapping_review"]);
  assert.deepEqual(ops.readyWithoutPrivateInputActionIds, []);
  assert.equal(ops.requiredForProduction, false);
  assert.equal(ops.blocksFullGrayExpansion, true);
  assert.equal(
    ops.privateInputBoundary.requiredSource,
    "private M17 mapping source outside the repository",
  );
  assert.deepEqual(ops.privateInputBoundary.doNotRecord, [
    "phone number",
    "private mapping table",
  ]);
  assert.equal(
    ops.validateCommands.includes(
      "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    ),
    true,
  );

  assert.deepEqual(slice.stillBlockedActions.externalInput.map((action) => action.requirementId), [
    "cloudbase_live_smoke",
    "data_source_live_sample",
  ]);
  assert.deepEqual(slice.stillBlockedActions.dependencyWaiting.map((action) => action.requirementId), [
    "required_platform_flows",
    "telemetry_live",
    "staging_load_test",
    "release_decision_guard",
  ]);
  const platformBlockedAction = slice.stillBlockedActions.dependencyWaiting.find(
    (action) => action.requirementId === "required_platform_flows",
  );
  const releaseDecisionBlockedAction = slice.stillBlockedActions.dependencyWaiting.find(
    (action) => action.requirementId === "release_decision_guard",
  );
  assert.deepEqual(platformBlockedAction.dependsOnRequirementIds, [
    "cloudbase_live_smoke",
    "wave1_gui_evidence",
  ]);
  assert.deepEqual(
    releaseDecisionBlockedAction.reviewWindowStaleness,
    expectedReviewWindowStaleness,
    "local-ready blocked release decision action should preserve review window staleness",
  );
  assert.deepEqual(
    releaseDecisionBlockedAction.reviewWindowCurrentness,
    expectedReviewWindowCurrentness,
    "local-ready blocked release decision action should expose the current 2026-05-23 owner review recommendation",
  );
  assert.equal(
    releaseDecisionBlockedAction.dependsOnRequirementIds.includes(
      "release_artifact_safety_scan",
    ),
    true,
    "local-ready blocked release decision action should keep release artifact safety scan as a dependency",
  );
  assert.equal(
    releaseDecisionBlockedAction.dependsOnRequirementIds.includes(
      "blocking_input_request_freshness",
    ),
    true,
    "local-ready blocked release decision action should keep blocking input freshness as a dependency",
  );
  assert.deepEqual(
    releaseDecisionBlockedAction.releaseSafetyScanGuard,
    expectedReleaseSafetyScanGuard,
    "local-ready blocked release decision action should expose the safety scan gate",
  );
  assert.deepEqual(
    releaseDecisionBlockedAction.blockingInputRequestFreshnessGuard,
    expectedBlockingInputRequestFreshnessGuard,
    "local-ready blocked release decision action should expose the blocking-input freshness gate",
  );
  assert.deepEqual(
    releaseDecisionBlockedAction.ownerCommandIntegrityGuard,
    releaseGuard.ownerCommandIntegrityGuard,
    "local-ready blocked release decision action should expose the owner command integrity gate",
  );
  assert.deepEqual(
    releaseDecisionBlockedAction.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "local-ready blocked release decision action should expose the release-owner downgrade guard",
  );

  for (const group of slice.readyOwners) {
    assert.equal(group.nextCheckpoint.length > 0, true);
    assert.equal(group.validateCommands.length > 0, true);
    assert.equal(group.templateReportPaths.length > 0, true);
    assert.equal(group.templateOutputPaths.length > 0, true);
    assert.equal(group.templateSafety.allTemplatesHaveSkeletonValidation, true);
    assert.equal(group.templateSafety.allTemplateSkeletonsBlocked, true);
    assert.deepEqual(group.templateSafety.unsafeTemplateReportPaths, []);
    assert.equal(group.allowedRecordOnly.length > 0, true);
    assert.equal(group.doNotRecord.length > 0, true);
    assert.equal(group.rawEvidenceWarnings.length, 0);
    for (const action of group.actions) {
      if (action.requirementId === "ops_m17_mapping_review") {
        assert.equal(action.requiresPrivateInput, true);
        assert.equal(
          action.privateInputBoundary.requiredSource,
          "private M17 mapping source outside the repository",
        );
      } else {
        assert.equal(action.requiresPrivateInput, false);
      }
      assert.equal(action.templateSafety.allTemplatesHaveSkeletonValidation, true);
      assert.equal(action.templateSafety.allTemplateSkeletonsBlocked, true);
      assert.deepEqual(action.templateSafety.unsafeTemplateReportPaths, []);
    }
  }

  const serialized = JSON.stringify(slice);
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

  console.log("V1 launch local ready slice passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
