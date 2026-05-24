import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchOwnerNextActions } from "./v1-launch-owner-next-actions.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const boardPath = path.join(repoRoot, "ops/release/v1-launch-owner-next-actions.json");
const scriptPath = path.join(__dirname, "v1-launch-owner-next-actions.mjs");
const execFileAsync = promisify(execFile);
const releaseOwnerDowngradeCommand =
  "node tools/release/w4-02-release-owner-downgrade-intake.mjs --validate ops/release/w4-02-release-owner-downgrade-intake-report.json --output ops/release/w4-02-release-owner-downgrade-intake-result.json";
const opsDecisionSubmissionIntegrityCommand =
  "node tools/release/v1-launch-ops-decision-submission-integrity.mjs --print";
const w0ExternalCurrentnessCommand =
  "node tools/release/w0-external-readiness-currentness.mjs --print";
const w0ExternalCheckedProbeCommand =
  "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print";
const w0ExternalLegacyProbeCommand =
  "node tools/release/w0-external-readiness-snapshot.mjs --print";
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

function groupByOwner(board) {
  return new Map(board.ownerGroups.map((group) => [group.owner, group]));
}

async function main() {
  const board = await buildV1LaunchOwnerNextActions({ repoRoot });
  const persisted = JSON.parse(await readFile(boardPath, "utf8"));
  const releaseGuard = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/w4-02-release-decision-guard.json"),
      "utf8",
    ),
  );
  const byOwner = groupByOwner(board);

  assert.deepEqual(persisted, board);
  assert.equal(board.version, "v1-launch-owner-next-actions-20260520");
  assert.equal(board.project, "夏日足球杯");
  assert.equal(board.releaseDate, "2026-06-11");
  assert.equal(board.status, "owner_actions_open");
  assert.equal(board.policy.sourceOfTruth, "ops/release/v1-launch-action-queue.json");
  assert.equal(board.policy.redactedOwnerBoardOnly, true);
  assert.equal(board.policy.rawEvidenceCommitted, false);
  assert.equal(board.policy.generatedReportsAreNotEvidence, true);
  assert.equal(board.policy.noCredentialDoesNotMeanNoPrivateInput, true);

  assert.deepEqual(board.summary, {
    ownerCount: 7,
    actionCount: 9,
    readyActionCount: 3,
    privateInputRequiredActionCount: 1,
    readyWithoutPrivateInputActionCount: 2,
    privateInputRequiredActionIds: ["ops_m17_mapping_review"],
    readyWithoutPrivateInputActionIds: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
    ],
    blockedByExternalInputActionCount: 2,
    waitingOnDependencyActionCount: 4,
    productionRequiredOwnerCount: 6,
    fullGrayBlocked: true,
    allOwnerGroupsHaveNextCheckpoint: true,
    allActionsHaveTemplateSafety: true,
    allActionTemplateSkeletonsBlocked: true,
    rawEvidenceWarnings: [],
  });

  assert.deepEqual(
    board.ownerGroups.map((group) => group.owner),
    ["C", "D", "E", "release owner", "观测负责人", "压测负责人", "A"],
  );

  const { stdout: ownerCStdout } = await execFileAsync(
    process.execPath,
    [scriptPath, "--print", "--owner", "C"],
    {
      cwd: repoRoot,
      maxBuffer: 1024 * 1024 * 4,
    },
  );
  const ownerCPrint = JSON.parse(ownerCStdout);
  assert.deepEqual(
    ownerCPrint.ownerGroups.map((group) => group.owner),
    ["C"],
  );
  assert.deepEqual(ownerCPrint.summary, {
    ownerCount: 1,
    actionCount: 1,
    readyActionCount: 0,
    privateInputRequiredActionCount: 0,
    readyWithoutPrivateInputActionCount: 0,
    privateInputRequiredActionIds: [],
    readyWithoutPrivateInputActionIds: [],
    blockedByExternalInputActionCount: 1,
    waitingOnDependencyActionCount: 0,
    productionRequiredOwnerCount: 1,
    fullGrayBlocked: false,
    allOwnerGroupsHaveNextCheckpoint: true,
    allActionsHaveTemplateSafety: true,
    allActionTemplateSkeletonsBlocked: true,
    rawEvidenceWarnings: [],
  });
  assert.deepEqual(ownerCPrint.sourceQueue.openRequirementIds, [
    "cloudbase_live_smoke",
  ]);
  const ownerCSerialized = JSON.stringify(ownerCPrint);
  assert.equal(ownerCSerialized.includes("data_source_live_sample"), false);
  assert.equal(ownerCSerialized.includes("wave1_gui_evidence"), false);

  const cloudbase = byOwner.get("C");
  assert.equal(cloudbase.status, "blocked_external_input");
  assert.deepEqual(cloudbase.blockingExternalInputs, ["TCB_ENV"]);
  assert.deepEqual(cloudbase.readyActionIds, []);
  assert.deepEqual(cloudbase.actionIds, ["cloudbase_live_smoke"]);
  assert.equal(
    cloudbase.nextOperatorCommands.includes(w0ExternalCurrentnessCommand),
    true,
  );
  assert.equal(
    cloudbase.nextOperatorCommands.includes(w0ExternalCheckedProbeCommand),
    true,
  );
  assert.equal(cloudbase.nextOperatorCommands.includes(w0ExternalLegacyProbeCommand), false);
  assert.equal(
    cloudbase.nextOperatorCommands.indexOf(w0ExternalCurrentnessCommand) <
      cloudbase.nextOperatorCommands.indexOf(w0ExternalCheckedProbeCommand),
    true,
    "C owner should check W0 currentness before rerunning the dated owner probe",
  );

  const dataSource = byOwner.get("D");
  assert.equal(dataSource.status, "blocked_external_input");
  assert.deepEqual(dataSource.blockingExternalInputs, [
    "API_FOOTBALL_KEY",
    "FOOTBALL_DATA_TOKEN",
  ]);
  assert.equal(dataSource.nextOperatorCommands.includes(w0ExternalCurrentnessCommand), true);
  assert.equal(dataSource.nextOperatorCommands.includes(w0ExternalCheckedProbeCommand), true);
  assert.equal(dataSource.nextOperatorCommands.includes(w0ExternalLegacyProbeCommand), false);
  assert.equal(
    dataSource.nextOperatorCommands.indexOf(w0ExternalCurrentnessCommand) <
      dataSource.nextOperatorCommands.indexOf(w0ExternalCheckedProbeCommand),
    true,
    "D owner should check W0 currentness before rerunning the dated owner probe",
  );

  const waveGui = byOwner.get("E");
  assert.equal(waveGui.status, "ready_for_owner_review");
  assert.deepEqual(waveGui.readyActionIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.equal(waveGui.requiresPrivateInput, false);
  assert.deepEqual(waveGui.privateInputRequiredActionIds, []);
  assert.deepEqual(waveGui.readyWithoutPrivateInputActionIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.equal(
    waveGui.nextOperatorCommands.includes(releaseOwnerDowngradeCommand),
    false,
    "E owner primary command order should not include release-owner downgrade",
  );
  assert.equal(
    waveGui.nextOperatorCommands.includes(opsDecisionSubmissionIntegrityCommand),
    false,
    "E owner primary command order should not include release-owner downgrade follow-up checks",
  );
  assert.equal(
    waveGui.nextOperatorCommands.filter(
      (command) => command === guiSubmissionIntegrityCommand,
    ).length,
    1,
    "E owner should run GUI submission integrity exactly once",
  );
  assert.equal(
    waveGui.nextOperatorCommands.indexOf(w1CaptureCommand) <
      waveGui.nextOperatorCommands.indexOf(w1IntakeCommand),
    true,
    "E owner should validate W1 only after W1 capture",
  );
  assert.equal(
    waveGui.nextOperatorCommands.indexOf(w1IntakeCommand) <
      waveGui.nextOperatorCommands.indexOf(uxCaptureCommand),
    true,
    "E owner should finish W1 intake before switching to UX capture",
  );
  assert.equal(
    waveGui.nextOperatorCommands.indexOf(uxCaptureCommand) <
      waveGui.nextOperatorCommands.indexOf(uxIntakeCommand),
    true,
    "E owner should validate UX only after UX capture",
  );
  assert.equal(
    waveGui.nextOperatorCommands.indexOf(uxIntakeCommand) <
      waveGui.nextOperatorCommands.indexOf(guiSubmissionIntegrityCommand),
    true,
    "E owner should run GUI submission integrity after both W1 and UX intake validators",
  );
  assert.equal(
    waveGui.validateCommands.includes(releaseOwnerDowngradeCommand),
    false,
    "E owner primary validate commands should not include release-owner downgrade",
  );
  assert.equal(
    waveGui.templateReportPaths.includes(
      "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    ),
    false,
    "E owner primary template report paths should not include release-owner downgrade",
  );
  assert.deepEqual(waveGui.downgradeCommands, [
    releaseOwnerDowngradeCommand,
  ]);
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
    "E owner grouped template safety should list each GUI report template once",
  );

  const releaseOwner = byOwner.get("release owner");
  assert.equal(releaseOwner.status, "waiting_on_dependencies");
  assert.deepEqual(releaseOwner.readyActionIds, []);
  assert.deepEqual(releaseOwner.actionIds, [
    "required_platform_flows",
    "release_decision_guard",
  ]);
  const platformAction = releaseOwner.actions.find(
    (action) => action.requirementId === "required_platform_flows",
  );
  const decisionAction = releaseOwner.actions.find(
    (action) => action.requirementId === "release_decision_guard",
  );
  assert.deepEqual(platformAction.dependsOnRequirementIds, [
    "cloudbase_live_smoke",
    "wave1_gui_evidence",
  ]);
  assert.deepEqual(
    decisionAction.reviewWindowStaleness,
    expectedReviewWindowStaleness,
    "release owner board should expose the elapsed review window on the release decision action",
  );
  assert.deepEqual(
    decisionAction.reviewWindowCurrentness,
    expectedReviewWindowCurrentness,
    "release owner board should expose the current 2026-05-23 owner review recommendation",
  );
  assert.equal(
    decisionAction.dependsOnRequirementIds.includes("release_artifact_safety_scan"),
    true,
    "release owner board should keep release artifact safety scan as a release decision dependency",
  );
  assert.equal(
    decisionAction.dependsOnRequirementIds.includes(
      "blocking_input_request_freshness",
    ),
    true,
    "release owner board should keep blocking input freshness as a release decision dependency",
  );
  assert.deepEqual(
    decisionAction.releaseSafetyScanGuard,
    expectedReleaseSafetyScanGuard,
    "release owner board should expose the release artifact safety scan gate on the release decision action",
  );
  assert.deepEqual(
    decisionAction.blockingInputRequestFreshnessGuard,
    expectedBlockingInputRequestFreshnessGuard,
    "release owner board should expose the blocking-input freshness gate on the release decision action",
  );
  assert.deepEqual(
    decisionAction.ownerCommandIntegrityGuard,
    releaseGuard.ownerCommandIntegrityGuard,
    "release owner board should expose the owner command integrity gate on the release decision action",
  );
  assert.deepEqual(
    decisionAction.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "release owner board should expose the release-owner downgrade guard on the release decision action",
  );
  assert.equal(
    releaseOwner.waitingOnRequirementIds.includes("cloudbase_live_smoke"),
    true,
  );
  assert.equal(
    releaseOwner.waitingOnRequirementIds.includes("wave1_gui_evidence"),
    true,
  );
  assert.equal(
    releaseOwner.validateCommands.includes(
      "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    ),
    true,
  );
  assert.equal(
    releaseOwner.templateReportPaths.includes(
      "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    ),
    true,
  );
  assert.equal(
    releaseOwner.outputRefs.includes(
      "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    ),
    true,
  );
  assert.equal(releaseOwner.doNotRecord.includes("private mapping table"), true);
  assert.equal(releaseOwner.doNotRecord.includes("phone number"), true);
  assert.equal(
    releaseOwner.nextCheckpoint.includes("Close prerequisite actions"),
    true,
  );

  const telemetry = byOwner.get("观测负责人");
  assert.equal(telemetry.status, "waiting_on_dependencies");
  assert.deepEqual(telemetry.readyActionIds, []);
  assert.deepEqual(telemetry.waitingOnRequirementIds, ["cloudbase_live_smoke"]);
  assert.equal(
    telemetry.nextCheckpoint.includes("cloudbase_live_smoke"),
    true,
  );

  const load = byOwner.get("压测负责人");
  assert.equal(load.status, "waiting_on_dependencies");
  assert.deepEqual(load.waitingOnRequirementIds, ["cloudbase_live_smoke"]);

  const ops = byOwner.get("A");
  assert.equal(ops.status, "ready_for_owner_review");
  assert.equal(ops.blocksFullGrayExpansion, true);
  assert.equal(ops.requiredForProduction, false);
  assert.equal(ops.requiresPrivateInput, true);
  assert.deepEqual(ops.privateInputRequiredActionIds, ["ops_m17_mapping_review"]);
  assert.deepEqual(ops.readyWithoutPrivateInputActionIds, []);
  assert.equal(
    ops.privateInputBoundary.requiredSource,
    "private M17 mapping source outside the repository",
  );
  assert.deepEqual(ops.privateInputBoundary.doNotRecord, [
    "phone number",
    "private mapping table",
  ]);
  assert.equal(ops.actions[0].requiresPrivateInput, true);
  assert.equal(
    ops.nextOperatorCommands.includes(opsDecisionSubmissionIntegrityCommand),
    true,
    "A owner M17 mapping path should keep OPS decision integrity",
  );
  assert.equal(
    ops.actions[0].privateInputBoundary.requiredSource,
    "private M17 mapping source outside the repository",
  );

  for (const group of board.ownerGroups) {
    assert.equal(group.actions.length, group.actionIds.length);
    assert.equal(group.nextCheckpoint.length > 0, true);
    assert.equal(group.templateReportPaths.length > 0, true);
    assert.equal(group.templateSafety.allTemplatesHaveSkeletonValidation, true);
    assert.equal(group.templateSafety.allTemplateSkeletonsBlocked, true);
    assert.deepEqual(group.templateSafety.unsafeTemplateReportPaths, []);
    assert.equal(group.allowedRecordOnly.length > 0, true);
    assert.equal(group.doNotRecord.length > 0, true);
    for (const action of group.actions) {
      assert.equal(action.templateSafety.allTemplatesHaveSkeletonValidation, true);
      assert.equal(action.templateSafety.allTemplateSkeletonsBlocked, true);
      assert.deepEqual(action.templateSafety.unsafeTemplateReportPaths, []);
    }
  }

  const serialized = JSON.stringify(board);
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

  console.log("V1 launch owner next actions passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
