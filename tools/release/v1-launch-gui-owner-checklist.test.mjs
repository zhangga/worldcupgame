import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchGuiOwnerChecklist } from "./v1-launch-gui-owner-checklist.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const checklistPath = path.join(
  repoRoot,
  "ops/release/v1-launch-gui-owner-checklist.json",
);
const scriptPath = path.join(__dirname, "v1-launch-gui-owner-checklist.mjs");
const execFileAsync = promisify(execFile);

async function main() {
  const checklist = await buildV1LaunchGuiOwnerChecklist({ repoRoot });
  const persisted = JSON.parse(await readFile(checklistPath, "utf8"));

  assert.deepEqual(persisted, checklist);
  assert.equal(checklist.version, "v1-launch-gui-owner-checklist-20260520");
  assert.equal(checklist.project, "夏日足球杯");
  assert.equal(checklist.releaseDate, "2026-06-11");
  assert.equal(checklist.generatedAt, "2026-05-20T07:00:00.000+08:00");
  assert.equal(checklist.status, "manual_gui_owner_capture_needed");
  assert.equal(checklist.owner, "E");
  assert.equal(checklist.policy.redactedChecklistOnly, true);
  assert.equal(checklist.policy.generatedReportsAreNotEvidence, true);
  assert.equal(checklist.policy.rawEvidenceCommitted, false);
  assert.equal(checklist.policy.doesNotCloseRequirements, true);

  assert.deepEqual(checklist.generatedFrom, [
    "ops/release/v1-launch-gui-evidence-preflight.json",
  ]);
  assert.equal(checklist.sourcePreflight.status, "manual_gui_evidence_needed");
  assert.equal(checklist.sourcePreflight.reportAssemblyPlanStillNoGo, true);
  assert.deepEqual(checklist.readyRequirementIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);

  assert.equal(checklist.summary.captureGroupCount, 2);
  assert.equal(checklist.summary.captureTaskCount, 8);
  assert.equal(checklist.summary.requiredEvidenceKeyCount, 22);
  assert.equal(checklist.summary.allGroupsHaveValidateCommands, true);
  assert.equal(checklist.summary.allTasksHaveFallbackDecisions, true);
  assert.equal(checklist.summary.allTasksBlockRawEvidence, true);
  assert.equal(checklist.summary.allGroupsDeclareFreshReviewCutoff, true);
  assert.equal(checklist.summary.allGroupsRequireReviewedAt, true);
  assert.equal(checklist.summary.stillNoGo, true);

  const w1Group = checklist.captureGroups.find(
    (group) => group.requirementId === "wave1_gui_evidence",
  );
  assert.equal(w1Group.reportPath, "ops/release/w1-core-flow-review-intake-report.json");
  assert.equal(w1Group.resultPath, "ops/release/w1-core-flow-review-intake-result.json");
  assert.equal(w1Group.requiredViewport, "720x1280");
  assert.equal(w1Group.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");
  assert.deepEqual(w1Group.requiredReviewFields, [
    "version",
    "reviewedAt",
    "status",
    "orientation",
    "viewport",
  ]);
  assert.deepEqual(w1Group.reviewFreshness, {
    reviewedAtField: "reviewedAt",
    notBefore: "2026-05-22T00:00:00+08:00",
    enforcedByValidateCommand: true,
    staleResultStatus: "blocked_unsafe_review_record",
  });
  assert.equal(w1Group.captureTaskCount, 6);
  assert.equal(w1Group.requiredEvidenceKeyCount, 18);
  assert.deepEqual(w1Group.reportRequiredChecks, [
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
  ]);
  assert.equal(w1Group.validateCommand.includes("w1-core-flow-review-intake.mjs"), true);

  const onboarding = w1Group.captureTasks.find(
    (task) => task.id === "onboarding_first_session",
  );
  assert.deepEqual(onboarding.evidenceKeysToCollect, [
    "fresh_cocos_720x1280_onboarding_first_session",
    "fresh_wdt_720x1280_onboarding_first_session",
    "owner_conclusion_onboarding_first_session",
  ]);
  assert.equal(onboarding.platforms.includes("Cocos Preview"), true);
  assert.equal(onboarding.platforms.includes("WDT"), true);
  assert.equal(onboarding.ownerConclusionKey, "owner_conclusion_onboarding_first_session");
  assert.equal(onboarding.itemAcceptanceChecks.length, 3);
  assert.equal(onboarding.recordOnly.includes("evidence id"), true);
  assert.equal(onboarding.doNotRecord.includes("raw screenshot or recording"), true);
  assert.equal(onboarding.fallbackDecision.includes("keep Wave 1 GUI evidence in needs_review"), true);

  const uxGroup = checklist.captureGroups.find(
    (group) => group.requirementId === "ux_game_feel_review",
  );
  assert.equal(uxGroup.reportPath, "ops/release/ux-game-feel-review-intake-report.json");
  assert.equal(uxGroup.resultPath, "ops/release/ux-game-feel-review-intake-result.json");
  assert.equal(uxGroup.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");
  assert.deepEqual(uxGroup.requiredReviewFields, [
    "version",
    "reviewedAt",
    "status",
    "orientation",
    "viewport",
  ]);
  assert.deepEqual(uxGroup.reviewFreshness, {
    reviewedAtField: "reviewedAt",
    notBefore: "2026-05-22T00:00:00+08:00",
    enforcedByValidateCommand: true,
    staleResultStatus: "blocked_unsafe_review_record",
  });
  assert.equal(uxGroup.captureTaskCount, 2);
  assert.equal(uxGroup.requiredEvidenceKeyCount, 4);
  assert.deepEqual(uxGroup.reportRequiredChecks, [
    "playerHomeVisible",
    "promotionMomentVisible",
    "attributeUpgradeFeedbackVisible",
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
  ]);

  const playerHome = uxGroup.captureTasks.find(
    (task) => task.id === "player_home_game_feel",
  );
  assert.deepEqual(playerHome.itemAcceptanceChecks, [
    "playerHomeVisible",
    "promotionMomentVisible",
    "attributeUpgradeFeedbackVisible",
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
  ]);

  const settings = uxGroup.captureTasks.find(
    (task) => task.id === "client/settings/v2/packages/information.json",
  );
  assert.deepEqual(settings.evidenceKeysToCollect, [
    "cocos_information_json_release_owner_confirmation",
  ]);
  assert.equal(settings.type, "client_settings_confirmation");
  assert.equal(settings.cocosInformation.releaseRisk, "needs_release_owner_confirmation");
  assert.equal(settings.doNotRecord.includes("raw SID URL"), true);

  assert.deepEqual(checklist.validationCommands, [
    "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json",
    "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
  ]);
  assert.deepEqual(checklist.minimumEvidenceOutputs, [
    "ops/release/w1-core-flow-review-intake-result.json",
    "ops/release/ux-game-feel-review-intake-result.json",
  ]);

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  const printed = JSON.parse(stdout);
  assert.deepEqual(printed, checklist);

  const serialized = JSON.stringify(checklist);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/sid=/.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch GUI owner checklist passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
