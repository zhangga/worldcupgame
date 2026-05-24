import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchOpsReviewDraftPack } from "./v1-launch-ops-review-draft-pack.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const draftPackPath = path.join(
  repoRoot,
  "ops/release/v1-launch-ops-review-draft-pack.json",
);
const scriptPath = path.join(__dirname, "v1-launch-ops-review-draft-pack.mjs");
const execFileAsync = promisify(execFile);

const REQUIRED_REQUIREMENT_IDS = [
  "telemetry_live",
  "staging_load_test",
  "required_platform_flows",
];
const REQUIRED_REPORT_PATHS = [
  "ops/release/w3-02-telemetry-live-review-intake-report.json",
  "ops/release/w3-04-staging-load-review-intake-report.json",
  "ops/release/w4-02-platform-evidence-review-intake-report.json",
];

async function main() {
  const draftPack = await buildV1LaunchOpsReviewDraftPack({ repoRoot });
  const persisted = JSON.parse(await readFile(draftPackPath, "utf8"));

  assert.deepEqual(persisted, draftPack);
  assert.equal(draftPack.version, "v1-launch-ops-review-draft-pack-20260520");
  assert.equal(draftPack.project, "夏日足球杯");
  assert.equal(draftPack.releaseDate, "2026-06-11");
  assert.equal(draftPack.generatedAt, "2026-05-20T13:00:00.000+08:00");
  assert.equal(draftPack.status, "drafts_need_real_ops_owner_evidence");
  assert.equal(draftPack.owner, "观测负责人/压测负责人/社交传播负责人");
  assert.equal(draftPack.policy.redactedDraftsOnly, true);
  assert.equal(draftPack.policy.generatedReportsAreNotEvidence, true);
  assert.equal(draftPack.policy.doesNotCloseRequirements, true);
  assert.equal(draftPack.policy.rawEvidenceCommitted, false);
  assert.equal(draftPack.policy.rawPayloadCommitted, false);
  assert.equal(draftPack.policy.rawMetricsCommitted, false);
  assert.equal(draftPack.policy.materializedReportFiles, false);
  assert.deepEqual(draftPack.generatedFrom, [
    "ops/release/w4-02-owner-review-template-pack.json",
    "ops/release/v1-launch-ops-closure-readiness.json",
  ]);
  assert.deepEqual(draftPack.summary, {
    draftCount: 3,
    requirementCount: 3,
    requiredTargetIdCount: 18,
    requiredEvidenceKeyCount: 73,
    allDraftsHaveValidateCommands: true,
    allDraftSkeletonsBlocked: true,
    allDraftsHaveRequiredEvidenceKeys: true,
    allDraftsPreserveRecordBoundaries: true,
    canUpdateEvidenceIndexes: false,
    stillNoGo: true,
  });
  assert.deepEqual(
    draftPack.drafts.map((draft) => draft.requirementId),
    REQUIRED_REQUIREMENT_IDS,
  );
  assert.deepEqual(
    draftPack.drafts.map((draft) => draft.reportPath),
    REQUIRED_REPORT_PATHS,
  );

  const telemetry = draftPack.drafts.find(
    (draft) => draft.requirementId === "telemetry_live",
  );
  assert.equal(
    telemetry.validateCommand,
    "node tools/release/w3-02-telemetry-live-review-intake.mjs --validate ops/release/w3-02-telemetry-live-review-intake-report.json --output ops/release/w3-02-telemetry-live-review-intake-result.json",
  );
  assert.equal(telemetry.contractPath, "ops/release/w3-02-telemetry-live-review-intake-contract.json");
  assert.equal(telemetry.resultPath, "ops/release/w3-02-telemetry-live-review-intake-result.json");
  assert.equal(telemetry.requiredTargetIds.length, 5);
  assert.equal(telemetry.requiredEvidenceKeys.length, 21);
  assert.equal(telemetry.skeleton.rawPayloadCommitted, false);
  assert.equal(telemetry.skeleton.rawEvidenceCommitted, false);
  assert.equal(Array.isArray(telemetry.skeleton.requirements), true);
  assert.equal(telemetry.skeleton.requirements.length, 5);
  assert.equal(
    telemetry.skeleton.requirements.every(
      (requirement) =>
        requirement.redactionVerified === "<true|false>" &&
        requirement.rawPayloadCommitted === false &&
        requirement.rawEvidenceCommitted === false &&
        requirement.metricSummaryAccepted === undefined &&
        requirement.rollbackVerified === undefined,
    ),
    true,
  );

  const staging = draftPack.drafts.find(
    (draft) => draft.requirementId === "staging_load_test",
  );
  assert.equal(staging.requiredTargetIds.length, 7);
  assert.equal(staging.requiredEvidenceKeys.length, 30);
  assert.equal(staging.skeleton.rawMetricsCommitted, false);
  assert.equal(staging.skeleton.rawEvidenceCommitted, false);
  assert.equal(Array.isArray(staging.skeleton.requirements), true);
  assert.equal(staging.skeleton.requirements.length, 7);
  assert.equal(
    staging.skeleton.requirements.every(
      (requirement) =>
        requirement.redactionVerified === "<true|false>" &&
        requirement.metricSummaryAccepted === "<true|false>" &&
        requirement.rollbackVerified === "<true|false>" &&
        requirement.rawMetricsCommitted === false &&
        requirement.rawEvidenceCommitted === false,
    ),
    true,
  );

  const platform = draftPack.drafts.find(
    (draft) => draft.requirementId === "required_platform_flows",
  );
  assert.equal(platform.requiredTargetIds.length, 6);
  assert.equal(platform.requiredEvidenceKeys.length, 22);
  assert.deepEqual(platform.owner, ["E", "社交传播负责人", "商业化负责人"]);
  assert.equal(platform.skeleton.rawEvidenceCommitted, false);
  assert.equal(Array.isArray(platform.skeleton.flows), true);
  assert.deepEqual(
    platform.skeleton.flows.map((flow) => flow.flowId),
    [
      "cocos_wdt_rc_flow",
      "poster_save_share",
      "group_code2session_decrypt",
      "pk_opponent_gui",
      "ad_complete_watch",
      "leaderboard_recalculate",
    ],
  );
  assert.deepEqual(
    platform.skeleton.flows.map((flow) => flow.remoteSwitch),
    [
      "buildMatrix.profile",
      "poster.enabled",
      "groupShare.enabled",
      "pk.enabled",
      "ad.enabled",
      "leaderboard.enabled",
    ],
  );
  assert.equal(
    platform.skeleton.flows.every(
      (flow) =>
        flow.remoteSwitchFallbackVerified === "<true|false>" &&
        Array.isArray(flow.evidenceRefs) &&
        flow.evidenceRefs.length > 0 &&
        flow.ownerConclusion === "<accepted|needs_followup>" &&
        flow.rawEvidenceCommitted === false &&
        flow.environmentCoverageAccepted === undefined &&
        flow.providerCoverageAccepted === undefined &&
        flow.fieldCoverageAccepted === undefined &&
        flow.fallbackDecisionAccepted === undefined &&
        flow.quotaPlanAccepted === undefined &&
        flow.rawPayloadCommitted === undefined &&
        flow.rawMetricsCommitted === undefined,
    ),
    true,
  );

  for (const draft of draftPack.drafts) {
    assert.equal(draft.templateOnly, true);
    assert.equal(draft.isEvidence, false);
    assert.equal(draft.canUpdateTarget, false);
    assert.equal(draft.skeleton.templateOnly, true);
    assert.equal(draft.skeleton.status, "draft_template_not_evidence");
    assert.equal(draft.skeletonValidation.canUpdateTarget, false);
    assert.equal(draft.intakeSimulation.status, "blocked_unsafe_review_record");
    assert.equal(draft.intakeSimulation.canUpdateEvidenceIndex, false);
    assert.equal(draft.intakeSimulation.canCloseRequirement, false);
    assert.equal(draft.materializeInstructions.replaceTemplateOnly, true);
    assert.equal(draft.materializeInstructions.doNotCommitRawEvidence, true);
    assert.equal(
      draft.doNotRecord.includes("raw screenshot or recording"),
      true,
    );
    assert.equal(
      draft.doNotRecord.includes("local absolute evidence path"),
      true,
    );
  }

  assert.equal(
    draftPack.nextCommands.includes(telemetry.validateCommand),
    true,
  );
  assert.equal(draftPack.nextCommands.length, 3);

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), draftPack);

  const serialized = JSON.stringify(draftPack);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/sid=/.test(serialized), false);
  assert.equal(/API[_-]?KEY=|TOKEN=|SECRET=|SESSION_KEY=|openid|unionid/i.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch ops review draft pack passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
