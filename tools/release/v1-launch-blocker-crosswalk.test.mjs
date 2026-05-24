import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildV1LaunchBlockerCrosswalk } from "./v1-launch-blocker-crosswalk.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const crosswalkPath = path.join(
  repoRoot,
  "ops/release/v1-launch-blocker-crosswalk.json",
);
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

function openRequiredRequirementIds(audit) {
  return audit.requirements
    .filter(
      (requirement) =>
        requirement.requiredForGoal === true && requirement.status !== "pass",
    )
    .map((requirement) => requirement.id);
}

function validateCommandsFromHandoff(handoff) {
  return [
    ...new Set(
      handoff.owners.flatMap((owner) =>
        owner.items.flatMap((item) =>
          (item.commands || []).filter((command) => command.includes("--validate")),
        ),
      ),
    ),
  ];
}

async function main() {
  const crosswalk = await buildV1LaunchBlockerCrosswalk({ repoRoot });
  const persisted = JSON.parse(await readFile(crosswalkPath, "utf8"));
  const audit = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/v1-launch-completion-audit.json"),
      "utf8",
    ),
  );
  const releaseGuard = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/w4-02-release-decision-guard.json"),
      "utf8",
    ),
  );
  const handoff = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/w4-02-owner-handoff.json"),
      "utf8",
    ),
  );
  const templatePack = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/w4-02-owner-review-template-pack.json"),
      "utf8",
    ),
  );

  assert.deepEqual(persisted, crosswalk);
  assert.equal(crosswalk.version, "v1-launch-blocker-crosswalk-20260520");
  assert.equal(crosswalk.status, "blocked_pending_external_and_owner_evidence");
  assert.equal(crosswalk.policy.redactedCrosswalkOnly, true);
  assert.equal(crosswalk.policy.rawEvidenceCommitted, false);
  assert.equal(crosswalk.policy.generatedReportsAreNotEvidence, true);
  assert.equal(crosswalk.policy.templateSkeletonsMustFailIntakeValidation, true);

  const openIds = openRequiredRequirementIds(audit);

  assert.deepEqual(
    crosswalk.summary.openRequiredRequirementIds,
    openIds,
  );
  assert.equal(crosswalk.summary.openRequiredRequirementCount, openIds.length);
  assert.equal(crosswalk.rows.length, openIds.length);
  assert.equal(crosswalk.summary.allOpenRequirementsMappedToOwner, true);
  assert.equal(crosswalk.summary.allValidateCommandsHaveTemplate, true);
  assert.equal(crosswalk.summary.allTemplatesHaveSkeletonValidation, true);
  assert.equal(crosswalk.summary.allTemplateSkeletonsBlocked, true);
  assert.equal(crosswalk.summary.allProductionRequiredRowsHaveDowngradePath, true);
  assert.deepEqual(crosswalk.summary.rawEvidenceWarnings, []);
  assert.equal(
    crosswalk.templateCoverage.skeletonBlockedTemplateCount,
    templatePack.templates.length,
  );
  assert.deepEqual(crosswalk.templateCoverage.unsafeTemplateReportPaths, []);

  const rowsById = new Map(crosswalk.rows.map((row) => [row.requirementId, row]));

  for (const id of openIds) {
    const row = rowsById.get(id);
    assert.ok(row, `missing crosswalk row for ${id}`);
    assert.equal(typeof row.owner, "string");
    assert.equal(row.owner.length > 0, true);
    assert.equal(row.ownerHandoffItemIds.length > 0, true);
    assert.equal(row.nextCommands.length > 0, true);
    assert.equal(
      Array.isArray(row.dependsOnRequirementIds),
      true,
      `${id} should expose dependsOnRequirementIds from completion audit`,
    );
    assert.equal(row.allowedRecordOnly.length > 0, true);
    assert.equal(row.templateSafety.allTemplatesHaveSkeletonValidation, true);
    assert.equal(row.templateSafety.allTemplateSkeletonsBlocked, true);
    assert.equal(row.templateSafety.unsafeTemplateReportPaths.length, 0);
    assert.equal(
      row.templateSafety.templates.every(
        (template) =>
          template.isEvidence === false &&
          template.canUpdateTarget === false &&
          typeof template.expectedStatus === "string" &&
          template.expectedStatus.includes("blocked"),
      ),
      true,
    );
    assert.equal(
      row.doNotRecord.includes("raw evidence file") ||
        row.doNotRecord.includes("raw screenshot or recording"),
      true,
    );
  }

  const validateCommands = validateCommandsFromHandoff(handoff);

  for (const command of validateCommands) {
    assert.equal(
      crosswalk.templateCoverage.validateCommands.includes(command),
      true,
      `missing validate command in crosswalk coverage: ${command}`,
    );
    assert.equal(
      crosswalk.templateCoverage.unmappedValidateCommands.includes(command),
      false,
      `validate command should have a template: ${command}`,
    );
  }

  const cloudbaseRow = rowsById.get("cloudbase_live_smoke");
  assert.equal(cloudbaseRow.owner, "C");
  assert.deepEqual(cloudbaseRow.dependsOnRequirementIds, []);
  assert.equal(cloudbaseRow.ownerHandoffItemIds.includes("cloudbase_live_smoke"), true);
  assert.equal(cloudbaseRow.hasReleaseOwnerDowngradePath, true);
  assert.equal(
    cloudbaseRow.templateReportPaths.includes(
      "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    ),
    true,
  );

  const dataSourceRow = rowsById.get("data_source_live_sample");
  assert.equal(dataSourceRow.owner, "D");
  assert.deepEqual(dataSourceRow.dependsOnRequirementIds, []);
  assert.equal(
    dataSourceRow.templateReportPaths.includes(
      "ops/release/w0-02-data-source-live-review-intake-report.json",
    ),
    true,
  );

  const wave1Row = rowsById.get("wave1_gui_evidence");
  assert.equal(wave1Row.owner, "E");
  assert.deepEqual(wave1Row.dependsOnRequirementIds, []);
  assert.deepEqual(wave1Row.commandScope, guiCommandScope);
  assert.equal(wave1Row.hasReleaseOwnerDowngradePath, true);
  assert.equal(
    wave1Row.validateCommands.includes(releaseOwnerDowngradeCommand),
    false,
    "Wave 1 GUI primary validate commands should not include release-owner downgrade",
  );
  assert.equal(
    wave1Row.nextCommands.includes(opsDecisionSubmissionIntegrityCommand),
    false,
    "Wave 1 GUI primary commands should not include release-owner downgrade follow-up checks",
  );
  assert.equal(
    wave1Row.downgradeCommands.includes(releaseOwnerDowngradeCommand),
    true,
    "Wave 1 GUI should expose release-owner downgrade as an alternative command",
  );
  assert.equal(
    wave1Row.templateReportPaths.includes(
      "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    ),
    false,
    "Wave 1 GUI primary templates should not include release-owner downgrade report",
  );
  assert.equal(
    wave1Row.downgradeTemplateReportPaths.includes(
      "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    ),
    true,
    "Wave 1 GUI should expose release-owner downgrade template separately",
  );
  assert.equal(
    wave1Row.evidenceIndexes.some(
      (index) =>
        index.path === "ops/release/w1-core-flow-gui-evidence-index.json" &&
        index.openItemCount === 6,
    ),
    true,
  );

  const platformRow = rowsById.get("required_platform_flows");
  assert.deepEqual(platformRow.dependsOnRequirementIds, [
    "cloudbase_live_smoke",
    "wave1_gui_evidence",
  ]);
  assert.deepEqual(platformRow.ownerHandoffItemIds, [
    "cocos_wdt_rc_flow",
    "poster_save_share",
    "group_code2session_decrypt",
  ]);
  assert.equal(
    platformRow.templateReportPaths.includes(
      "ops/release/w4-02-platform-evidence-review-intake-report.json",
    ),
    true,
  );

  const telemetryRow = rowsById.get("telemetry_live");
  assert.deepEqual(telemetryRow.dependsOnRequirementIds, [
    "cloudbase_live_smoke",
  ]);

  const stagingRow = rowsById.get("staging_load_test");
  assert.deepEqual(stagingRow.dependsOnRequirementIds, [
    "cloudbase_live_smoke",
  ]);

  const decisionRow = rowsById.get("release_decision_guard");
  assert.deepEqual(decisionRow.dependsOnRequirementIds, [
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
  ]);
  assert.deepEqual(
    decisionRow.reviewWindowStaleness,
    audit.reviewWindowStaleness,
    "crosswalk release decision row should preserve structured review window staleness",
  );
  assert.deepEqual(
    decisionRow.reviewWindowCurrentness,
    expectedReviewWindowCurrentness,
    "crosswalk release decision row should expose the current 2026-05-23 owner review recommendation",
  );
  assert.deepEqual(
    decisionRow.reviewWindowCurrentness,
    audit.reviewWindowCurrentness,
    "crosswalk release decision row should preserve structured review window currentness",
  );
  assert.deepEqual(
    decisionRow.releaseSafetyScanGuard,
    audit.requirements.find(
      (requirement) => requirement.id === "release_decision_guard",
    ).releaseSafetyScanGuard,
    "crosswalk release decision row should preserve structured safety scan gate data",
  );
  assert.deepEqual(
    decisionRow.blockingInputRequestFreshnessGuard,
    expectedBlockingInputRequestFreshnessGuard,
    "crosswalk release decision row should preserve structured blocking-input freshness gate data",
  );
  assert.deepEqual(
    decisionRow.ownerCommandIntegrityGuard,
    releaseGuard.ownerCommandIntegrityGuard,
    "crosswalk release decision row should preserve structured owner command integrity gate data",
  );
  assert.deepEqual(
    decisionRow.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "crosswalk release decision row should preserve structured release-owner downgrade guard data",
  );
  assert.equal(
    decisionRow.downgradeCommands.includes(releaseOwnerDowngradeCommand),
    true,
  );
  assert.equal(
    decisionRow.ownerHandoffItemIds.includes("m17_mapping_review"),
    true,
  );
  assert.equal(
    decisionRow.validateCommands.includes(
      "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    ),
    true,
  );
  assert.equal(
    decisionRow.templateReportPaths.includes(
      "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    ),
    true,
  );
  assert.equal(
    decisionRow.templateOutputPaths.includes(
      "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    ),
    true,
  );
  assert.equal(
    decisionRow.sourceRefs.includes(
      "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    ),
    true,
  );
  assert.equal(decisionRow.doNotRecord.includes("private mapping table"), true);
  assert.equal(decisionRow.doNotRecord.includes("phone number"), true);

  const opsRow = rowsById.get("ops_m17_mapping_review");
  assert.equal(opsRow.owner, "A");
  assert.deepEqual(opsRow.dependsOnRequirementIds, []);
  assert.equal(
    opsRow.nextCommands.includes(opsDecisionSubmissionIntegrityCommand),
    true,
    "M17 mapping review should keep OPS decision integrity on its primary path",
  );
  assert.equal(
    opsRow.templateReportPaths.includes(
      "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    ),
    true,
  );
  assert.equal(opsRow.blocksFullGrayExpansion, true);

  const serialized = JSON.stringify(crosswalk);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|openid|unionid/i.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch blocker crosswalk passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
