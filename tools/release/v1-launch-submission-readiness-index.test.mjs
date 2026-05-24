import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchSubmissionReadinessIndex,
} from "./v1-launch-submission-readiness-index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-submission-readiness-index.json",
);
const scriptPath = path.join(
  __dirname,
  "v1-launch-submission-readiness-index.mjs",
);
const execFileAsync = promisify(execFile);

const GUARD_PATHS = [
  "ops/release/v1-launch-gui-submission-integrity.json",
  "ops/release/v1-launch-w0-external-submission-integrity.json",
  "ops/release/v1-launch-ops-submission-integrity.json",
  "ops/release/v1-launch-ops-decision-submission-integrity.json",
];
const GUARD_IDS = [
  "gui_submission_integrity",
  "w0_external_submission_integrity",
  "ops_submission_integrity",
  "ops_decision_submission_integrity",
];
const BLOCKED_REQUIREMENT_IDS = [
  "wave1_gui_evidence",
  "ux_game_feel_review",
  "cloudbase_live_smoke",
  "data_source_live_sample",
  "telemetry_live",
  "staging_load_test",
  "required_platform_flows",
  "ops_m17_mapping_review",
  "release_decision_guard",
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

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function acceptedGuard(sourceGuard) {
  const guard = clone(sourceGuard);

  guard.status = "candidate_submissions_ready_for_closure_readiness";
  guard.summary = {
    ...guard.summary,
    missingReportCount: 0,
    missingResultCount: 0,
    resultMismatchCount: 0,
    unsafeReportCount: 0,
    acceptedSubmissionCount: guard.submissions.length,
    candidateRequirementIds: [
      ...new Set(guard.submissions.map((submission) => submission.requirementId)),
    ],
    blockedRequirementIds: [],
    canProceedToClosureReadiness: true,
    canProceedToEvidenceIndexWriteback: false,
    canProceedToM17ClosureReadiness: true,
    canProceedToReleaseDecisionGuard: true,
    canProceedToOwnerWriteback: false,
    stillNoGo: true,
  };
  guard.submissions = guard.submissions.map((submission) => ({
    ...submission,
    reportExists: true,
    resultExists: true,
    reportSource: "override",
    resultSource: "override",
    status: "candidate_report_and_result_match",
    validatorStatus: "accepted_for_synthetic_aggregate_test",
    canUpdateEvidenceIndex: true,
    canUpdateTarget: true,
    canCloseRequirement: true,
    resultMatchesReport: true,
    expectedResultDigest: "synthetic-digest",
    providedResultDigest: "synthetic-digest",
    blockingReasons: [],
    candidateUpdateCount: 1,
  }));

  return guard;
}

async function acceptedGuardsById() {
  const guards = await Promise.all(GUARD_PATHS.map(readJson));

  return Object.fromEntries(
    GUARD_IDS.map((guardId, index) => [guardId, acceptedGuard(guards[index])]),
  );
}

async function main() {
  const current = await buildV1LaunchSubmissionReadinessIndex({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, current);
  assert.equal(
    current.version,
    "v1-launch-submission-readiness-index-20260520",
  );
  assert.equal(current.project, "夏日足球杯");
  assert.equal(current.releaseDate, "2026-06-11");
  assert.equal(current.generatedAt, "2026-05-20T21:00:00.000+08:00");
  assert.equal(current.status, "blocked_missing_submission_reports");
  assert.equal(current.owner, "release owner");
  assert.equal(current.policy.redactedReadinessIndexOnly, true);
  assert.equal(current.policy.rawEvidenceCommitted, false);
  assert.equal(current.policy.rawPayloadCommitted, false);
  assert.equal(current.policy.rawMetricsCommitted, false);
  assert.equal(current.policy.rawPrivateMappingCommitted, false);
  assert.equal(current.policy.generatedReportsAreNotEvidence, true);
  assert.equal(current.policy.doesNotCloseRequirements, true);
  assert.equal(current.policy.validatesResultMatchesReport, true);
  assert.equal(current.policy.canApplyAutomatically, false);
  assert.deepEqual(current.generatedFrom, GUARD_PATHS);
  assert.deepEqual(
    current.guards.map((guard) => guard.guardId),
    GUARD_IDS,
  );
  assert.deepEqual(current.releasePreflightGuards, {
    sourceGuardId: "ops_decision_submission_integrity",
    sourcePath: "ops/release/v1-launch-ops-decision-submission-integrity.json",
    releaseSafetyScanGuard: EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
    blockingInputRequestFreshnessGuard:
      EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
    stillNoGo: true,
    canApplyAutomatically: false,
  });
  const opsDecisionGuard = current.guards.find(
    (guard) => guard.guardId === "ops_decision_submission_integrity",
  );
  assert.deepEqual(
    opsDecisionGuard.releaseSafetyScanGuard,
    EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
  );
  assert.deepEqual(
    opsDecisionGuard.blockingInputRequestFreshnessGuard,
    EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
  );
  assert.deepEqual(current.summary, {
    guardCount: 4,
    submissionCount: 12,
    missingReportCount: 12,
    missingResultCount: 12,
    resultMismatchCount: 0,
    unsafeReportCount: 0,
    acceptedSubmissionCount: 0,
    candidateRequirementIds: [],
    blockedRequirementIds: BLOCKED_REQUIREMENT_IDS,
    candidateGuardIds: [],
    blockedGuardIds: GUARD_IDS,
    canProceedToAnyClosureReadiness: false,
    canProceedToAllClosureReadiness: false,
    canProceedToEvidenceIndexWriteback: false,
    stillNoGo: true,
  });
  assert.equal(current.submissions.length, 12);
  assert.equal(
    current.submissions.every(
      (submission) =>
        submission.reportExists === false &&
        submission.resultExists === false &&
        submission.resultMatchesReport === false &&
        submission.nextCommand,
    ),
    true,
  );
  assert.equal(
    current.submissions.some(
      (submission) =>
        submission.guardId === "w0_external_submission_integrity" &&
        submission.draftId === "cloudbase_live_smoke_report_dev",
    ),
    true,
  );
  const releaseDecisionSubmission = current.submissions.find(
    (submission) => submission.requirementId === "release_decision_guard",
  );
  assert.deepEqual(
    releaseDecisionSubmission.releaseSafetyScanGuard,
    EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
  );
  assert.deepEqual(
    releaseDecisionSubmission.blockingInputRequestFreshnessGuard,
    EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
  );

  const accepted = await buildV1LaunchSubmissionReadinessIndex({
    repoRoot,
    guardOverrides: await acceptedGuardsById(),
  });
  assert.equal(
    accepted.status,
    "candidate_all_submissions_ready_for_closure_readiness",
  );
  assert.equal(accepted.summary.missingReportCount, 0);
  assert.equal(accepted.summary.missingResultCount, 0);
  assert.equal(accepted.summary.resultMismatchCount, 0);
  assert.equal(accepted.summary.unsafeReportCount, 0);
  assert.equal(accepted.summary.acceptedSubmissionCount, 12);
  assert.deepEqual(
    accepted.summary.candidateRequirementIds,
    BLOCKED_REQUIREMENT_IDS,
  );
  assert.deepEqual(accepted.summary.blockedRequirementIds, []);
  assert.deepEqual(accepted.summary.candidateGuardIds, GUARD_IDS);
  assert.deepEqual(accepted.summary.blockedGuardIds, []);
  assert.equal(accepted.summary.canProceedToAnyClosureReadiness, true);
  assert.equal(accepted.summary.canProceedToAllClosureReadiness, true);
  assert.equal(accepted.summary.canProceedToEvidenceIndexWriteback, false);
  assert.equal(accepted.summary.stillNoGo, true);
  assert.deepEqual(
    accepted.releasePreflightGuards.releaseSafetyScanGuard,
    EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
  );
  assert.deepEqual(
    accepted.releasePreflightGuards.blockingInputRequestFreshnessGuard,
    EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
  );
  assert.equal(
    accepted.submissions.every(
      (submission) =>
        submission.status === "candidate_report_and_result_match" &&
        submission.resultMatchesReport === true &&
        submission.canCloseRequirement === true,
    ),
    true,
  );

  const mismatchedGuards = await acceptedGuardsById();
  mismatchedGuards.gui_submission_integrity.submissions[0] = {
    ...mismatchedGuards.gui_submission_integrity.submissions[0],
    status: "blocked_result_mismatch",
    resultMatchesReport: false,
    canCloseRequirement: false,
    blockingReasons: ["intake result does not match validator output for report"],
  };
  const mismatched = await buildV1LaunchSubmissionReadinessIndex({
    repoRoot,
    guardOverrides: mismatchedGuards,
  });
  assert.equal(mismatched.status, "blocked_submission_readiness_failed");
  assert.equal(mismatched.summary.resultMismatchCount, 1);
  assert.deepEqual(mismatched.summary.blockedRequirementIds, [
    "wave1_gui_evidence",
  ]);
  assert.equal(mismatched.summary.canProceedToAllClosureReadiness, false);

  const unsafeGuards = await acceptedGuardsById();
  unsafeGuards.ops_decision_submission_integrity.submissions[0] = {
    ...unsafeGuards.ops_decision_submission_integrity.submissions[0],
    status: "blocked_unsafe_ops_decision_report",
    canCloseRequirement: false,
    blockingReasons: ["review contains raw contact, private evidence, or sensitive content"],
  };
  const unsafe = await buildV1LaunchSubmissionReadinessIndex({
    repoRoot,
    guardOverrides: unsafeGuards,
  });
  assert.equal(unsafe.status, "blocked_submission_readiness_failed");
  assert.equal(unsafe.summary.unsafeReportCount, 1);
  assert.deepEqual(unsafe.summary.blockedRequirementIds, [
    "ops_m17_mapping_review",
  ]);

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), current);

  const serialized = JSON.stringify(current);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/sid=/i.test(serialized), false);
  assert.equal(
    /API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized),
    false,
  );
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch submission readiness index passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
