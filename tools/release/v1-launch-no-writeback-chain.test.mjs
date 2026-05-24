import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

const SUBMISSION_INDEX_PATH =
  "ops/release/v1-launch-submission-readiness-index.json";
const CLOSURE_INDEX_PATH = "ops/release/v1-launch-closure-readiness-index.json";
const OWNER_HANDOFF_PATH = "ops/release/w4-02-owner-handoff.json";
const REVIEW_SNAPSHOT_PATH = "ops/release/w4-02-review-snapshot.json";
const COMPLETION_AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";

const SUBMISSION_BLOCKED_REQUIREMENTS = [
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
const CLOSURE_BLOCKED_REQUIREMENTS = SUBMISSION_BLOCKED_REQUIREMENTS.filter(
  (requirementId) => requirementId !== "release_decision_guard",
);

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

function assertPreflightGuards(guards, label) {
  assert.equal(guards.releaseSafetyScanGuard.status, "pass", label);
  assert.equal(guards.releaseSafetyScanGuard.violationCount, 0, label);
  assert.equal(guards.releaseSafetyScanGuard.stillNoGo, true, label);
  assert.equal(guards.blockingInputRequestFreshnessGuard.status, "pass", label);
  assert.equal(guards.blockingInputRequestFreshnessGuard.stillNoGo, true, label);
  assert.equal(guards.stillNoGo, true, label);
  assert.equal(guards.canApplyAutomatically, false, label);
}

function assertNoClosePolicy(policy, label) {
  assert.equal(policy.doesNotCloseRequirements, true, label);
  assert.equal(policy.canApplyAutomatically, false, label);
}

function assertSubmissionCheckpoint(checkpoint, label) {
  assert.equal(checkpoint.status, "blocked_missing_submission_reports", label);
  assertNoClosePolicy(checkpoint.policy, label);
  if ("stillNoGo" in checkpoint.policy) {
    assert.equal(checkpoint.policy.stillNoGo, true, label);
  }
  assert.equal(checkpoint.summary.submissionCount, 12, label);
  assert.equal(checkpoint.summary.missingReportCount, 12, label);
  assert.equal(checkpoint.summary.missingResultCount, 12, label);
  assert.equal(checkpoint.summary.acceptedSubmissionCount, 0, label);
  assert.deepEqual(
    checkpoint.summary.blockedRequirementIds,
    SUBMISSION_BLOCKED_REQUIREMENTS,
    label,
  );
  assert.equal(checkpoint.summary.canProceedToAllClosureReadiness, false, label);
  assert.equal(checkpoint.summary.canProceedToEvidenceIndexWriteback, false, label);
  if ("stillNoGo" in checkpoint.summary) {
    assert.equal(checkpoint.summary.stillNoGo, true, label);
  }
}

function assertClosureCheckpoint(checkpoint, label) {
  assert.equal(checkpoint.status, "blocked_missing_closure_results", label);
  assertNoClosePolicy(checkpoint.policy, label);
  if ("stillNoGo" in checkpoint.policy) {
    assert.equal(checkpoint.policy.stillNoGo, true, label);
  }
  assert.equal(checkpoint.summary.requirementCount, 8, label);
  assert.equal(checkpoint.summary.missingClosureResultCount, 11, label);
  assert.equal(checkpoint.summary.acceptedRequirementCount, 0, label);
  assert.equal(checkpoint.summary.candidateEvidenceUpdateCount, 0, label);
  assert.equal(checkpoint.summary.candidateDryRunReportUpdateCount, 0, label);
  assert.deepEqual(
    checkpoint.summary.blockedRequirementIds,
    CLOSURE_BLOCKED_REQUIREMENTS,
    label,
  );
  assert.equal(
    checkpoint.summary.canProceedToAllEvidenceIndexWriteback,
    false,
    label,
  );
  assert.equal(checkpoint.summary.canProceedToM17DryRunWriteback, false, label);
  assert.equal(checkpoint.summary.canProceedToAllClosureWriteback, false, label);
  if ("stillNoGo" in checkpoint.summary) {
    assert.equal(checkpoint.summary.stillNoGo, true, label);
  }
}

const submissionIndex = readJson(SUBMISSION_INDEX_PATH);
const closureIndex = readJson(CLOSURE_INDEX_PATH);
const ownerHandoff = readJson(OWNER_HANDOFF_PATH);
const reviewSnapshot = readJson(REVIEW_SNAPSHOT_PATH);
const completionAudit = readJson(COMPLETION_AUDIT_PATH);

assertSubmissionCheckpoint(submissionIndex, "submission index");
assert.equal(submissionIndex.summary.canProceedToAnyClosureReadiness, false);
assert.equal(submissionIndex.summary.stillNoGo, true);
assertPreflightGuards(submissionIndex.releasePreflightGuards, "submission index");
for (const guard of submissionIndex.guards) {
  assert.equal(guard.status, "blocked_missing_submission_reports");
  assert.equal(guard.summary.acceptedSubmissionCount, 0);
  assert.equal(guard.summary.canProceedToClosureReadiness, false);
  assert.equal(guard.summary.canProceedToEvidenceIndexWriteback, false);
}

assertClosureCheckpoint(closureIndex, "closure index");
assert.equal(closureIndex.summary.canProceedToAnyEvidenceIndexWriteback, false);
assert.equal(closureIndex.summary.canApplyAutomatically, false);
assert.equal(closureIndex.summary.stillNoGo, true);
assertPreflightGuards(closureIndex.releasePreflightGuards, "closure index");
for (const requirement of closureIndex.requirements) {
  assert.equal(requirement.canApplyAutomatically, false);
  assert.equal(requirement.canCloseRequirement, false);
}

assert.equal(ownerHandoff.submissionReadiness.sourcePath, SUBMISSION_INDEX_PATH);
assert.equal(ownerHandoff.closureReadiness.sourcePath, CLOSURE_INDEX_PATH);
assert.deepEqual(ownerHandoff.submissionReadiness, reviewSnapshot.submissionReadiness);
assert.deepEqual(ownerHandoff.closureReadiness, reviewSnapshot.closureReadiness);
assertSubmissionCheckpoint(ownerHandoff.submissionReadiness, "owner handoff submission");
assertClosureCheckpoint(ownerHandoff.closureReadiness, "owner handoff closure");
assertPreflightGuards(
  ownerHandoff.submissionReadiness.releasePreflightGuards,
  "owner handoff submission",
);
assertPreflightGuards(
  ownerHandoff.closureReadiness.releasePreflightGuards,
  "owner handoff closure",
);

assert.equal(completionAudit.submissionReadiness.sourcePath, REVIEW_SNAPSHOT_PATH);
assert.equal(
  completionAudit.submissionReadiness.sourceCheckpointPath,
  SUBMISSION_INDEX_PATH,
);
assert.equal(completionAudit.closureReadiness.sourcePath, REVIEW_SNAPSHOT_PATH);
assert.equal(completionAudit.closureReadiness.sourceCheckpointPath, CLOSURE_INDEX_PATH);
assertSubmissionCheckpoint(completionAudit.submissionReadiness, "completion audit submission");
assertClosureCheckpoint(completionAudit.closureReadiness, "completion audit closure");
assertPreflightGuards(
  completionAudit.submissionReadiness.releasePreflightGuards,
  "completion audit submission",
);
assertPreflightGuards(
  completionAudit.closureReadiness.releasePreflightGuards,
  "completion audit closure",
);

assert.equal(completionAudit.status, "not_complete");
assert.equal(completionAudit.canMarkGoalComplete, false);
assert.equal(completionAudit.canEnterProductionRc, false);
assert.equal(completionAudit.canExpandFullGray, false);
for (const requirementId of SUBMISSION_BLOCKED_REQUIREMENTS) {
  assert.equal(completionAudit.blockingRequirementIds.includes(requirementId), true);
}

console.log("V1 launch no-writeback chain passed");
