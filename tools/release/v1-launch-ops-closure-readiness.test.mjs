import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchOpsClosureReadiness } from "./v1-launch-ops-closure-readiness.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const readinessPath = path.join(
  repoRoot,
  "ops/release/v1-launch-ops-closure-readiness.json",
);
const scriptPath = path.join(__dirname, "v1-launch-ops-closure-readiness.mjs");
const execFileAsync = promisify(execFile);

const TELEMETRY_REQUIREMENT_IDS = [
  "cloudbase_telemetry_persistence",
  "telemetry_ttl_retention",
  "telemetry_export_permission",
  "wdt_runtime_visibility",
  "privacy_redaction_live_sample",
];
const STAGING_REQUIREMENT_IDS = [
  "cloudbase_staging_environment",
  "unique_indexes_deployed",
  "transaction_retry_behavior",
  "duplicate_trigger_idempotency",
  "partial_failure_retry",
  "latency_error_budget",
  "rollback_plan",
];
const REQUIRED_PLATFORM_FLOW_IDS = [
  "cocos_wdt_rc_flow",
  "poster_save_share",
  "group_code2session_decrypt",
];
const PLATFORM_FLOW_IDS = [
  ...REQUIRED_PLATFORM_FLOW_IDS,
  "pk_opponent_gui",
  "ad_complete_watch",
  "leaderboard_recalculate",
];

function indexUpdate(targetId, evidenceIndexPath, type = "ops_live_requirement") {
  return {
    targetId,
    type,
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

function acceptedTelemetryResult() {
  return {
    version: "w3-02-telemetry-live-review-intake-result-20260519",
    taskId: "W3-02",
    reviewPath: "ops/release/w3-02-telemetry-live-review-intake-report.json",
    status: "accepted_for_owner_review",
    canUpdateEvidenceIndex: true,
    canCloseTelemetryLiveGate: true,
    blockingReasons: [],
    indexUpdates: TELEMETRY_REQUIREMENT_IDS.map((targetId) =>
      indexUpdate(
        targetId,
        "ops/release/w3-02-telemetry-live-evidence-index.json",
        "telemetry_live_requirement",
      ),
    ),
  };
}

function acceptedStagingResult() {
  return {
    version: "w3-04-staging-load-review-intake-result-20260519",
    taskId: "W3-04",
    reviewPath: "ops/release/w3-04-staging-load-review-intake-report.json",
    status: "accepted_for_owner_review",
    canUpdateEvidenceIndex: true,
    canCloseStagingLoadGate: true,
    blockingReasons: [],
    indexUpdates: STAGING_REQUIREMENT_IDS.map((targetId) =>
      indexUpdate(
        targetId,
        "ops/release/w3-04-staging-load-evidence-index.json",
        "staging_load_requirement",
      ),
    ),
  };
}

function acceptedPlatformResult() {
  return {
    version: "w4-02-platform-evidence-review-intake-result-20260519",
    taskId: "W4-02",
    reviewPath: "ops/release/w4-02-platform-evidence-review-intake-report.json",
    status: "accepted_partial_for_owner_review",
    canUpdateEvidenceIndex: true,
    canClosePlatformEvidenceGate: false,
    canCloseRequiredProductionFlows: true,
    blockingReasons: [],
    indexUpdates: PLATFORM_FLOW_IDS.map((targetId) =>
      indexUpdate(
        targetId,
        "ops/release/w4-02-platform-evidence-index.json",
        "platform_flow",
      ),
    ),
  };
}

async function main() {
  const readiness = await buildV1LaunchOpsClosureReadiness({ repoRoot });
  const persisted = JSON.parse(await readFile(readinessPath, "utf8"));

  assert.deepEqual(persisted, readiness);
  assert.equal(readiness.version, "v1-launch-ops-closure-readiness-20260520");
  assert.equal(readiness.project, "夏日足球杯");
  assert.equal(readiness.releaseDate, "2026-06-11");
  assert.equal(readiness.generatedAt, "2026-05-20T12:00:00.000+08:00");
  assert.equal(readiness.status, "blocked_missing_ops_results");
  assert.equal(readiness.owner, "观测负责人/压测负责人/社交传播负责人");
  assert.equal(readiness.policy.redactedReadinessOnly, true);
  assert.equal(readiness.policy.rawEvidenceCommitted, false);
  assert.equal(readiness.policy.rawPayloadCommitted, false);
  assert.equal(readiness.policy.rawMetricsCommitted, false);
  assert.equal(readiness.policy.generatedReportsAreNotEvidence, true);
  assert.equal(readiness.policy.doesNotCloseRequirements, true);
  assert.equal(readiness.policy.canApplyAutomatically, false);
  assert.equal(readiness.policy.stillNoGoUntilEvidenceIndexesUpdated, true);
  assert.deepEqual(readiness.generatedFrom, [
    "ops/release/w3-02-telemetry-live-evidence-index.json",
    "ops/release/w3-04-staging-load-evidence-index.json",
    "ops/release/w4-02-platform-evidence-index.json",
    "ops/release/w3-02-telemetry-live-review-intake-result.json",
    "ops/release/w3-04-staging-load-review-intake-result.json",
    "ops/release/w4-02-platform-evidence-review-intake-result.json",
  ]);
  assert.deepEqual(readiness.summary, {
    requirementCount: 3,
    missingResultCount: 3,
    acceptedRequirementCount: 0,
    candidateEvidenceUpdateCount: 0,
    blockedRequirementIds: [
      "telemetry_live",
      "staging_load_test",
      "required_platform_flows",
    ],
    candidateRequirementIds: [],
    canUpdateEvidenceIndexes: false,
    canCloseOpsEvidenceRequirements: false,
    stillNoGo: true,
  });

  const telemetry = readiness.requirements.find(
    (requirement) => requirement.requirementId === "telemetry_live",
  );
  assert.equal(telemetry.status, "blocked_missing_intake_result");
  assert.equal(telemetry.resultExists, false);
  assert.equal(telemetry.evidenceIndex.currentStatus, "blocked_live_evidence");
  assert.deepEqual(telemetry.openItemIds, TELEMETRY_REQUIREMENT_IDS);
  assert.equal(
    telemetry.nextCommand.includes("w3-02-telemetry-live-review-intake.mjs"),
    true,
  );

  const staging = readiness.requirements.find(
    (requirement) => requirement.requirementId === "staging_load_test",
  );
  assert.equal(staging.status, "blocked_missing_intake_result");
  assert.equal(staging.evidenceIndex.currentStatus, "blocked_staging_live");
  assert.deepEqual(staging.openItemIds, STAGING_REQUIREMENT_IDS);

  const platform = readiness.requirements.find(
    (requirement) => requirement.requirementId === "required_platform_flows",
  );
  assert.equal(platform.status, "blocked_missing_intake_result");
  assert.equal(platform.evidenceIndex.currentStatus, "blocked");
  assert.deepEqual(platform.openItemIds, REQUIRED_PLATFORM_FLOW_IDS);

  const accepted = await buildV1LaunchOpsClosureReadiness({
    repoRoot,
    resultOverrides: {
      telemetry_live: acceptedTelemetryResult(),
      staging_load_test: acceptedStagingResult(),
      required_platform_flows: acceptedPlatformResult(),
    },
  });

  assert.equal(accepted.status, "candidate_ops_results_ready");
  assert.equal(accepted.summary.missingResultCount, 0);
  assert.equal(accepted.summary.acceptedRequirementCount, 3);
  assert.equal(accepted.summary.candidateEvidenceUpdateCount, 18);
  assert.equal(accepted.summary.canUpdateEvidenceIndexes, true);
  assert.equal(accepted.summary.canCloseOpsEvidenceRequirements, false);
  assert.equal(accepted.summary.stillNoGo, true);
  assert.deepEqual(accepted.summary.candidateRequirementIds, [
    "telemetry_live",
    "staging_load_test",
    "required_platform_flows",
  ]);
  assert.equal(
    accepted.requirements.every(
      (requirement) =>
        requirement.status === "candidate_ready_for_evidence_index_update",
    ),
    true,
  );
  assert.equal(accepted.updatePlan.canApplyAutomatically, false);
  assert.equal(accepted.updatePlan.requiresOwnerIndexWriteback, true);
  assert.equal(accepted.updatePlan.updateGroups.length, 3);
  assert.equal(
    accepted.updatePlan.updateGroups.find(
      (group) => group.requirementId === "telemetry_live",
    ).candidateUpdates.length,
    5,
  );
  assert.equal(
    accepted.updatePlan.updateGroups.find(
      (group) => group.requirementId === "staging_load_test",
    ).candidateUpdates.length,
    7,
  );
  assert.equal(
    accepted.updatePlan.updateGroups.find(
      (group) => group.requirementId === "required_platform_flows",
    ).candidateUpdates.length,
    6,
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
  assert.equal(
    /API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|session_key|openid|unionid/i.test(
      serialized,
    ),
    false,
  );
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch ops closure readiness passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
