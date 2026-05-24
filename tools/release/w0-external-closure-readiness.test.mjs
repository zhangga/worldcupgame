import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildW0ExternalClosureReadiness } from "./w0-external-closure-readiness.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const readinessPath = path.join(
  repoRoot,
  "ops/release/w0-external-closure-readiness.json",
);
const scriptPath = path.join(__dirname, "w0-external-closure-readiness.mjs");
const execFileAsync = promisify(execFile);

const CLOUDBASE_FLOW_IDS = [
  "index_manifest_deployment",
  "cloudbase_core_smoke",
  "idempotency_transactions",
  "remote_configs_live",
  "admin_settlement_ops_live",
  "auth_group_session_live",
  "poster_ad_leaderboard_live",
  "rollback_and_cleanup",
];
const DATA_SOURCE_FLOW_IDS = [
  "credential_readiness",
  "api_football_fixture_sample",
  "football_data_backup_sample",
  "cross_source_field_coverage",
  "manual_review_degradation",
  "quota_and_rate_limit_plan",
  "sanitized_report_storage",
];
const W0_EXTERNAL_CURRENTNESS_COMMAND =
  "node tools/release/w0-external-readiness-currentness.mjs --print";
const W0_EXTERNAL_CHECKED_PROBE_COMMAND =
  "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print";
const W0_EXTERNAL_LEGACY_PROBE_COMMAND =
  "node tools/release/w0-external-readiness-snapshot.mjs --print";

function reportFlowUpdate(flowId, reportPath) {
  return {
    flowId,
    status: "candidate_evidence_ready",
    requiredCommandIds: [],
    requiredProviders: [],
    requiredFields: [],
    candidateEvidenceRef: {
      id: path.basename(reportPath, ".json"),
      sourceType: "redacted_live_report",
      ref: reportPath,
      result: "sanitized report accepted for owner review",
    },
    outputRefs: ["ops/release/w0-external-closure-readiness.json"],
    recordOnly: ["evidence id", "owner conclusion"],
  };
}

function reviewIndexUpdate(targetId, evidenceIndexPath) {
  return {
    targetId,
    type: "external_live_flow",
    requiredForProduction: true,
    status: "candidate_evidence_ready",
    requiredEvidenceKeys: [`owner_conclusion_${targetId}`],
    candidateEvidenceRef: {
      id: `${targetId}-owner-review`,
      sourceType: "owner_signoff",
      ref: "redacted owner review report",
      result: "accepted for evidence index writeback",
    },
    outputRefs: [evidenceIndexPath],
    recordOnly: ["evidence id", "owner conclusion"],
  };
}

function acceptedCloudbaseReportResult(reportPath, environmentAlias) {
  return {
    version: "w0-01-live-smoke-report-intake-result-20260519",
    taskId: "W0-01",
    reportPath,
    reportVersion: "w0-01-cloudbase-live-smoke-report-20260518",
    status: "accepted_for_owner_review",
    canUpdateEvidenceIndex: true,
    environmentAlias,
    blockingReasons: [],
    flowUpdates: [
      "index_manifest_deployment",
      "cloudbase_core_smoke",
      "idempotency_transactions",
    ].map((flowId) => reportFlowUpdate(flowId, reportPath)),
  };
}

function acceptedCloudbaseReviewResult() {
  return {
    version: "w0-01-cloudbase-live-review-intake-result-20260519",
    taskId: "W0-01",
    reviewPath: "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    status: "accepted_for_owner_review",
    canUpdateEvidenceIndex: true,
    canCloseCloudBaseLiveGate: true,
    blockingReasons: [],
    indexUpdates: CLOUDBASE_FLOW_IDS.map((flowId) =>
      reviewIndexUpdate(
        flowId,
        "ops/release/w0-01-cloudbase-live-evidence-index.json",
      ),
    ),
  };
}

function acceptedDataSourceReportResult() {
  const reportPath = "ops/data-source/w0-02-live-sample-report.json";

  return {
    version: "w0-02-live-sample-report-intake-result-20260519",
    taskId: "W0-02",
    reportPath,
    reportVersion: "w0-02-live-sample-report-20260518",
    status: "accepted_for_owner_review",
    canUpdateEvidenceIndex: true,
    canCloseProductionGate: true,
    providerSummary: {
      sampledProviders: ["api_football", "football_data_org"],
      missingProviders: [],
      missingFields: [],
    },
    blockingReasons: [],
    flowUpdates: DATA_SOURCE_FLOW_IDS.map((flowId) =>
      reportFlowUpdate(flowId, reportPath),
    ),
  };
}

function acceptedDataSourceReviewResult() {
  return {
    version: "w0-02-data-source-live-review-intake-result-20260519",
    taskId: "W0-02",
    reviewPath: "ops/release/w0-02-data-source-live-review-intake-report.json",
    status: "accepted_for_owner_review",
    canUpdateEvidenceIndex: true,
    canCloseDataSourceLiveGate: true,
    providerSummary: {
      sampledProviders: ["api_football", "football_data_org"],
      missingProviders: [],
      missingFields: [],
    },
    blockingReasons: [],
    indexUpdates: DATA_SOURCE_FLOW_IDS.map((flowId) =>
      reviewIndexUpdate(
        flowId,
        "ops/release/w0-02-data-source-live-evidence-index.json",
      ),
    ),
  };
}

async function main() {
  const readiness = await buildW0ExternalClosureReadiness({ repoRoot });
  const persisted = JSON.parse(await readFile(readinessPath, "utf8"));

  assert.deepEqual(persisted, readiness);
  assert.equal(readiness.version, "w0-external-closure-readiness-20260520");
  assert.equal(readiness.project, "夏日足球杯");
  assert.equal(readiness.releaseDate, "2026-06-11");
  assert.equal(readiness.generatedAt, "2026-05-20T11:00:00.000+08:00");
  assert.equal(readiness.status, "blocked_missing_external_results");
  assert.equal(readiness.owner, "C/D");
  assert.equal(readiness.policy.redactedReadinessOnly, true);
  assert.equal(readiness.policy.rawEvidenceCommitted, false);
  assert.equal(readiness.policy.rawPayloadCommitted, false);
  assert.equal(readiness.policy.generatedReportsAreNotEvidence, true);
  assert.equal(readiness.policy.doesNotCloseRequirements, true);
  assert.equal(readiness.policy.stillNoGoUntilEvidenceIndexesUpdated, true);
  assert.deepEqual(readiness.generatedFrom, [
    "ops/release/w0-external-readiness-snapshot.json",
    "ops/release/w0-01-cloudbase-live-evidence-index.json",
    "ops/release/w0-02-data-source-live-evidence-index.json",
    "ops/release/w0-01-live-smoke-report-intake-result.dev.json",
    "ops/release/w0-01-live-smoke-report-intake-result.staging.json",
    "ops/release/w0-01-cloudbase-live-review-intake-result.json",
    "ops/data-source/w0-02-live-sample-report-intake-result.json",
    "ops/release/w0-02-data-source-live-review-intake-result.json",
  ]);
  assert.deepEqual(readiness.summary, {
    requirementCount: 2,
    missingResultCount: 5,
    acceptedRequirementCount: 0,
    reportCandidateUpdateCount: 0,
    reviewCandidateUpdateCount: 0,
    blockedRequirementIds: [
      "cloudbase_live_smoke",
      "data_source_live_sample",
    ],
    candidateRequirementIds: [],
    canUpdateEvidenceIndexes: false,
    canCloseExternalLiveRequirements: false,
    stillNoGo: true,
  });

  const cloudbase = readiness.requirements.find(
    (requirement) => requirement.requirementId === "cloudbase_live_smoke",
  );
  assert.equal(cloudbase.status, "blocked_missing_intake_results");
  assert.equal(cloudbase.evidenceIndex.currentStatus, "blocked_missing_live_run");
  assert.deepEqual(cloudbase.openFlowIds, CLOUDBASE_FLOW_IDS);
  assert.equal(cloudbase.reportResults.length, 2);
  assert.equal(
    cloudbase.reportResults.every((result) => result.resultExists === false),
    true,
  );
  assert.equal(cloudbase.reviewResult.resultExists, false);
  assert.equal(cloudbase.nextCommands.includes(W0_EXTERNAL_CURRENTNESS_COMMAND), true);
  assert.equal(cloudbase.nextCommands.includes(W0_EXTERNAL_CHECKED_PROBE_COMMAND), true);
  assert.equal(cloudbase.nextCommands.includes(W0_EXTERNAL_LEGACY_PROBE_COMMAND), false);
  assert.equal(
    cloudbase.nextCommands.indexOf(W0_EXTERNAL_CURRENTNESS_COMMAND) <
      cloudbase.nextCommands.indexOf(W0_EXTERNAL_CHECKED_PROBE_COMMAND),
    true,
  );
  assert.equal(cloudbase.nextCommands.some((command) => command.includes("TCB_ENV")), true);

  const dataSource = readiness.requirements.find(
    (requirement) => requirement.requirementId === "data_source_live_sample",
  );
  assert.equal(dataSource.status, "blocked_missing_intake_results");
  assert.equal(dataSource.evidenceIndex.currentStatus, "blocked_missing_live_sample");
  assert.deepEqual(dataSource.openFlowIds, DATA_SOURCE_FLOW_IDS);
  assert.equal(dataSource.reportResults.length, 1);
  assert.equal(dataSource.reportResults[0].resultExists, false);
  assert.equal(dataSource.reviewResult.resultExists, false);
  assert.equal(dataSource.nextCommands.includes(W0_EXTERNAL_CURRENTNESS_COMMAND), true);
  assert.equal(dataSource.nextCommands.includes(W0_EXTERNAL_CHECKED_PROBE_COMMAND), true);
  assert.equal(dataSource.nextCommands.includes(W0_EXTERNAL_LEGACY_PROBE_COMMAND), false);
  assert.equal(
    dataSource.nextCommands.indexOf(W0_EXTERNAL_CURRENTNESS_COMMAND) <
      dataSource.nextCommands.indexOf(W0_EXTERNAL_CHECKED_PROBE_COMMAND),
    true,
  );
  assert.equal(
    dataSource.nextCommands.some((command) =>
      command.includes("w0-02-live-sample.mjs"),
    ),
    true,
  );
  assert.equal(readiness.nextCommands.includes(W0_EXTERNAL_CURRENTNESS_COMMAND), true);
  assert.equal(readiness.nextCommands.includes(W0_EXTERNAL_CHECKED_PROBE_COMMAND), true);
  assert.equal(readiness.nextCommands.includes(W0_EXTERNAL_LEGACY_PROBE_COMMAND), false);

  const accepted = await buildW0ExternalClosureReadiness({
    repoRoot,
    resultOverrides: {
      cloudbase_live_smoke: {
        reportResults: [
          acceptedCloudbaseReportResult(
            "ops/release/w0-01-cloudbase-live-smoke-report.dev.json",
            "dev",
          ),
          acceptedCloudbaseReportResult(
            "ops/release/w0-01-cloudbase-live-smoke-report.staging.json",
            "staging",
          ),
        ],
        reviewResult: acceptedCloudbaseReviewResult(),
      },
      data_source_live_sample: {
        reportResults: [acceptedDataSourceReportResult()],
        reviewResult: acceptedDataSourceReviewResult(),
      },
    },
  });

  assert.equal(accepted.status, "candidate_external_results_ready");
  assert.equal(accepted.summary.missingResultCount, 0);
  assert.equal(accepted.summary.acceptedRequirementCount, 2);
  assert.equal(accepted.summary.reportCandidateUpdateCount, 13);
  assert.equal(accepted.summary.reviewCandidateUpdateCount, 15);
  assert.equal(accepted.summary.canUpdateEvidenceIndexes, true);
  assert.equal(accepted.summary.canCloseExternalLiveRequirements, false);
  assert.deepEqual(accepted.summary.candidateRequirementIds, [
    "cloudbase_live_smoke",
    "data_source_live_sample",
  ]);
  assert.equal(accepted.updatePlan.canApplyAutomatically, false);
  assert.equal(accepted.updatePlan.requiresOwnerIndexWriteback, true);
  assert.equal(accepted.updatePlan.updateGroups.length, 2);
  assert.equal(
    accepted.updatePlan.updateGroups.find(
      (group) => group.requirementId === "cloudbase_live_smoke",
    ).candidateUpdates.length,
    8,
  );
  assert.equal(
    accepted.updatePlan.updateGroups.find(
      (group) => group.requirementId === "data_source_live_sample",
    ).candidateUpdates.length,
    7,
  );

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), readiness);

  const serialized = JSON.stringify(readiness);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/sid=/.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);
  assert.equal(
    cloudbase.doNotRecord.includes("raw CloudBase payload"),
    true,
  );
  assert.equal(
    dataSource.doNotRecord.includes("raw provider payload"),
    true,
  );

  console.log("W0 external closure readiness passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
