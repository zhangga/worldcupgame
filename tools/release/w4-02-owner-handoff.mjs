#!/usr/bin/env node

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const HANDOFF_PATH = "ops/release/w4-02-owner-handoff.json";
const READINESS_SUMMARY_PATH = "ops/release/w4-02-readiness-summary.json";
const RC_CHECKLIST_PATH = "ops/release/w4-02-rc-checklist.json";
const PLATFORM_INDEX_PATH = "ops/release/w4-02-platform-evidence-index.json";
const SUBMISSION_READINESS_INDEX_PATH =
  "ops/release/v1-launch-submission-readiness-index.json";
const CLOSURE_READINESS_INDEX_PATH =
  "ops/release/v1-launch-closure-readiness-index.json";
const RELEASE_SAFETY_SCAN_PATH =
  "ops/release/v1-launch-release-safety-scan.json";
const BLOCKING_INPUT_REQUEST_PACK_PATH =
  "ops/release/v1-launch-blocking-input-request-pack.json";
const REVIEW_WINDOW_CURRENTNESS_PATH =
  "ops/release/v1-launch-review-window-currentness.json";
const REVIEW_WINDOW_CHECK_AT = "2026-05-20T21:00:00+08:00";

const GLOBAL_DO_NOT_RECORD = [
  "raw evidence file",
  "raw screenshot or recording",
  "private contact fields",
  "credential values",
  "database export",
  "raw platform payload",
];

const PLATFORM_EVIDENCE_REVIEW_COMMAND =
  "node tools/release/w4-02-platform-evidence-review-intake.mjs --validate ops/release/w4-02-platform-evidence-review-intake-report.json --output ops/release/w4-02-platform-evidence-review-intake-result.json";
const RELEASE_OWNER_DOWNGRADE_REVIEW_COMMAND =
  "node tools/release/w4-02-release-owner-downgrade-intake.mjs --validate ops/release/w4-02-release-owner-downgrade-intake-report.json --output ops/release/w4-02-release-owner-downgrade-intake-result.json";
const W0_EXTERNAL_READINESS_CURRENTNESS_COMMAND =
  "node tools/release/w0-external-readiness-currentness.mjs --print";
const W0_EXTERNAL_READINESS_PROBE_COMMAND =
  "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print";
const W0_EXTERNAL_SUBMISSION_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-w0-external-submission-integrity.mjs --print";
const GUI_EVIDENCE_PREFLIGHT_COMMAND =
  "node tools/release/v1-launch-gui-evidence-preflight.mjs --print";
const GUI_SUBMISSION_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-gui-submission-integrity.mjs --print";
const OPS_SUBMISSION_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-ops-submission-integrity.mjs --print";
const OPS_DECISION_SUBMISSION_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-ops-decision-submission-integrity.mjs --print";
const SUBMISSION_READINESS_INDEX_COMMAND =
  "node tools/release/v1-launch-submission-readiness-index.mjs --print";
const CLOSURE_READINESS_INDEX_COMMAND =
  "node tools/release/v1-launch-closure-readiness-index.mjs --print";
const RELEASE_SAFETY_SCAN_COMMAND =
  "node tools/release/v1-launch-release-safety-scan.mjs --print";
const BLOCKING_INPUT_REQUEST_PACK_COMMAND =
  "node tools/release/v1-launch-blocking-input-request-pack.mjs --print";
const GUI_HANDOFF_OUTPUT_REFS = [
  "ops/release/v1-launch-gui-evidence-preflight.json",
  "ops/release/v1-launch-gui-submission-integrity.json",
];
const W0_EXTERNAL_HANDOFF_OUTPUT_REFS = [
  "ops/release/v1-launch-w0-external-submission-integrity.json",
];
const OPS_SUBMISSION_INTEGRITY_OUTPUT_REFS = [
  "ops/release/v1-launch-ops-submission-integrity.json",
];
const OPS_DECISION_SUBMISSION_INTEGRITY_OUTPUT_REFS = [
  "ops/release/v1-launch-ops-decision-submission-integrity.json",
];
const OPS_SUBMISSION_INTEGRITY_ITEM_IDS = new Set([
  "telemetry_live",
  "staging_load_test",
  "poster_share",
  "cocos_wdt_rc_flow",
  "poster_save_share",
  "group_code2session_decrypt",
  "pk_opponent_gui",
  "ad_complete_watch",
  "leaderboard_recalculate",
]);
const RELEASE_OWNER_DOWNGRADE_OUTPUT_REFS = [
  "ops/release/w4-02-release-owner-downgrade-intake-contract.json",
  "ops/release/w4-02-release-owner-downgrade-intake-result.json",
];

const COMMANDS_BY_ID = {
  cloudbase_live_smoke: [
    "node tools/release/w0-external-readiness-snapshot.test.mjs",
    W0_EXTERNAL_READINESS_CURRENTNESS_COMMAND,
    W0_EXTERNAL_READINESS_PROBE_COMMAND,
    "TCB_ENV=<dev-or-staging> node tools/seed/w0-01-cloudbase-live-smoke-suite.mjs --output ops/release/w0-01-cloudbase-live-smoke-report.<env>.json",
    "node tools/release/w0-01-live-smoke-report-intake.mjs --validate ops/release/w0-01-cloudbase-live-smoke-report.<env>.json --output ops/release/w0-01-live-smoke-report-intake-result.<env>.json",
    "node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json",
    W0_EXTERNAL_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w0-01-cloudbase-live-evidence-index.test.mjs",
  ],
  data_source_live_sample: [
    "node tools/release/w0-external-readiness-snapshot.test.mjs",
    W0_EXTERNAL_READINESS_CURRENTNESS_COMMAND,
    W0_EXTERNAL_READINESS_PROBE_COMMAND,
    "node tools/seed/w0-02-live-sample.mjs --output ops/data-source/w0-02-live-sample-report.json",
    "node tools/release/w0-02-live-sample-report-intake.mjs --validate ops/data-source/w0-02-live-sample-report.json --output ops/data-source/w0-02-live-sample-report-intake-result.json",
    "node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json",
    W0_EXTERNAL_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w0-02-data-source-live-evidence-index.test.mjs",
  ],
  cocos_wdt_manual: [
    GUI_EVIDENCE_PREFLIGHT_COMMAND,
    "manual: capture Cocos Preview and WDT 720x1280 Wave 1 core-flow evidence ids",
    "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json",
    GUI_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w1-core-flow-gui-evidence-index.test.mjs",
  ],
  ux_game_feel_review: [
    GUI_EVIDENCE_PREFLIGHT_COMMAND,
    "manual: capture Player Home game-feel Cocos Preview and WDT 720x1280 evidence ids",
    "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
    GUI_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/ux-game-feel-evidence-index.test.mjs",
  ],
  telemetry_live: [
    "manual: run live telemetry persistence, TTL, export, WDT visibility and privacy checks",
    "node tools/release/w3-02-telemetry-live-review-intake.mjs --validate ops/release/w3-02-telemetry-live-review-intake-report.json --output ops/release/w3-02-telemetry-live-review-intake-result.json",
    OPS_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w3-02-telemetry-live-evidence-index.test.mjs",
  ],
  staging_load_test: [
    "manual: run owner-approved staging hot-match load test after W0-01 live smoke passes",
    "node tools/release/w3-04-staging-load-review-intake.mjs --validate ops/release/w3-04-staging-load-review-intake-report.json --output ops/release/w3-04-staging-load-review-intake-result.json",
    OPS_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w3-04-staging-load-evidence-index.test.mjs",
  ],
  poster_share: [
    "manual: capture WDT or real-device poster save/share evidence ids with poster.enabled=true",
    PLATFORM_EVIDENCE_REVIEW_COMMAND,
    OPS_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w4-02-platform-evidence-index.test.mjs",
  ],
  cocos_wdt_rc_flow: [
    "manual: mirror accepted Wave 1 Cocos/WDT RC evidence in the platform evidence index",
    PLATFORM_EVIDENCE_REVIEW_COMMAND,
    OPS_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w4-02-platform-evidence-index.test.mjs",
  ],
  poster_save_share: [
    "manual: trigger save album and shareAppMessage in WDT or real device with poster.enabled=true",
    PLATFORM_EVIDENCE_REVIEW_COMMAND,
    OPS_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w4-02-platform-evidence-index.test.mjs",
  ],
  group_code2session_decrypt: [
    "manual: run WDT or real-device group share with groupShare.enabled=true and record sanitized code2Session/decrypt request ids",
    PLATFORM_EVIDENCE_REVIEW_COMMAND,
    OPS_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w4-02-platform-evidence-index.test.mjs",
  ],
  pk_opponent_gui: [
    "manual: capture PK opponent GUI and battle report evidence ids with pk.enabled=true",
    "node tools/release/w2-03-pk-gui-review-intake.mjs --validate ops/release/w2-03-pk-gui-review-intake-report.json --output ops/release/w2-03-pk-gui-review-intake-result.json",
    PLATFORM_EVIDENCE_REVIEW_COMMAND,
    OPS_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w2-03-pk-gui-evidence-index.test.mjs",
  ],
  ad_complete_watch: [
    "manual: verify rewarded video complete-watch callback and server double reward with ad.enabled=true",
    PLATFORM_EVIDENCE_REVIEW_COMMAND,
    OPS_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w4-02-platform-evidence-index.test.mjs",
  ],
  leaderboard_recalculate: [
    "manual: verify cached leaderboard recalculation and remote disable with leaderboard.enabled=true",
    PLATFORM_EVIDENCE_REVIEW_COMMAND,
    OPS_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/w4-02-platform-evidence-index.test.mjs",
  ],
  m17_mapping_review: [
    "manual: review private M17 mapping source outside the repository and confirm U001-U020 20/20 rows",
    "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    OPS_DECISION_SUBMISSION_INTEGRITY_COMMAND,
    "node tools/release/m17-dryrun-readiness-guard.mjs",
  ],
};

function readJson(repoRoot, relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

function unique(items) {
  return items.filter(
    (item, index) => typeof item === "string" && item.length > 0 && items.indexOf(item) === index,
  );
}

function mapById(items) {
  return new Map(items.map((item) => [item.id, item]));
}

function requiresReleaseOwnerDowngradeIntake(queueItem) {
  return (
    queueItem.requiredForProduction === true &&
    typeof queueItem.action === "string" &&
    queueItem.action.includes("record_owner_downgrade")
  );
}

function primaryCommandsForItem(queueItem) {
  return COMMANDS_BY_ID[queueItem.id] || [];
}

function downgradeCommandsForItem(queueItem) {
  if (!requiresReleaseOwnerDowngradeIntake(queueItem)) {
    return [];
  }

  return [
    RELEASE_OWNER_DOWNGRADE_REVIEW_COMMAND,
    OPS_DECISION_SUBMISSION_INTEGRITY_COMMAND,
  ];
}

function commandsForItem(queueItem) {
  return unique([
    ...primaryCommandsForItem(queueItem),
    ...downgradeCommandsForItem(queueItem),
  ]);
}

function primaryOutputRefsForItem(playbook, queueItem) {
  const guiOutputRefs =
    queueItem.id === "cocos_wdt_manual" || queueItem.id === "ux_game_feel_review"
      ? GUI_HANDOFF_OUTPUT_REFS
      : [];
  const w0ExternalOutputRefs =
    queueItem.id === "cloudbase_live_smoke" ||
    queueItem.id === "data_source_live_sample"
      ? W0_EXTERNAL_HANDOFF_OUTPUT_REFS
      : [];
  const opsSubmissionOutputRefs = OPS_SUBMISSION_INTEGRITY_ITEM_IDS.has(
    queueItem.id,
  )
    ? OPS_SUBMISSION_INTEGRITY_OUTPUT_REFS
    : [];
  const opsDecisionSubmissionOutputRefs =
    queueItem.id === "m17_mapping_review"
      ? OPS_DECISION_SUBMISSION_INTEGRITY_OUTPUT_REFS
      : [];
  const outputRefs = [
    ...(playbook.outputRefs || []),
    ...guiOutputRefs,
    ...w0ExternalOutputRefs,
    ...opsSubmissionOutputRefs,
    ...opsDecisionSubmissionOutputRefs,
  ];

  return unique(outputRefs);
}

function downgradeOutputRefsForItem(queueItem) {
  if (!requiresReleaseOwnerDowngradeIntake(queueItem)) {
    return [];
  }

  return unique([
    ...RELEASE_OWNER_DOWNGRADE_OUTPUT_REFS,
    ...OPS_DECISION_SUBMISSION_INTEGRITY_OUTPUT_REFS,
  ]);
}

function outputRefsForItem(playbook, queueItem) {
  return unique([
    ...primaryOutputRefsForItem(playbook, queueItem),
    ...downgradeOutputRefsForItem(queueItem),
  ]);
}

function metadataFromSummary(readinessSummary) {
  const metadata = new Map();

  for (const blocker of readinessSummary.productionBlockers) {
    metadata.set(blocker.id, {
      sourceType: "rc_gate",
      sourcePath: RC_CHECKLIST_PATH,
      sourceRefs: blocker.evidenceIndexes || [],
      degradation: blocker.degradation || "",
    });
  }

  for (const flow of [
    ...readinessSummary.requiredPlatformFlowBlockers,
    ...readinessSummary.grayOnlySwitches,
  ]) {
    metadata.set(flow.id, {
      sourceType: "platform_flow",
      sourcePath: PLATFORM_INDEX_PATH,
      sourceRefs: [flow.evidenceIndex || PLATFORM_INDEX_PATH],
      degradation: flow.degradation || "",
    });
  }

  for (const item of readinessSummary.parallelOpsReviewQueue || []) {
    metadata.set(item.id, {
      sourceType: "ops_track",
      sourcePath: RC_CHECKLIST_PATH,
      sourceRefs: item.sourceRefs || [],
      degradation: item.degradation || "",
    });
  }

  return metadata;
}

function buildItem({ queueItem, source, playbook, metadata }) {
  const primaryCommands = primaryCommandsForItem(queueItem);
  const downgradeCommands = downgradeCommandsForItem(queueItem);
  const primaryOutputRefs = primaryOutputRefsForItem(playbook, queueItem);
  const downgradeOutputRefs = downgradeOutputRefsForItem(queueItem);
  const item = {
    id: queueItem.id,
    name: source.name || source.title || queueItem.id,
    owner: queueItem.owner,
    status: queueItem.status,
    sourceType: metadata.sourceType,
    sourcePath: metadata.sourcePath,
    requiredForProduction: queueItem.requiredForProduction === true,
    action: queueItem.action,
    primaryCommands,
    downgradeCommands,
    commands: unique([...primaryCommands, ...downgradeCommands]),
    sourceRefs: metadata.sourceRefs,
    primaryOutputRefs,
    downgradeOutputRefs,
    outputRefs: unique([...primaryOutputRefs, ...downgradeOutputRefs]),
    operatorSteps: playbook.operatorSteps || [],
    allowedRecordOnly: playbook.recordOnly || [],
    doNotRecord: unique([...GLOBAL_DO_NOT_RECORD, ...(playbook.doNotRecord || [])]),
    fallbackDecision: playbook.fallbackDecision || metadata.degradation,
    degradation: metadata.degradation,
  };

  if (queueItem.remoteSwitch) {
    item.remoteSwitch = queueItem.remoteSwitch;
  }

  if (queueItem.sourceRiskId) {
    item.sourceRiskId = queueItem.sourceRiskId;
  }

  return item;
}

function groupByOwner(items) {
  const groups = new Map();

  for (const item of items) {
    if (!groups.has(item.owner)) {
      groups.set(item.owner, []);
    }

    groups.get(item.owner).push(item);
  }

  return [...groups.entries()].map(([owner, ownerItems]) => ({
    owner,
    itemCount: ownerItems.length,
    requiredForProductionCount: ownerItems.filter(
      (item) => item.requiredForProduction === true,
    ).length,
    statuses: countStatuses(ownerItems),
    items: ownerItems,
  }));
}

function countStatuses(items) {
  return items.reduce(
    (counts, item) => {
      counts[item.status] = (counts[item.status] || 0) + 1;
      return counts;
    },
    {
      blocked: 0,
      needs_review: 0,
      pass_local: 0,
    },
  );
}

function buildSubmissionReadinessCheckpoint(submissionReadinessIndex) {
  const summary = submissionReadinessIndex.summary || {};

  return {
    sourcePath: SUBMISSION_READINESS_INDEX_PATH,
    owner: submissionReadinessIndex.owner || "release owner",
    status: submissionReadinessIndex.status,
    nextCommand: SUBMISSION_READINESS_INDEX_COMMAND,
    policy: {
      doesNotCloseRequirements:
        submissionReadinessIndex.policy?.doesNotCloseRequirements === true,
      canApplyAutomatically:
        submissionReadinessIndex.policy?.canApplyAutomatically === true,
      stillNoGo: summary.stillNoGo === true,
    },
    summary: {
      guardCount: summary.guardCount,
      submissionCount: summary.submissionCount,
      missingReportCount: summary.missingReportCount,
      missingResultCount: summary.missingResultCount,
      resultMismatchCount: summary.resultMismatchCount,
      unsafeReportCount: summary.unsafeReportCount,
      acceptedSubmissionCount: summary.acceptedSubmissionCount,
      blockedRequirementIds: summary.blockedRequirementIds || [],
      blockedGuardIds: summary.blockedGuardIds || [],
      canProceedToAllClosureReadiness:
        summary.canProceedToAllClosureReadiness === true,
      canProceedToEvidenceIndexWriteback:
        summary.canProceedToEvidenceIndexWriteback === true,
    },
    ...(submissionReadinessIndex.releasePreflightGuards
      ? {
          releasePreflightGuards:
            submissionReadinessIndex.releasePreflightGuards,
        }
      : {}),
  };
}

function buildClosureReadinessCheckpoint(closureReadinessIndex) {
  const summary = closureReadinessIndex.summary || {};

  return {
    sourcePath: CLOSURE_READINESS_INDEX_PATH,
    owner: closureReadinessIndex.owner || "release owner",
    status: closureReadinessIndex.status,
    nextCommand: CLOSURE_READINESS_INDEX_COMMAND,
    policy: {
      doesNotCloseRequirements:
        closureReadinessIndex.policy?.doesNotCloseRequirements === true,
      canApplyAutomatically:
        closureReadinessIndex.policy?.canApplyAutomatically === true,
      stillNoGo: summary.stillNoGo === true,
    },
    summary: {
      guardCount: summary.guardCount,
      requirementCount: summary.requirementCount,
      missingClosureResultCount: summary.missingClosureResultCount,
      blockedReasonCount: summary.blockedReasonCount,
      acceptedRequirementCount: summary.acceptedRequirementCount,
      candidateEvidenceUpdateCount: summary.candidateEvidenceUpdateCount,
      candidateDryRunReportUpdateCount:
        summary.candidateDryRunReportUpdateCount,
      blockedRequirementIds: summary.blockedRequirementIds || [],
      blockedGuardIds: summary.blockedGuardIds || [],
      canProceedToAllEvidenceIndexWriteback:
        summary.canProceedToAllEvidenceIndexWriteback === true,
      canProceedToM17DryRunWriteback:
        summary.canProceedToM17DryRunWriteback === true,
      canProceedToAllClosureWriteback:
        summary.canProceedToAllClosureWriteback === true,
    },
    ...(closureReadinessIndex.releasePreflightGuards
      ? {
          releasePreflightGuards:
            closureReadinessIndex.releasePreflightGuards,
        }
      : {}),
  };
}

function buildReleaseSafetyScanCheckpoint(releaseSafetyScan) {
  const summary = releaseSafetyScan.summary || {};

  return {
    sourcePath: RELEASE_SAFETY_SCAN_PATH,
    owner: "release owner",
    status: releaseSafetyScan.status,
    nextCommand: RELEASE_SAFETY_SCAN_COMMAND,
    policy: {
      scansJsonArtifactsOnly:
        releaseSafetyScan.policy?.scansJsonArtifactsOnly === true,
      scansRawEvidenceFiles:
        releaseSafetyScan.policy?.scansRawEvidenceFiles === true,
      scansPlaytestMarkdown:
        releaseSafetyScan.policy?.scansPlaytestMarkdown === true,
      scansReleaseMarkdownDocs:
        releaseSafetyScan.policy?.scansReleaseMarkdownDocs === true,
      scansLongRunHarness:
        releaseSafetyScan.policy?.scansLongRunHarness === true,
      scansDataSourceReports:
        releaseSafetyScan.policy?.scansDataSourceReports === true,
      scansCocosProfileJson:
        releaseSafetyScan.policy?.scansCocosProfileJson === true,
      scansCocosAssetJson:
        releaseSafetyScan.policy?.scansCocosAssetJson === true,
      scansClientRuntimeTypeScript:
        releaseSafetyScan.policy?.scansClientRuntimeTypeScript === true,
      scansCloudBaseRuntimeJavaScript:
        releaseSafetyScan.policy?.scansCloudBaseRuntimeJavaScript === true,
      scansSharedPackageTypeScript:
        releaseSafetyScan.policy?.scansSharedPackageTypeScript === true,
      scansToolSupportRuntimeMjs:
        releaseSafetyScan.policy?.scansToolSupportRuntimeMjs === true,
      scansPosterPreviewHtml:
        releaseSafetyScan.policy?.scansPosterPreviewHtml === true,
      scansReleaseToolingRuntimeMjs:
        releaseSafetyScan.policy?.scansReleaseToolingRuntimeMjs === true,
      generatedReportsAreNotEvidence:
        releaseSafetyScan.policy?.generatedReportsAreNotEvidence === true,
      doesNotCloseRequirements:
        releaseSafetyScan.policy?.doesNotCloseRequirements === true,
      rawEvidenceCommitted:
        releaseSafetyScan.policy?.rawEvidenceCommitted === true,
    },
    summary: {
      scannedArtifactCount: summary.scannedArtifactCount,
      requiredArtifactCount: summary.requiredArtifactCount,
      missingRequiredArtifactCount: summary.missingRequiredArtifactCount,
      violationCount: summary.violationCount,
      rawEvidencePathMatches: summary.rawEvidencePathMatches,
      credentialLeakMatches: summary.credentialLeakMatches,
      privateIdentityMatches: summary.privateIdentityMatches,
      officialOrGamblingMatches: summary.officialOrGamblingMatches,
      rawEvidenceFileCount: summary.rawEvidenceFileCount,
      scannedLaunchSupportJsonArtifactCount:
        summary.scannedLaunchSupportJsonArtifactCount,
      launchSupportJsonViolationCount: summary.launchSupportJsonViolationCount,
      scannedSourceConfigJsonArtifactCount:
        summary.scannedSourceConfigJsonArtifactCount,
      sourceConfigJsonViolationCount: summary.sourceConfigJsonViolationCount,
      scannedCocosProfileJsonArtifactCount:
        summary.scannedCocosProfileJsonArtifactCount,
      cocosProfileJsonViolationCount: summary.cocosProfileJsonViolationCount,
      scannedCocosAssetJsonArtifactCount:
        summary.scannedCocosAssetJsonArtifactCount,
      cocosAssetJsonViolationCount: summary.cocosAssetJsonViolationCount,
      scannedClientRuntimeTypeScriptArtifactCount:
        summary.scannedClientRuntimeTypeScriptArtifactCount,
      clientRuntimeTypeScriptViolationCount:
        summary.clientRuntimeTypeScriptViolationCount,
      scannedCloudBaseRuntimeJavaScriptArtifactCount:
        summary.scannedCloudBaseRuntimeJavaScriptArtifactCount,
      cloudBaseRuntimeJavaScriptViolationCount:
        summary.cloudBaseRuntimeJavaScriptViolationCount,
      scannedSharedPackageTypeScriptArtifactCount:
        summary.scannedSharedPackageTypeScriptArtifactCount,
      sharedPackageTypeScriptViolationCount:
        summary.sharedPackageTypeScriptViolationCount,
      scannedToolSupportRuntimeMjsArtifactCount:
        summary.scannedToolSupportRuntimeMjsArtifactCount,
      toolSupportRuntimeMjsViolationCount:
        summary.toolSupportRuntimeMjsViolationCount,
      scannedPosterPreviewHtmlArtifactCount:
        summary.scannedPosterPreviewHtmlArtifactCount,
      posterPreviewHtmlViolationCount:
        summary.posterPreviewHtmlViolationCount,
      scannedReleaseToolingRuntimeMjsArtifactCount:
        summary.scannedReleaseToolingRuntimeMjsArtifactCount,
      releaseToolingRuntimeMjsViolationCount:
        summary.releaseToolingRuntimeMjsViolationCount,
      scannedMarkdownArtifactCount: summary.scannedMarkdownArtifactCount,
      markdownViolationCount: summary.markdownViolationCount,
      scannedReleaseMarkdownArtifactCount:
        summary.scannedReleaseMarkdownArtifactCount,
      docMarkdownViolationCount: summary.docMarkdownViolationCount,
      scannedHarnessArtifactCount: summary.scannedHarnessArtifactCount,
      harnessViolationCount: summary.harnessViolationCount,
      scannedDataSourceArtifactCount: summary.scannedDataSourceArtifactCount,
      dataSourceViolationCount: summary.dataSourceViolationCount,
      stillNoGo: summary.stillNoGo === true,
    },
  };
}

function buildBlockingInputRequestsCheckpoint(
  blockingInputRequestPack,
  reviewWindowCurrentness,
) {
  const summary = blockingInputRequestPack.summary || {};
  const policy = blockingInputRequestPack.policy || {};
  const releaseOwnerDowngradeGuard = (blockingInputRequestPack.requests || [])
    .find((request) => request.requestId === "release_decision_guard")
    ?.releaseOwnerDowngradeGuard;

  return {
    sourcePath: BLOCKING_INPUT_REQUEST_PACK_PATH,
    owner: "release owner",
    status: blockingInputRequestPack.status,
    nextCommand: BLOCKING_INPUT_REQUEST_PACK_COMMAND,
    policy: {
      redactedRequestPackOnly: policy.redactedRequestPackOnly === true,
      rawEvidenceCommitted: policy.rawEvidenceCommitted === true,
      generatedReportsAreNotEvidence:
        policy.generatedReportsAreNotEvidence === true,
      doesNotCloseRequirements: policy.doesNotCloseRequirements === true,
      safeForOwnerDispatch: policy.safeForOwnerDispatch === true,
      noCredentialDoesNotMeanNoPrivateInput:
        policy.noCredentialDoesNotMeanNoPrivateInput === true ||
        summary.noCredentialDoesNotMeanNoPrivateInput === true,
      stillNoGo: summary.stillNoGo === true,
    },
    summary: {
      requestCount: summary.requestCount,
      ownerCount: summary.ownerCount,
      externalInputRequestCount: summary.externalInputRequestCount,
      manualEvidenceRequestCount: summary.manualEvidenceRequestCount,
      privateInputRequestCount: summary.privateInputRequestCount,
      dependencyWaitingRequestCount: summary.dependencyWaitingRequestCount,
      releaseDecisionRequestCount: summary.releaseDecisionRequestCount,
      readyWithoutPrivateInputRequestIds:
        summary.readyWithoutPrivateInputRequestIds || [],
      privateInputRequiredRequestIds:
        summary.privateInputRequiredRequestIds || [],
      blockedByExternalInputRequestIds:
        summary.blockedByExternalInputRequestIds || [],
      waitingOnDependencyRequestIds:
        summary.waitingOnDependencyRequestIds || [],
      allRequestsHaveOwnerDispatchCommand:
        summary.allRequestsHaveOwnerDispatchCommand === true,
      allRequestsHaveRecordBoundary:
        summary.allRequestsHaveRecordBoundary === true,
      allRequestsAreRedacted: summary.allRequestsAreRedacted === true,
      noCredentialDoesNotMeanNoPrivateInput:
        summary.noCredentialDoesNotMeanNoPrivateInput === true ||
        policy.noCredentialDoesNotMeanNoPrivateInput === true,
      stillNoGo: summary.stillNoGo === true,
    },
    reviewWindowCurrentness,
    ...(releaseOwnerDowngradeGuard ? { releaseOwnerDowngradeGuard } : {}),
  };
}

function nextDayOwnerReviewAt(checkedAt) {
  const checkedDate = new Date(checkedAt);
  checkedDate.setUTCDate(checkedDate.getUTCDate() + 1);

  return `${checkedDate.toISOString().slice(0, 10)}T18:00:00+08:00`;
}

function buildReviewWindowStalenessCheckpoint(readinessSummary) {
  const nextReviewAt = readinessSummary.releaseDecision?.nextReviewAt || "";
  const nextReviewElapsed =
    Date.parse(nextReviewAt) <= Date.parse(REVIEW_WINDOW_CHECK_AT);
  const recommendedNextReviewAt = nextReviewElapsed
    ? nextDayOwnerReviewAt(REVIEW_WINDOW_CHECK_AT)
    : nextReviewAt;

  return {
    sourcePath: READINESS_SUMMARY_PATH,
    owner: "release owner",
    checkedAt: REVIEW_WINDOW_CHECK_AT,
    nextReviewAt,
    status: nextReviewElapsed
      ? "elapsed_no_go_review_window"
      : "active_or_future_no_go_review_window",
    nextReviewElapsed,
    recommendedNextReviewAt,
    action: nextReviewElapsed
      ? "schedule_next_owner_review_slot"
      : "continue_scheduled_owner_review",
    keepsNoGo: true,
    nextAction: nextReviewElapsed
      ? `manual: schedule release owner no-go review at ${recommendedNextReviewAt} before go/no-go or downgrade decision`
      : "manual: continue the scheduled release owner no-go review before go/no-go or downgrade decision",
  };
}

function buildReviewWindowCurrentnessCheckpoint(currentness) {
  const summary = currentness.summary || {};
  const recommendedNextReviewAt = summary.recommendedNextReviewAt || "";

  return {
    sourcePath: REVIEW_WINDOW_CURRENTNESS_PATH,
    owner: "release owner",
    status: currentness.status || "missing",
    checkedAt: summary.checkedAt,
    priorRecommendedNextReviewAt: summary.priorRecommendedNextReviewAt,
    priorRecommendationElapsed: summary.priorRecommendationElapsed === true,
    recommendedNextReviewAt,
    keepsNoGo: summary.keepsNoGo === true,
    stillNoGo: summary.stillNoGo === true,
    nextAction: recommendedNextReviewAt
      ? `manual: schedule release owner no-go review at ${recommendedNextReviewAt} before go/no-go or downgrade decision`
      : "manual: rerun review-window currentness before go/no-go or downgrade decision",
  };
}

export function buildOwnerHandoff({ repoRoot = repoRootDefault } = {}) {
  const readinessSummary = readJson(repoRoot, READINESS_SUMMARY_PATH);
  const rcChecklist = readJson(repoRoot, RC_CHECKLIST_PATH);
  const platformIndex = readJson(repoRoot, PLATFORM_INDEX_PATH);
  const submissionReadinessIndex = readJson(
    repoRoot,
    SUBMISSION_READINESS_INDEX_PATH,
  );
  const closureReadinessIndex = readJson(
    repoRoot,
    CLOSURE_READINESS_INDEX_PATH,
  );
  const releaseSafetyScan = readJson(repoRoot, RELEASE_SAFETY_SCAN_PATH);
  const blockingInputRequestPack = readJson(
    repoRoot,
    BLOCKING_INPUT_REQUEST_PACK_PATH,
  );
  const reviewWindowCurrentness = readJson(
    repoRoot,
    REVIEW_WINDOW_CURRENTNESS_PATH,
  );
  const gatesById = mapById(rcChecklist.gates);
  const risksById = mapById(rcChecklist.riskLedger.openP1);
  const flowsById = mapById(platformIndex.flows);
  const summaryMetadataById = metadataFromSummary(readinessSummary);
  const reviewQueue = [
    ...readinessSummary.nextReviewQueue,
    ...(readinessSummary.parallelOpsReviewQueue || []),
  ];
  const handoffItems = reviewQueue.map((queueItem) => {
    const metadata = summaryMetadataById.get(queueItem.id);
    const source =
      metadata.sourceType === "rc_gate"
        ? gatesById.get(queueItem.id)
        : metadata.sourceType === "ops_track"
          ? risksById.get(queueItem.sourceRiskId)
          : flowsById.get(queueItem.id);
    const playbook =
      metadata.sourceType === "ops_track"
        ? source.resolutionPlaybook
        : source.collectionPlaybook;

    return buildItem({
      queueItem,
      source,
      playbook,
      metadata,
    });
  });
  const owners = groupByOwner(handoffItems);

  return {
    version: "w4-02-owner-handoff-20260520",
    project: readinessSummary.project,
    releaseDate: readinessSummary.releaseDate,
    updatedAt: "2026-05-20T09:00:00+08:00",
    policy: {
      redactedHandoffOnly: true,
      rawEvidenceCommitted: false,
      aggregateSubmissionReadinessOnly: true,
      aggregateClosureReadinessOnly: true,
      reviewWindowStalenessOnly: true,
      reviewWindowCurrentnessOnly: true,
      releaseSafetyScanOnly: true,
      sourceOfTruth: READINESS_SUMMARY_PATH,
      doNotRecord: GLOBAL_DO_NOT_RECORD,
    },
    releaseDecision: {
      status: readinessSummary.releaseDecision.status,
      reason: readinessSummary.releaseDecision.reason,
      lastScheduledReviewAt: readinessSummary.releaseDecision.lastScheduledReviewAt,
      nextReviewAt: readinessSummary.releaseDecision.nextReviewAt,
      rolloverStatus: readinessSummary.releaseDecision.rolloverStatus,
      source: READINESS_SUMMARY_PATH,
    },
    reviewWindowStaleness:
      buildReviewWindowStalenessCheckpoint(readinessSummary),
    reviewWindowCurrentness:
      buildReviewWindowCurrentnessCheckpoint(reviewWindowCurrentness),
    submissionReadiness: buildSubmissionReadinessCheckpoint(
      submissionReadinessIndex,
    ),
    closureReadiness: buildClosureReadinessCheckpoint(closureReadinessIndex),
    releaseSafetyScan: buildReleaseSafetyScanCheckpoint(releaseSafetyScan),
    blockingInputRequests: buildBlockingInputRequestsCheckpoint(
      blockingInputRequestPack,
      buildReviewWindowCurrentnessCheckpoint(reviewWindowCurrentness),
    ),
    counts: {
      owners: owners.length,
      handoffItems: handoffItems.length,
      requiredForProductionItems: handoffItems.filter(
        (item) => item.requiredForProduction === true,
      ).length,
      grayOnlyItems: handoffItems.filter(
        (item) => item.requiredForProduction !== true,
      ).length,
      parallelOpsItems: handoffItems.filter(
        (item) => item.sourceType === "ops_track",
      ).length,
    },
    handoffOrder: handoffItems.map((item) => item.id),
    ownerOrder: owners.map((owner) => owner.owner),
    owners,
    generatedFrom: [
      READINESS_SUMMARY_PATH,
      RC_CHECKLIST_PATH,
      PLATFORM_INDEX_PATH,
      SUBMISSION_READINESS_INDEX_PATH,
      CLOSURE_READINESS_INDEX_PATH,
      RELEASE_SAFETY_SCAN_PATH,
      BLOCKING_INPUT_REQUEST_PACK_PATH,
      REVIEW_WINDOW_CURRENTNESS_PATH,
    ],
  };
}

function writeHandoff(repoRoot, outputPath = HANDOFF_PATH) {
  const handoff = buildOwnerHandoff({ repoRoot });
  const absolutePath = path.join(repoRoot, outputPath);

  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, `${JSON.stringify(handoff, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : HANDOFF_PATH;

  writeHandoff(repoRootDefault, outputPath);
}
