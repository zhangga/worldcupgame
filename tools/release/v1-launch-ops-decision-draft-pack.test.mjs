import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchOpsDecisionDraftPack } from "./v1-launch-ops-decision-draft-pack.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const draftPackPath = path.join(
  repoRoot,
  "ops/release/v1-launch-ops-decision-draft-pack.json",
);
const scriptPath = path.join(__dirname, "v1-launch-ops-decision-draft-pack.mjs");
const execFileAsync = promisify(execFile);

const REQUIRED_DRAFT_IDS = [
  "m17_mapping_review",
  "release_owner_downgrade",
];
const REQUIRED_REPORT_PATHS = [
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
  "ops/release/w4-02-release-owner-downgrade-intake-report.json",
];
const EXPECTED_RELEASE_SAFETY_SCAN_GUARD = {
  status: "pass",
  sourcePath: "ops/release/v1-launch-release-safety-scan.json",
  violationCount: 0,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
};
const EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD = {
  status: "pass",
  sourcePath: "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
  requestCount: 9,
  blockingReasonCount: 0,
  noCredentialPrivateInputPolicyMatches: true,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
};

async function main() {
  const draftPack = await buildV1LaunchOpsDecisionDraftPack({ repoRoot });
  const persisted = JSON.parse(await readFile(draftPackPath, "utf8"));
  const releaseGuard = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/w4-02-release-decision-guard.json"),
      "utf8",
    ),
  );

  assert.deepEqual(persisted, draftPack);
  assert.equal(draftPack.version, "v1-launch-ops-decision-draft-pack-20260520");
  assert.equal(draftPack.project, "夏日足球杯");
  assert.equal(draftPack.releaseDate, "2026-06-11");
  assert.equal(draftPack.generatedAt, "2026-05-20T15:00:00.000+08:00");
  assert.equal(draftPack.status, "drafts_need_private_ops_or_release_owner_input");
  assert.equal(draftPack.owner, "A/release owner");
  assert.deepEqual(draftPack.generatedFrom, [
    "ops/release/w4-02-owner-review-template-pack.json",
    "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
    "ops/release/w4-02-release-decision-guard.json",
  ]);
  assert.deepEqual(draftPack.summary, {
    draftCount: 2,
    requiredTargetIdCount: 20,
    requiredReviewIdCount: 3,
    requiredAnonymousIdCount: 20,
    requiredFlowIdCount: 4,
    requiredEvidenceKeyCount: 17,
    requiredDowngradeTargetCount: 17,
    allDraftsHaveValidateCommands: true,
    allDraftSkeletonsBlocked: true,
    allDraftsHavePrivateInputBoundary: true,
    allDraftsPreserveRecordBoundaries: true,
    canUpdateDryRunReports: false,
    canUpdateReleaseArtifacts: false,
    canCloseOpsOrReleaseDecisionRequirements: false,
    stillNoGo: true,
  });
  assert.equal(draftPack.policy.redactedDraftsOnly, true);
  assert.equal(draftPack.policy.generatedReportsAreNotEvidence, true);
  assert.equal(draftPack.policy.doesNotCloseRequirements, true);
  assert.equal(draftPack.policy.rawEvidenceCommitted, false);
  assert.equal(draftPack.policy.rawPrivateMappingCommitted, false);
  assert.equal(draftPack.policy.materializedReportFiles, false);
  assert.deepEqual(
    draftPack.sourceReleaseDecisionGuard.releaseSafetyScanGuard,
    EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
  );
  assert.deepEqual(
    draftPack.sourceReleaseDecisionGuard.blockingInputRequestFreshnessGuard,
    EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
  );
  assert.deepEqual(
    draftPack.sourceReleaseDecisionGuard.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "OPS decision draft pack should expose structured release-owner downgrade guard data",
  );

  assert.deepEqual(
    draftPack.drafts.map((draft) => draft.draftId),
    REQUIRED_DRAFT_IDS,
  );
  assert.deepEqual(
    draftPack.drafts.map((draft) => draft.reportPath),
    REQUIRED_REPORT_PATHS,
  );

  const m17 = draftPack.drafts.find(
    (draft) => draft.draftId === "m17_mapping_review",
  );
  assert.equal(m17.requirementId, "ops_m17_mapping_review");
  assert.equal(m17.resultPath, "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json");
  assert.equal(m17.contractPath, "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json");
  assert.equal(
    m17.validateCommand,
    "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
  );
  assert.deepEqual(m17.requiredReviewIds, [
    "FEISHU-M17-MAP-001",
    "FEISHU-M17-OPS-001",
    "FEISHU-M17-EVIDENCE-001",
  ]);
  assert.equal(m17.requiredAnonymousIds.length, 20);
  assert.equal(m17.requiredFlowIds.length, 4);
  assert.equal(m17.requiredEvidenceKeys.length, 17);
  assert.deepEqual(m17.skeleton.reviewIds, [
    "FEISHU-M17-MAP-001",
    "FEISHU-M17-OPS-001",
    "FEISHU-M17-EVIDENCE-001",
  ]);
  assert.equal(m17.skeleton.rawContactCommitted, false);
  assert.equal(m17.skeleton.rawFeishuUrlCommitted, false);
  assert.equal(m17.skeleton.reviews, undefined);
  assert.equal(m17.skeleton.mappingReview.totalRows, 20);
  assert.equal(m17.skeleton.mappingReview.mappedRows, 20);
  assert.equal(m17.skeleton.mappingReview.rows.length, 20);
  assert.equal(
    m17.skeleton.mappingReview.rows.every(
      (row) =>
        row.anonymousId.startsWith("U") &&
        row.privateMappingPresent === "<true|false>" &&
        row.rawContactCommitted === false,
    ),
    true,
  );
  assert.equal(m17.skeleton.opsRecordSmoke.redactionVerified, "<true|false>");
  assert.equal(m17.skeleton.evidenceDirectoryReview.rawMediaCommitted, false);
  assert.equal(m17.skeleton.dryRunDecision.inviteScope, "U001-U020");
  assert.equal(m17.intakeSimulation.status, "blocked_unsafe_review_record");
  assert.equal(m17.intakeSimulation.canUpdateDryRunReports, false);

  const releaseOwner = draftPack.drafts.find(
    (draft) => draft.draftId === "release_owner_downgrade",
  );
  assert.equal(releaseOwner.requirementId, "release_decision_guard");
  assert.equal(releaseOwner.resultPath, "ops/release/w4-02-release-owner-downgrade-intake-result.json");
  assert.equal(releaseOwner.contractPath, "ops/release/w4-02-release-owner-downgrade-intake-contract.json");
  assert.equal(releaseOwner.requiredTargetIds.length, 17);
  assert.equal(releaseOwner.requiredDowngradeTargetIds.length, 17);
  assert.equal(
    releaseOwner.requiredDowngradeTargetIds.includes("cloudbase_live_smoke"),
    true,
  );
  assert.equal(
    releaseOwner.requiredDowngradeTargetIds.includes(
      "ops/release/w4-02-platform-evidence-index.json",
    ),
    true,
  );
  assert.equal(releaseOwner.intakeSimulation.status, "blocked_unsafe_downgrade_record");
  assert.equal(releaseOwner.intakeSimulation.canUpdateReleaseArtifacts, false);
  assert.deepEqual(
    releaseOwner.releaseSafetyScanGuard,
    EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
  );
  assert.deepEqual(
    releaseOwner.blockingInputRequestFreshnessGuard,
    EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
  );
  assert.deepEqual(
    releaseOwner.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "release-owner downgrade draft should carry the source downgrade guard state",
  );
  assert.deepEqual(releaseOwner.materializeInstructions.requiredPreflightGuardIds, [
    "release_artifact_safety_scan",
    "blocking_input_request_freshness",
  ]);
  assert.equal(releaseOwner.skeleton.privateInputBoundary, undefined);
  assert.equal(
    /private mapping table|phone number/i.test(JSON.stringify(releaseOwner.skeleton)),
    false,
  );
  assert.equal(
    releaseOwner.intakeSimulation.blockingReasons.includes(
      "review contains raw evidence, private identifiers, credentials, or banned compliance terms",
    ),
    false,
  );

  for (const draft of draftPack.drafts) {
    assert.equal(draft.templateOnly, true);
    assert.equal(draft.isEvidence, false);
    assert.equal(draft.canUpdateTarget, false);
    assert.equal(draft.skeleton.templateOnly, true);
    assert.equal(draft.skeleton.status, "draft_template_not_evidence");
    assert.equal(draft.skeletonValidation.canUpdateTarget, false);
    assert.equal(draft.intakeSimulation.canCloseRequirement, false);
    assert.equal(draft.materializeInstructions.replaceTemplateOnly, true);
    assert.equal(draft.materializeInstructions.doNotCommitRawEvidence, true);
    assert.equal(draft.privateInputBoundary.requiredSource, "private M17 mapping source outside the repository");
    assert.equal(draft.doNotRecord.includes("phone number"), true);
    assert.equal(draft.doNotRecord.includes("private mapping table"), true);
    assert.equal(draft.doNotRecord.includes("local evidence path"), true);
    assert.equal(draft.doNotRecord.includes("raw platform payload"), true);
  }

  assert.equal(draftPack.nextCommands.length, 2);
  assert.equal(draftPack.nextCommands.includes(m17.validateCommand), true);
  assert.equal(draftPack.nextCommands.includes(releaseOwner.validateCommand), true);

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), draftPack);

  const serialized = JSON.stringify(draftPack);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/https?:\/\/.*(?:feishu|larksuite|weixin|wechat)/i.test(serialized), false);
  assert.equal(/sid=/.test(serialized), false);
  assert.equal(/API[_-]?KEY=|TOKEN=|SECRET=|SESSION_KEY=|openid|unionid/i.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch ops decision draft pack passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
