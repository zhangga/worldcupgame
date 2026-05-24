import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchW0ExternalReviewDraftPack } from "./v1-launch-w0-external-review-draft-pack.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const draftPackPath = path.join(
  repoRoot,
  "ops/release/v1-launch-w0-external-review-draft-pack.json",
);
const scriptPath = path.join(
  __dirname,
  "v1-launch-w0-external-review-draft-pack.mjs",
);
const execFileAsync = promisify(execFile);

const REQUIRED_DRAFT_IDS = [
  "cloudbase_live_smoke_report_dev",
  "cloudbase_live_smoke_report_staging",
  "cloudbase_live_review",
  "data_source_live_sample_report",
  "data_source_live_review",
];
const REQUIRED_REPORT_PATHS = [
  "ops/release/w0-01-cloudbase-live-smoke-report.dev.json",
  "ops/release/w0-01-cloudbase-live-smoke-report.staging.json",
  "ops/release/w0-01-cloudbase-live-review-intake-report.json",
  "ops/data-source/w0-02-live-sample-report.json",
  "ops/release/w0-02-data-source-live-review-intake-report.json",
];

async function main() {
  const draftPack = await buildV1LaunchW0ExternalReviewDraftPack({ repoRoot });
  const persisted = JSON.parse(await readFile(draftPackPath, "utf8"));

  assert.deepEqual(persisted, draftPack);
  assert.equal(draftPack.version, "v1-launch-w0-external-review-draft-pack-20260520");
  assert.equal(draftPack.project, "夏日足球杯");
  assert.equal(draftPack.releaseDate, "2026-06-11");
  assert.equal(draftPack.generatedAt, "2026-05-20T14:00:00.000+08:00");
  assert.equal(draftPack.status, "drafts_need_real_w0_external_owner_evidence");
  assert.equal(draftPack.owner, "C/D");
  assert.deepEqual(draftPack.generatedFrom, [
    "ops/release/w4-02-owner-review-template-pack.json",
    "ops/release/w0-external-closure-readiness.json",
  ]);
  assert.deepEqual(draftPack.summary, {
    draftCount: 5,
    requirementCount: 2,
    requiredTargetIdCount: 15,
    requiredEvidenceKeyCount: 129,
    requiredFlowIdCount: 13,
    allDraftsHaveValidateCommands: true,
    allDraftSkeletonsBlocked: true,
    allDraftsHaveCoverageTargets: true,
    allDraftsPreserveRecordBoundaries: true,
    canUpdateEvidenceIndexes: false,
    canCloseExternalLiveRequirements: false,
    stillNoGo: true,
  });
  assert.equal(draftPack.policy.redactedDraftsOnly, true);
  assert.equal(draftPack.policy.generatedReportsAreNotEvidence, true);
  assert.equal(draftPack.policy.doesNotCloseRequirements, true);
  assert.equal(draftPack.policy.rawEvidenceCommitted, false);
  assert.equal(draftPack.policy.rawPayloadCommitted, false);
  assert.equal(draftPack.policy.materializedReportFiles, false);

  assert.deepEqual(
    draftPack.drafts.map((draft) => draft.draftId),
    REQUIRED_DRAFT_IDS,
  );
  assert.deepEqual(
    draftPack.drafts.map((draft) => draft.reportPath),
    REQUIRED_REPORT_PATHS,
  );

  const cloudbaseSmokeDev = draftPack.drafts.find(
    (draft) => draft.draftId === "cloudbase_live_smoke_report_dev",
  );
  assert.equal(cloudbaseSmokeDev.requirementId, "cloudbase_live_smoke");
  assert.equal(cloudbaseSmokeDev.environmentAlias, "dev");
  assert.equal(
    cloudbaseSmokeDev.validateCommand,
    "node tools/release/w0-01-live-smoke-report-intake.mjs --validate ops/release/w0-01-cloudbase-live-smoke-report.dev.json --output ops/release/w0-01-live-smoke-report-intake-result.dev.json",
  );
  assert.deepEqual(cloudbaseSmokeDev.requiredFlowIds, [
    "index_manifest_deployment",
    "cloudbase_core_smoke",
    "idempotency_transactions",
  ]);
  assert.equal(cloudbaseSmokeDev.requiredEvidenceKeys.length, 17);
  assert.equal(cloudbaseSmokeDev.skeleton.reportSummary, undefined);
  assert.equal(cloudbaseSmokeDev.skeleton.rawEvidenceCommitted, false);
  assert.equal(cloudbaseSmokeDev.skeleton.ok, "<true|false>");
  assert.equal(cloudbaseSmokeDev.skeleton.redactedEnv.TCB_ENV, "<redacted TCB_ENV for dev>");
  assert.deepEqual(cloudbaseSmokeDev.skeleton.missingEnv, []);
  assert.deepEqual(
    cloudbaseSmokeDev.skeleton.commandPlan.map((command) => [command.id, command.category]),
    [
      ["W0-01:index-manifest", "index_manifest"],
      ["W0-01:m05-live-smoke", "live_smoke"],
      ["W0-01:m06-live-idempotency", "live_idempotency"],
    ],
  );
  assert.deepEqual(
    cloudbaseSmokeDev.skeleton.commandResults.map((command) => command.id),
    [
      "W0-01:index-manifest",
      "W0-01:m05-live-smoke",
      "W0-01:m06-live-idempotency",
    ],
  );
  assert.deepEqual(cloudbaseSmokeDev.skeleton.verification.liveCommandIds, [
    "W0-01:m05-live-smoke",
    "W0-01:m06-live-idempotency",
  ]);
  assert.equal(cloudbaseSmokeDev.skeleton.verification.liveSmokeComplete, "<true|false>");

  const cloudbaseReview = draftPack.drafts.find(
    (draft) => draft.draftId === "cloudbase_live_review",
  );
  assert.equal(cloudbaseReview.requiredTargetIds.length, 8);
  assert.equal(cloudbaseReview.requiredEvidenceKeys.length, 38);
  assert.equal(cloudbaseReview.skeleton.rawPayloadCommitted, false);
  assert.equal(cloudbaseReview.skeleton.rawEvidenceCommitted, false);
  assert.equal(
    cloudbaseReview.skeleton.flows.every(
      (flow) =>
        flow.redactionVerified === "<true|false>" &&
        flow.environmentCoverageAccepted === "<true|false>" &&
        flow.cleanupVerified === "<true|false>" &&
        flow.rawPayloadCommitted === false &&
        flow.rawEvidenceCommitted === false &&
        flow.providerCoverageAccepted === undefined &&
        flow.fieldCoverageAccepted === undefined &&
        flow.fallbackDecisionAccepted === undefined &&
        flow.quotaPlanAccepted === undefined &&
        flow.remoteSwitch === undefined,
    ),
    true,
  );

  const dataSourceSample = draftPack.drafts.find(
    (draft) => draft.draftId === "data_source_live_sample_report",
  );
  assert.equal(dataSourceSample.requirementId, "data_source_live_sample");
  assert.equal(dataSourceSample.requiredEvidenceKeys.length, 28);
  assert.deepEqual(dataSourceSample.requiredProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.equal(dataSourceSample.requiredFields.includes("needs_review"), true);
  assert.equal(dataSourceSample.skeleton.reportSummary, undefined);
  assert.equal(dataSourceSample.skeleton.rawEvidenceCommitted, false);
  assert.equal(dataSourceSample.skeleton.ok, "<true|false>");
  assert.deepEqual(dataSourceSample.skeleton.availableProviders, []);
  assert.deepEqual(dataSourceSample.skeleton.missingProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.deepEqual(dataSourceSample.skeleton.requiredFieldCoverage.missingFields, [
    "kickoffAt",
    "lockAt",
    "status",
    "stage",
    "score",
    "clean_sheet",
    "red_card",
    "late_goal",
    "needs_review",
  ]);
  assert.deepEqual(
    dataSourceSample.skeleton.providers.map((provider) => provider.provider),
    ["api_football", "football_data_org"],
  );
  assert.equal(
    dataSourceSample.skeleton.providers.every(
      (provider) =>
        provider.ok === "<true|false>" &&
        provider.request.url === "<redacted provider request url>" &&
        provider.fieldCoverage.missingFields.includes("needs_review"),
    ),
    true,
  );
  assert.deepEqual(dataSourceSample.skeleton.verification.sampledProviders, []);
  assert.deepEqual(dataSourceSample.skeleton.verification.missingProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.equal(dataSourceSample.skeleton.verification.liveSampleComplete, "<true|false>");

  const dataSourceReview = draftPack.drafts.find(
    (draft) => draft.draftId === "data_source_live_review",
  );
  assert.equal(dataSourceReview.requiredTargetIds.length, 7);
  assert.equal(dataSourceReview.requiredEvidenceKeys.length, 29);
  assert.equal(dataSourceReview.skeleton.rawPayloadCommitted, false);
  assert.equal(dataSourceReview.skeleton.rawEvidenceCommitted, false);
  assert.deepEqual(dataSourceReview.skeleton.sampledProviders, []);
  assert.deepEqual(dataSourceReview.skeleton.missingProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.deepEqual(dataSourceReview.skeleton.requiredFields, []);
  assert.equal(dataSourceReview.skeleton.missingFields.includes("needs_review"), true);
  assert.equal(
    dataSourceReview.skeleton.flows.every(
      (flow) =>
        flow.redactionVerified === "<true|false>" &&
        flow.providerCoverageAccepted === "<true|false>" &&
        flow.fieldCoverageAccepted === "<true|false>" &&
        flow.fallbackDecisionAccepted === "<true|false>" &&
        flow.quotaPlanAccepted === "<true|false>" &&
        flow.rawPayloadCommitted === false &&
        flow.rawEvidenceCommitted === false &&
        flow.environmentCoverageAccepted === undefined &&
        flow.cleanupVerified === undefined &&
        flow.remoteSwitch === undefined,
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
    assert.equal(draft.intakeSimulation.canUpdateEvidenceIndex, false);
    assert.equal(draft.intakeSimulation.canCloseRequirement, false);
    assert.equal(draft.materializeInstructions.replaceTemplateOnly, true);
    assert.equal(draft.materializeInstructions.doNotCommitRawEvidence, true);
    assert.equal(draft.doNotRecord.includes("credential values"), true);
    assert.equal(draft.doNotRecord.includes("full console screenshot"), true);
  }

  assert.equal(
    draftPack.drafts.every((draft) =>
      ["blocked_missing_live_smoke_report", "blocked_unsafe_review_record", "blocked_missing_live_sample_report"].includes(
        draft.intakeSimulation.status,
      ),
    ),
    true,
  );
  assert.equal(draftPack.nextCommands.length, 5);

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

  console.log("V1 launch W0 external review draft pack passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
