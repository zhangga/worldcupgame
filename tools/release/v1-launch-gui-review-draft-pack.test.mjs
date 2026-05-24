import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { validateUxGameFeelReview } from "./ux-game-feel-review-intake.mjs";
import { buildV1LaunchGuiReviewDraftPack } from "./v1-launch-gui-review-draft-pack.mjs";
import { validateW1CoreFlowReview } from "./w1-core-flow-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const draftPackPath = path.join(
  repoRoot,
  "ops/release/v1-launch-gui-review-draft-pack.json",
);
const scriptPath = path.join(__dirname, "v1-launch-gui-review-draft-pack.mjs");
const execFileAsync = promisify(execFile);

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

async function main() {
  const draftPack = await buildV1LaunchGuiReviewDraftPack({ repoRoot });
  const persisted = JSON.parse(await readFile(draftPackPath, "utf8"));

  assert.deepEqual(persisted, draftPack);
  assert.equal(draftPack.version, "v1-launch-gui-review-draft-pack-20260520");
  assert.equal(draftPack.project, "夏日足球杯");
  assert.equal(draftPack.generatedAt, "2026-05-20T10:00:00.000+08:00");
  assert.equal(draftPack.status, "drafts_need_real_owner_evidence");
  assert.equal(draftPack.owner, "E");
  assert.equal(draftPack.policy.redactedDraftsOnly, true);
  assert.equal(draftPack.policy.generatedReportsAreNotEvidence, true);
  assert.equal(draftPack.policy.doesNotCloseRequirements, true);
  assert.equal(draftPack.policy.rawEvidenceCommitted, false);
  assert.equal(draftPack.policy.materializedReportFiles, false);
  assert.deepEqual(draftPack.generatedFrom, [
    "ops/release/v1-launch-gui-owner-checklist.json",
    "ops/release/w4-02-owner-review-template-pack.json",
  ]);
  assert.deepEqual(draftPack.summary, {
    draftCount: 2,
    captureGroupCount: 2,
    captureTaskCount: 8,
    requiredEvidenceKeyCount: 22,
    allDraftsHaveValidateCommands: true,
    allDraftSkeletonsBlocked: true,
    allDraftsHaveRequiredEvidenceKeys: true,
    allDraftsPreserveRecordBoundaries: true,
    allDraftsDeclareFreshReviewCutoff: true,
    allDraftsRequireReviewedAt: true,
    canUpdateEvidenceIndexes: false,
    stillNoGo: true,
  });
  assert.deepEqual(
    draftPack.readyRequirementIds,
    ["wave1_gui_evidence", "ux_game_feel_review"],
  );

  const w1Draft = draftPack.drafts.find(
    (draft) => draft.requirementId === "wave1_gui_evidence",
  );
  const uxDraft = draftPack.drafts.find(
    (draft) => draft.requirementId === "ux_game_feel_review",
  );
  assert.ok(w1Draft);
  assert.ok(uxDraft);

  assert.equal(w1Draft.reportPath, "ops/release/w1-core-flow-review-intake-report.json");
  assert.equal(w1Draft.resultPath, "ops/release/w1-core-flow-review-intake-result.json");
  assert.equal(w1Draft.contractPath, "ops/release/w1-core-flow-review-intake-contract.json");
  assert.equal(w1Draft.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");
  assert.deepEqual(w1Draft.requiredReviewFields, [
    "version",
    "reviewedAt",
    "status",
    "orientation",
    "viewport",
  ]);
  assert.deepEqual(w1Draft.reviewFreshness, {
    reviewedAtField: "reviewedAt",
    notBefore: "2026-05-22T00:00:00+08:00",
    enforcedByValidateCommand: true,
    staleResultStatus: "blocked_unsafe_review_record",
  });
  assert.equal(w1Draft.captureTaskCount, 6);
  assert.equal(w1Draft.requiredEvidenceKeys.length, 18);
  assert.equal(w1Draft.requiredTargetIds.length, 6);
  assert.equal(w1Draft.skeleton.orientation, "portrait");
  assert.equal(w1Draft.skeleton.viewport, "720x1280");
  assert.equal(w1Draft.skeleton.requiredOrientation, undefined);
  assert.equal(w1Draft.skeleton.requiredViewport, undefined);
  assert.equal(w1Draft.skeleton.rawMediaCommitted, false);
  assert.equal(Array.isArray(w1Draft.skeleton.surfaces), true);
  assert.equal(w1Draft.skeleton.surfaces.length, 6);
  assert.deepEqual(
    w1Draft.skeleton.surfaces.map((surface) => surface.surfaceId),
    w1Draft.requiredTargetIds,
  );
  assert.equal(
    w1Draft.skeleton.surfaces.every(
      (surface) =>
        surface.acceptanceChecks.noOverlap === "<true|false>" &&
        surface.acceptanceChecks.tapTargetsUsable === "<true|false>" &&
        surface.acceptanceChecks.productionCopyOnly === "<true|false>" &&
        surface.rawMediaCommitted === false &&
        Array.isArray(surface.acceptanceChecks) === false,
    ),
    true,
  );
  assert.equal(
    w1Draft.skeleton.surfaces.every((surface) => surface.visualChecks === undefined),
    true,
  );

  assert.equal(uxDraft.reportPath, "ops/release/ux-game-feel-review-intake-report.json");
  assert.equal(uxDraft.resultPath, "ops/release/ux-game-feel-review-intake-result.json");
  assert.equal(uxDraft.contractPath, "ops/release/ux-game-feel-review-intake-contract.json");
  assert.equal(uxDraft.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");
  assert.deepEqual(uxDraft.requiredReviewFields, [
    "version",
    "reviewedAt",
    "status",
    "orientation",
    "viewport",
  ]);
  assert.deepEqual(uxDraft.reviewFreshness, {
    reviewedAtField: "reviewedAt",
    notBefore: "2026-05-22T00:00:00+08:00",
    enforcedByValidateCommand: true,
    staleResultStatus: "blocked_unsafe_review_record",
  });
  assert.equal(uxDraft.captureTaskCount, 2);
  assert.equal(uxDraft.requiredEvidenceKeys.length, 4);
  assert.deepEqual(uxDraft.requiredTargetIds, [
    "player_home_game_feel",
    "client/settings/v2/packages/information.json",
  ]);
  assert.equal(uxDraft.skeleton.surfaceId, "player_home_game_feel");
  assert.equal(uxDraft.skeleton.orientation, "portrait");
  assert.equal(uxDraft.skeleton.viewport, "720x1280");
  assert.deepEqual(
    uxDraft.skeleton.evidenceRefs.map((evidence) => evidence.evidenceKey),
    [
      "fresh_cocos_720x1280_player_home_game_feel",
      "fresh_wdt_720x1280_player_home_game_feel",
      "ux_owner_signoff",
      "cocos_information_json_release_owner_confirmation",
    ],
  );
  assert.deepEqual(Object.keys(uxDraft.skeleton.visualChecks), [
    "playerHomeVisible",
    "promotionMomentVisible",
    "attributeUpgradeFeedbackVisible",
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
  ]);
  assert.equal(uxDraft.skeleton.cocosInformationProfile.path, "client/settings/v2/packages/information.json");
  assert.equal(uxDraft.skeleton.surfaces, undefined);

  for (const draft of draftPack.drafts) {
    assert.equal(draft.templateOnly, true);
    assert.equal(draft.isEvidence, false);
    assert.equal(draft.canUpdateTarget, false);
    assert.equal(draft.skeleton.templateOnly, true);
    assert.equal(draft.skeleton.status, "draft_template_not_evidence");
    assert.equal(draft.skeleton.rawEvidenceCommitted, false);
    assert.equal(draft.skeletonValidation.expectedStatus, "blocked_unsafe_review_record");
    assert.equal(draft.skeletonValidation.canUpdateTarget, false);
    assert.equal(draft.intakeSimulation.status, "blocked_unsafe_review_record");
    assert.equal(draft.intakeSimulation.canUpdateEvidenceIndex, false);
    assert.equal(draft.intakeSimulation.canCloseRequirement, false);
    assert.equal(draft.intakeSimulation.blockingReasons.length > 0, true);
    assert.equal(draft.materializeInstructions.replaceTemplateOnly, true);
    assert.equal(draft.materializeInstructions.runValidateCommand, draft.validateCommand);
    assert.equal(draft.materializeInstructions.doNotCommitRawEvidence, true);
    assert.deepEqual(draft.materializeInstructions.reviewFreshness, {
      reviewedAtField: "reviewedAt",
      notBefore: "2026-05-22T00:00:00+08:00",
      staleResultStatus: "blocked_unsafe_review_record",
    });
    assert.equal(
      draft.doNotRecord.includes("raw screenshot or recording"),
      true,
    );
    assert.equal(draft.doNotRecord.includes("raw SID URL"), true);
    assert.equal(draft.doNotRecord.includes("local absolute evidence path"), true);
  }

  const w1Contract = await readJson(w1Draft.contractPath);
  const uxContract = await readJson(uxDraft.contractPath);
  const w1Validation = validateW1CoreFlowReview({
    review: w1Draft.skeleton,
    reviewPath: w1Draft.reportPath,
    contract: w1Contract,
  });
  const uxValidation = validateUxGameFeelReview({
    review: uxDraft.skeleton,
    reviewPath: uxDraft.reportPath,
    contract: uxContract,
  });
  assert.deepEqual(w1Draft.intakeSimulation, {
    status: w1Validation.status,
    canUpdateEvidenceIndex: w1Validation.canUpdateEvidenceIndex,
    canCloseRequirement: w1Validation.canCloseGuiGate,
    blockingReasons: w1Validation.blockingReasons,
  });
  assert.deepEqual(uxDraft.intakeSimulation, {
    status: uxValidation.status,
    canUpdateEvidenceIndex: uxValidation.canUpdateEvidenceIndex,
    canCloseRequirement: uxValidation.canCloseUxGate,
    blockingReasons: uxValidation.blockingReasons,
  });

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), draftPack);

  const serialized = JSON.stringify(draftPack);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/sid=/i.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch GUI review draft pack passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
