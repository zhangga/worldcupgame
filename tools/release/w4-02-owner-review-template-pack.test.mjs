import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateM17MappingReview } from "./m17-mapping-review-intake.mjs";
import { validateUxGameFeelReview } from "./ux-game-feel-review-intake.mjs";
import { validateW001CloudBaseLiveReview } from "./w0-01-cloudbase-live-review-intake.mjs";
import { validateLiveSmokeReport } from "./w0-01-live-smoke-report-intake.mjs";
import { validateW002DataSourceLiveReview } from "./w0-02-data-source-live-review-intake.mjs";
import { validateLiveSampleReport } from "./w0-02-live-sample-report-intake.mjs";
import { validateW1CoreFlowReview } from "./w1-core-flow-review-intake.mjs";
import { validateW203PkGuiReview } from "./w2-03-pk-gui-review-intake.mjs";
import { validateW302TelemetryLiveReview } from "./w3-02-telemetry-live-review-intake.mjs";
import { validateW304StagingLoadReview } from "./w3-04-staging-load-review-intake.mjs";
import { buildW402OwnerReviewTemplatePack } from "./w4-02-owner-review-template-pack.mjs";
import { validateW402PlatformEvidenceReview } from "./w4-02-platform-evidence-review-intake.mjs";
import { validateW402ReleaseOwnerDowngradeReview } from "./w4-02-release-owner-downgrade-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const packPath = path.join(
  repoRoot,
  "ops/release/w4-02-owner-review-template-pack.json",
);

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function validateCommandsFromHandoff(handoff) {
  return unique(
    handoff.owners.flatMap((owner) =>
      owner.items.flatMap((item) =>
        (item.commands || []).filter((command) => command.includes("--validate")),
      ),
    ),
  );
}

function collectEvidenceRefs(value) {
  if (Array.isArray(value)) {
    return value.flatMap((item) => collectEvidenceRefs(item));
  }

  if (!value || typeof value !== "object") {
    return [];
  }

  return [
    ...(Array.isArray(value.evidenceRefs) ? value.evidenceRefs : []),
    ...Object.values(value).flatMap((item) => collectEvidenceRefs(item)),
  ];
}

function expectedSourceTypeForEvidenceKey(evidenceKey) {
  if (evidenceKey.startsWith("fresh_cocos_720x1280_")) {
    return "cocos_preview";
  }

  if (evidenceKey.startsWith("fresh_wdt_720x1280_")) {
    return "wdt";
  }

  if (
    evidenceKey.startsWith("owner_conclusion_") ||
    evidenceKey === "ux_owner_signoff" ||
    evidenceKey === "cocos_information_json_release_owner_confirmation"
  ) {
    return "owner_signoff";
  }

  return "";
}

const validatorsByContractPath = {
  "ops/release/w0-01-live-smoke-report-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateLiveSmokeReport({ report: skeleton, reportPath, contract }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/release/w0-01-cloudbase-live-review-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateW001CloudBaseLiveReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/release/w0-02-live-sample-report-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateLiveSampleReport({ report: skeleton, reportPath, contract }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/release/w0-02-data-source-live-review-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateW002DataSourceLiveReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/release/w1-core-flow-review-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateW1CoreFlowReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/release/ux-game-feel-review-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateUxGameFeelReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/release/w4-02-platform-evidence-review-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateW402PlatformEvidenceReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/release/w3-02-telemetry-live-review-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateW302TelemetryLiveReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/release/w3-04-staging-load-review-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateW304StagingLoadReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/release/w2-03-pk-gui-review-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateW203PkGuiReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateEvidenceIndex",
  },
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateM17MappingReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateDryRunReports",
  },
  "ops/release/w4-02-release-owner-downgrade-intake-contract.json": {
    validate: ({ skeleton, reportPath, contract }) =>
      validateW402ReleaseOwnerDowngradeReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    canUpdateField: "canUpdateReleaseArtifacts",
  },
};

async function main() {
  const pack = await buildW402OwnerReviewTemplatePack({ repoRoot });
  const persisted = JSON.parse(await readFile(packPath, "utf8"));
  const handoff = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/w4-02-owner-handoff.json"),
      "utf8",
    ),
  );

  assert.deepEqual(persisted, pack);
  assert.equal(pack.version, "w4-02-owner-review-template-pack-20260520");
  assert.equal(pack.status, "awaiting_redacted_owner_review_reports");
  assert.equal(pack.policy.templateOnly, true);
  assert.equal(pack.policy.rawEvidenceCommitted, false);
  assert.equal(pack.policy.generatedReportsAreNotEvidence, true);
  assert.equal(pack.policy.skeletonsMustFailIntakeValidation, true);
  assert.equal(
    pack.generatedFrom.includes("ops/release/w4-02-owner-handoff.json"),
    true,
  );

  const validateCommands = validateCommandsFromHandoff(handoff);

  assert.equal(pack.summary.validateCommandCount, validateCommands.length);
  assert.equal(pack.templates.length, pack.summary.uniqueReportPathCount);
  assert.equal(pack.templates.length >= 12, true);
  assert.equal(pack.summary.skeletonBlockedTemplateCount, pack.templates.length);
  assert.equal(pack.summary.privateInputTemplateCount, 2);
  assert.deepEqual(pack.summary.privateInputReportPaths, [
    "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
  ]);

  const liveSmokeTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w0-01-cloudbase-live-smoke-report.<env>.json",
  );
  assert.ok(liveSmokeTemplate);
  assert.equal(liveSmokeTemplate.skeleton.reportSummary, undefined);
  assert.equal(liveSmokeTemplate.skeleton.rawEvidenceCommitted, false);
  assert.equal(liveSmokeTemplate.skeleton.ok, "<true|false>");
  assert.equal(liveSmokeTemplate.skeleton.redactedEnv.TCB_ENV, "<redacted TCB_ENV for <env>>");
  assert.deepEqual(liveSmokeTemplate.skeleton.missingEnv, []);
  assert.deepEqual(
    liveSmokeTemplate.skeleton.commandPlan.map((command) => [command.id, command.category]),
    [
      ["W0-01:index-manifest", "index_manifest"],
      ["W0-01:m05-live-smoke", "live_smoke"],
      ["W0-01:m06-live-idempotency", "live_idempotency"],
    ],
  );
  assert.deepEqual(
    liveSmokeTemplate.skeleton.commandResults.map((command) => command.id),
    [
      "W0-01:index-manifest",
      "W0-01:m05-live-smoke",
      "W0-01:m06-live-idempotency",
    ],
  );
  assert.equal(
    liveSmokeTemplate.skeleton.commandResults.every(
      (command) =>
        command.exitCode === "<0|non-zero>" &&
        command.stdoutTail === "<redacted stdout tail>" &&
        command.stderrTail === "<redacted stderr tail>",
    ),
    true,
  );
  assert.deepEqual(liveSmokeTemplate.skeleton.failedCommands, []);
  assert.deepEqual(liveSmokeTemplate.skeleton.verification.commandIds, [
    "W0-01:index-manifest",
    "W0-01:m05-live-smoke",
    "W0-01:m06-live-idempotency",
  ]);
  assert.deepEqual(liveSmokeTemplate.skeleton.verification.liveCommandIds, [
    "W0-01:m05-live-smoke",
    "W0-01:m06-live-idempotency",
  ]);
  assert.deepEqual(liveSmokeTemplate.skeleton.verification.failedCommandIds, []);
  assert.equal(liveSmokeTemplate.skeleton.verification.liveSmokeComplete, "<true|false>");

  const liveSampleTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/data-source/w0-02-live-sample-report.json",
  );
  assert.ok(liveSampleTemplate);
  assert.equal(liveSampleTemplate.skeleton.reportSummary, undefined);
  assert.equal(liveSampleTemplate.skeleton.rawEvidenceCommitted, false);
  assert.equal(liveSampleTemplate.skeleton.ok, "<true|false>");
  assert.deepEqual(liveSampleTemplate.skeleton.availableProviders, []);
  assert.deepEqual(liveSampleTemplate.skeleton.missingProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.deepEqual(liveSampleTemplate.skeleton.requiredFieldCoverage.requiredFields, [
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
  assert.equal(
    Object.values(liveSampleTemplate.skeleton.requiredFieldCoverage.fields).every(
      (field) =>
        field.covered === "<true|false>" &&
        field.sampleCount === "<number>" &&
        Array.isArray(field.sampleIds),
    ),
    true,
  );
  assert.equal(Array.isArray(liveSampleTemplate.skeleton.providers), true);
  assert.deepEqual(
    liveSampleTemplate.skeleton.providers.map((provider) => provider.provider),
    ["api_football", "football_data_org"],
  );
  assert.equal(
    liveSampleTemplate.skeleton.providers.every(
      (provider) =>
        provider.ok === "<true|false>" &&
        provider.request.url === "<redacted provider request url>" &&
        provider.fieldCoverage.requiredFields.includes("needs_review"),
    ),
    true,
  );
  assert.deepEqual(liveSampleTemplate.skeleton.verification.sampledProviders, []);
  assert.deepEqual(liveSampleTemplate.skeleton.verification.missingProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.equal(liveSampleTemplate.skeleton.verification.liveSampleComplete, "<true|false>");

  const cloudbaseTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w0-01-cloudbase-live-review-intake-report.json",
  );
  assert.ok(cloudbaseTemplate);
  assert.equal(cloudbaseTemplate.skeleton.rawPayloadCommitted, false);
  assert.equal(cloudbaseTemplate.skeleton.rawEvidenceCommitted, false);
  assert.equal(Array.isArray(cloudbaseTemplate.skeleton.flows), true);
  assert.equal(cloudbaseTemplate.skeleton.flows.length, 8);
  assert.equal(
    cloudbaseTemplate.skeleton.flows.every(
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

  const dataSourceTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w0-02-data-source-live-review-intake-report.json",
  );
  assert.ok(dataSourceTemplate);
  assert.equal(dataSourceTemplate.skeleton.rawPayloadCommitted, false);
  assert.equal(dataSourceTemplate.skeleton.rawEvidenceCommitted, false);
  assert.deepEqual(dataSourceTemplate.skeleton.sampledProviders, []);
  assert.deepEqual(dataSourceTemplate.skeleton.missingProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.deepEqual(dataSourceTemplate.skeleton.requiredFields, []);
  assert.equal(dataSourceTemplate.skeleton.missingFields.includes("needs_review"), true);
  assert.equal(Array.isArray(dataSourceTemplate.skeleton.flows), true);
  assert.equal(dataSourceTemplate.skeleton.flows.length, 7);
  assert.equal(
    dataSourceTemplate.skeleton.flows.every(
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

  for (const reportPath of [
    "ops/release/w1-core-flow-review-intake-report.json",
    "ops/release/ux-game-feel-review-intake-report.json",
  ]) {
    const template = pack.templates.find(
      (candidate) => candidate.reportPath === reportPath,
    );
    const evidenceRefs = collectEvidenceRefs(template?.skeleton);

    assert.equal(evidenceRefs.length > 0, true);
    assert.equal(
      evidenceRefs.every(
        (evidence) =>
          evidence.sourceType === expectedSourceTypeForEvidenceKey(evidence.evidenceKey) &&
          evidence.result === "<accepted>" &&
          evidence.rawEvidenceCommitted === false &&
          evidence.rawMediaCommitted === false,
      ),
      true,
      `${reportPath} template should expose sourceType/result/rawMediaCommitted evidence fields`,
    );
  }

  const w1Template = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w1-core-flow-review-intake-report.json",
  );
  assert.ok(w1Template);
  assert.equal(w1Template.skeleton.orientation, "portrait");
  assert.equal(w1Template.skeleton.viewport, "720x1280");
  assert.equal(w1Template.skeleton.requiredOrientation, undefined);
  assert.equal(w1Template.skeleton.requiredViewport, undefined);
  assert.equal(w1Template.skeleton.rawMediaCommitted, false);
  assert.equal(Array.isArray(w1Template.skeleton.surfaces), true);
  assert.equal(w1Template.skeleton.surfaces.length, 6);
  assert.equal(w1Template.skeleton.surfaces[0].surfaceId, "onboarding_first_session");
  assert.equal(
    w1Template.skeleton.surfaces.every(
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
    w1Template.skeleton.surfaces.every((surface) => surface.visualChecks === undefined),
    true,
  );

  const pkTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w2-03-pk-gui-review-intake-report.json",
  );
  assert.ok(pkTemplate);
  assert.equal(pkTemplate.skeleton.orientation, "portrait");
  assert.equal(pkTemplate.skeleton.viewport, "720x1280");
  assert.equal(pkTemplate.skeleton.remoteSwitch, "pk.enabled");
  assert.equal(pkTemplate.skeleton.remoteSwitchFallbackVerified, "<true|false>");
  assert.equal(pkTemplate.skeleton.requiredOrientation, undefined);
  assert.equal(pkTemplate.skeleton.requiredViewport, undefined);
  assert.equal(pkTemplate.skeleton.rawMediaCommitted, false);
  assert.equal(Array.isArray(pkTemplate.skeleton.surfaces), true);
  assert.deepEqual(
    pkTemplate.skeleton.surfaces.map((surface) => surface.surfaceId),
    [
      "pk_entry_visibility",
      "opponent_candidate_selection",
      "opponent_refresh_empty_failure",
      "battle_report_generation",
    ],
  );
  assert.equal(
    pkTemplate.skeleton.surfaces.every(
      (surface) =>
        surface.acceptanceChecks.noOverlap === "<true|false>" &&
        surface.acceptanceChecks.tapTargetsUsable === "<true|false>" &&
        surface.acceptanceChecks.productionCopyOnly === "<true|false>" &&
        surface.acceptanceChecks.serverGeneratedBattleReport === "<true|false>" &&
        surface.rawMediaCommitted === false &&
        Array.isArray(surface.acceptanceChecks) === false,
    ),
    true,
  );
  assert.equal(
    pkTemplate.skeleton.surfaces.every((surface) => surface.visualChecks === undefined),
    true,
  );

  const uxTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/ux-game-feel-review-intake-report.json",
  );
  assert.ok(uxTemplate);
  assert.equal(uxTemplate.skeleton.surfaceId, "player_home_game_feel");
  assert.equal(uxTemplate.skeleton.orientation, "portrait");
  assert.equal(uxTemplate.skeleton.viewport, "720x1280");
  assert.equal(Array.isArray(uxTemplate.skeleton.evidenceRefs), true);
  assert.deepEqual(
    uxTemplate.skeleton.evidenceRefs.map((evidence) => evidence.evidenceKey),
    [
      "fresh_cocos_720x1280_player_home_game_feel",
      "fresh_wdt_720x1280_player_home_game_feel",
      "ux_owner_signoff",
      "cocos_information_json_release_owner_confirmation",
    ],
  );
  assert.deepEqual(Object.keys(uxTemplate.skeleton.visualChecks), [
    "playerHomeVisible",
    "promotionMomentVisible",
    "attributeUpgradeFeedbackVisible",
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
  ]);
  assert.equal(uxTemplate.skeleton.cocosInformationProfile.path, "client/settings/v2/packages/information.json");
  assert.equal(uxTemplate.skeleton.surfaces, undefined);

  const telemetryTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w3-02-telemetry-live-review-intake-report.json",
  );
  assert.ok(telemetryTemplate);
  assert.equal(telemetryTemplate.skeleton.rawPayloadCommitted, false);
  assert.equal(telemetryTemplate.skeleton.rawEvidenceCommitted, false);
  assert.equal(Array.isArray(telemetryTemplate.skeleton.requirements), true);
  assert.equal(telemetryTemplate.skeleton.requirements.length, 5);
  assert.equal(
    telemetryTemplate.skeleton.requirements.every(
      (requirement) =>
        requirement.redactionVerified === "<true|false>" &&
        requirement.rawPayloadCommitted === false &&
        requirement.rawEvidenceCommitted === false &&
        requirement.metricSummaryAccepted === undefined &&
        requirement.rollbackVerified === undefined,
    ),
    true,
  );

  const stagingTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w3-04-staging-load-review-intake-report.json",
  );
  assert.ok(stagingTemplate);
  assert.equal(stagingTemplate.skeleton.rawMetricsCommitted, false);
  assert.equal(stagingTemplate.skeleton.rawEvidenceCommitted, false);
  assert.equal(Array.isArray(stagingTemplate.skeleton.requirements), true);
  assert.equal(stagingTemplate.skeleton.requirements.length, 7);
  assert.equal(
    stagingTemplate.skeleton.requirements.every(
      (requirement) =>
        requirement.redactionVerified === "<true|false>" &&
        requirement.metricSummaryAccepted === "<true|false>" &&
        requirement.rollbackVerified === "<true|false>" &&
        requirement.rawMetricsCommitted === false &&
        requirement.rawEvidenceCommitted === false,
    ),
    true,
  );

  const platformSkeletonTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w4-02-platform-evidence-review-intake-report.json",
  );
  assert.ok(platformSkeletonTemplate);
  assert.equal(platformSkeletonTemplate.skeleton.rawEvidenceCommitted, false);
  assert.equal(Array.isArray(platformSkeletonTemplate.skeleton.flows), true);
  assert.deepEqual(
    platformSkeletonTemplate.skeleton.flows.map((flow) => flow.flowId),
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
    platformSkeletonTemplate.skeleton.flows.map((flow) => flow.remoteSwitch),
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
    platformSkeletonTemplate.skeleton.flows.every(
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

  for (const command of validateCommands) {
    assert.equal(
      pack.templates.some((template) => template.commands.includes(command)),
      true,
      `missing template for validate command: ${command}`,
    );
  }

  for (const template of pack.templates) {
    assert.equal(template.templateOnly, true);
    assert.equal(template.rawEvidenceCommitted, false);
    assert.equal(typeof template.reportPath, "string");
    assert.equal(typeof template.outputPath, "string");
    assert.equal(template.commands.length > 0, true);
    assert.equal(template.itemIds.length > 0, true);
    assert.equal(template.owners.length > 0, true);
    assert.equal(typeof template.skeleton.version, "string");
    assert.equal(template.skeleton.templateOnly, true);
    assert.equal(template.skeleton.rawEvidenceCommitted, false);
    assert.equal(template.skeleton.status, "draft_template_not_evidence");
    assert.equal(template.skeletonValidation.isEvidence, false);
    assert.equal(template.skeletonValidation.canUpdateTarget, false);
    assert.equal(typeof template.skeletonValidation.validatorContractPath, "string");
    assert.equal(
      template.skeletonValidation.validatorContractPath,
      template.contractPath,
    );
    assert.equal(
      template.operatorWarnings.includes(
        "Do not submit this skeleton as an accepted review without replacing placeholders with real redacted owner evidence.",
      ),
      true,
    );

    const validator = validatorsByContractPath[template.contractPath];
    assert.ok(validator, `missing validator for ${template.contractPath}`);

    const contract = JSON.parse(
      await readFile(path.join(repoRoot, template.contractPath), "utf8"),
    );
    const validationResult = validator.validate({
      skeleton: template.skeleton,
      reportPath: template.reportPath,
      contract,
    });

    assert.equal(
      validationResult.status,
      template.skeletonValidation.expectedStatus,
      `${template.reportPath} skeleton should be rejected by its intake`,
    );
    assert.equal(validationResult[validator.canUpdateField], false);
  }

  const downgradeTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w4-02-release-owner-downgrade-intake-report.json",
  );
  assert.ok(downgradeTemplate);
  assert.equal(
    downgradeTemplate.contractPath,
    "ops/release/w4-02-release-owner-downgrade-intake-contract.json",
  );
  assert.equal(
    downgradeTemplate.skeleton.targetDowngrades.length,
    17,
  );
  assert.equal(
    downgradeTemplate.skeleton.targetDowngrades.every(
      (target) => target.decision === "<downgrade_accepted|downgrade_rejected>",
    ),
    true,
  );
  assert.equal(downgradeTemplate.requiresPrivateInput, true);
  assert.equal(
    downgradeTemplate.privateInputBoundary.requiredSource,
    "private M17 mapping source outside the repository",
  );
  assert.equal(downgradeTemplate.skeleton.privateInputBoundary, undefined);
  assert.equal(
    /private mapping table|phone number/i.test(JSON.stringify(downgradeTemplate.skeleton)),
    false,
  );
  const downgradeContract = JSON.parse(
    await readFile(path.join(repoRoot, downgradeTemplate.contractPath), "utf8"),
  );
  const downgradeValidation = validateW402ReleaseOwnerDowngradeReview({
    review: downgradeTemplate.skeleton,
    reviewPath: downgradeTemplate.reportPath,
    contract: downgradeContract,
  });
  assert.equal(downgradeValidation.status, "blocked_unsafe_downgrade_record");
  assert.equal(
    downgradeValidation.blockingReasons.includes(
      "review contains raw evidence, private identifiers, credentials, or banned compliance terms",
    ),
    false,
  );
  assert.equal(
    downgradeTemplate.operatorWarnings.includes(
      "M17 mapping review uses a private source outside the repository; record only redacted evidence ids and owner conclusions.",
    ),
    true,
  );

  const platformTemplate = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/release/w4-02-platform-evidence-review-intake-report.json",
  );
  assert.ok(platformTemplate);
  assert.equal(
    platformTemplate.contractPath,
    "ops/release/w4-02-platform-evidence-review-intake-contract.json",
  );
  assert.equal(platformTemplate.skeleton.flows.length, 6);
  assert.equal(
    platformTemplate.skeleton.flows.every(
      (flow) => Array.isArray(flow.evidenceRefs) && flow.evidenceRefs.length > 0,
    ),
    true,
  );

  const m17Template = pack.templates.find(
    (template) =>
      template.reportPath ===
      "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
  );
  assert.ok(m17Template);
  assert.equal(
    m17Template.contractPath,
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
  );
  assert.deepEqual(m17Template.skeleton.reviewIds, [
    "FEISHU-M17-MAP-001",
    "FEISHU-M17-OPS-001",
    "FEISHU-M17-EVIDENCE-001",
  ]);
  assert.equal(m17Template.skeleton.rawContactCommitted, false);
  assert.equal(m17Template.skeleton.rawFeishuUrlCommitted, false);
  assert.equal(m17Template.skeleton.reviews, undefined);
  assert.equal(m17Template.skeleton.mappingReview.totalRows, 20);
  assert.equal(m17Template.skeleton.mappingReview.mappedRows, 20);
  assert.deepEqual(m17Template.skeleton.mappingReview.missingAnonymousIds, []);
  assert.deepEqual(
    m17Template.skeleton.mappingReview.rows.map((row) => row.anonymousId),
    Array.from({ length: 20 }, (_, index) =>
      `U${String(index + 1).padStart(3, "0")}`,
    ),
  );
  assert.equal(
    m17Template.skeleton.mappingReview.rows.every(
      (row) =>
        row.privateMappingPresent === "<true|false>" &&
        row.rawContactCommitted === false,
    ),
    true,
  );
  assert.equal(m17Template.skeleton.mappingReview.realContactFieldsCommitted, false);
  assert.equal(m17Template.skeleton.mappingReview.permissionScopeAccepted, "<true|false>");
  assert.equal(m17Template.skeleton.mappingReview.ownerConclusion, "<accepted|needs_followup>");
  assert.equal(m17Template.skeleton.opsRecordSmoke.privateTableLinked, "<true|false>");
  assert.equal(m17Template.skeleton.opsRecordSmoke.feedbackRecordLinked, "<true|false>");
  assert.equal(m17Template.skeleton.opsRecordSmoke.evidenceDirectoryLinked, "<true|false>");
  assert.equal(m17Template.skeleton.opsRecordSmoke.publicEvidenceIdLinked, "<true|false>");
  assert.equal(m17Template.skeleton.opsRecordSmoke.redactionVerified, "<true|false>");
  assert.equal(m17Template.skeleton.opsRecordSmoke.ownerConclusion, "<accepted|needs_followup>");
  assert.equal(m17Template.skeleton.evidenceDirectoryReview.permissionReviewed, "<true|false>");
  assert.equal(m17Template.skeleton.evidenceDirectoryReview.redactionPolicyAccepted, "<true|false>");
  assert.equal(m17Template.skeleton.evidenceDirectoryReview.withdrawalProcessAccepted, "<true|false>");
  assert.equal(m17Template.skeleton.evidenceDirectoryReview.rawMediaCommitted, false);
  assert.equal(m17Template.skeleton.evidenceDirectoryReview.ownerConclusion, "<accepted|needs_followup>");
  assert.equal(
    m17Template.skeleton.dryRunDecision.status,
    "<conditional_go_to_10_20_after_mapping_review|blocked>",
  );
  assert.equal(m17Template.skeleton.dryRunDecision.inviteScope, "U001-U020");
  assert.equal(m17Template.skeleton.dryRunDecision.noGoToFullGray, "<true|false>");
  assert.equal(m17Template.skeleton.dryRunDecision.ownerConclusion, "<accepted|needs_followup>");
  assert.equal(m17Template.requiredIds.length, 3);
  assert.equal(m17Template.requiresPrivateInput, true);
  assert.equal(
    m17Template.privateInputBoundary.requiredSource,
    "private M17 mapping source outside the repository",
  );
  assert.deepEqual(m17Template.privateInputBoundary.allowedRecordOnly, [
    "evidence id",
    "owner conclusion",
    "risk status",
    "linked gate id",
    "gate status",
  ]);
  assert.deepEqual(m17Template.privateInputBoundary.doNotRecord, [
    "phone number",
    "private mapping table",
  ]);
  assert.deepEqual(
    m17Template.skeleton.privateInputBoundary,
    m17Template.privateInputBoundary,
  );
  assert.equal(
    m17Template.operatorWarnings.includes(
      "M17 mapping review uses a private source outside the repository; record only redacted evidence ids and owner conclusions.",
    ),
    true,
  );

  const serialized = JSON.stringify(pack);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|openid|unionid/i.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("W4-02 owner review template pack passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
