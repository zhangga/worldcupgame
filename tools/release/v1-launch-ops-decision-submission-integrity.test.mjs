import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchOpsDecisionSubmissionIntegrity,
} from "./v1-launch-ops-decision-submission-integrity.mjs";
import {
  ACCEPTED_REVIEW_VERSION as M17_REVIEW_VERSION,
  buildM17MappingReviewIntakeContract,
  validateM17MappingReview,
} from "./m17-mapping-review-intake.mjs";
import {
  ACCEPTED_REVIEW_VERSION as DOWNGRADE_REVIEW_VERSION,
  buildW402ReleaseOwnerDowngradeIntakeContract,
  validateW402ReleaseOwnerDowngradeReview,
} from "./w4-02-release-owner-downgrade-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-ops-decision-submission-integrity.json",
);
const scriptPath = path.join(
  __dirname,
  "v1-launch-ops-decision-submission-integrity.mjs",
);
const execFileAsync = promisify(execFile);

const M17_REPORT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json";
const M17_RESULT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json";
const DOWNGRADE_REPORT_PATH =
  "ops/release/w4-02-release-owner-downgrade-intake-report.json";
const DOWNGRADE_RESULT_PATH =
  "ops/release/w4-02-release-owner-downgrade-intake-result.json";

const REQUIRED_ANONYMOUS_IDS = Array.from({ length: 20 }, (_, index) =>
  `U${String(index + 1).padStart(3, "0")}`,
);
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

function makeAcceptedM17Review() {
  return {
    version: M17_REVIEW_VERSION,
    generatedAt: "2026-05-20T12:00:00.000+08:00",
    reviewIds: [
      "FEISHU-M17-MAP-001",
      "FEISHU-M17-OPS-001",
      "FEISHU-M17-EVIDENCE-001",
    ],
    rawContactCommitted: false,
    rawEvidenceCommitted: false,
    rawFeishuUrlCommitted: false,
    mappingReview: {
      totalRows: 20,
      mappedRows: 20,
      duplicateAnonymousIds: [],
      missingAnonymousIds: [],
      realContactFieldsCommitted: false,
      permissionScopeAccepted: true,
      ownerConclusion: "accepted",
      rows: REQUIRED_ANONYMOUS_IDS.map((anonymousId) => ({
        anonymousId,
        privateMappingPresent: true,
        consentStatusRecorded: true,
        inviteOwnerCodeRecorded: true,
        publicFieldsOnly: true,
      })),
    },
    opsRecordSmoke: {
      smokeRecordId: "M17-OPS-SMOKE-001",
      privateTableLinked: true,
      feedbackRecordLinked: true,
      evidenceDirectoryLinked: true,
      publicEvidenceIdLinked: true,
      redactionVerified: true,
      ownerConclusion: "accepted",
    },
    evidenceDirectoryReview: {
      evidenceId: "FEISHU-M17-EVIDENCE-001",
      permissionReviewed: true,
      redactionPolicyAccepted: true,
      withdrawalProcessAccepted: true,
      rawMediaCommitted: false,
      ownerConclusion: "accepted",
    },
    dryRunDecision: {
      status: "conditional_go_to_10_20_after_mapping_review",
      inviteScope: "U001-U020",
      ownerConclusion: "accepted",
      noGoToFullGray: true,
    },
  };
}

function makeAcceptedDowngradeReview(contract) {
  return {
    version: DOWNGRADE_REVIEW_VERSION,
    reviewedAt: "2026-05-20T14:00:00.000+08:00",
    releaseOwner: "release-owner-redacted",
    rawEvidenceCommitted: false,
    targetDowngrades: contract.downgradeTargets.map((target) => ({
      targetId: target.targetId,
      targetType: target.targetType,
      decision: "downgrade_accepted",
      rationale:
        "Release owner accepts a temporary launch downgrade with explicit compensating controls and post-launch closure follow-up.",
      compensatingControls: [
        "keep affected remote switch disabled or scope limited until evidence is accepted",
        "track owner follow-up in W4-02 readiness summary",
      ],
      rollbackPlan:
        "Return the release decision to no_go_to_production if the downgraded path impacts core prediction, settlement, claim, or growth.",
      expiryAt: "2026-06-11T23:59:59+08:00",
      userImpactAccepted: true,
      rawEvidenceCommitted: false,
    })),
  };
}

async function acceptedInputs() {
  const [m17Contract, downgradeContract] = await Promise.all([
    buildM17MappingReviewIntakeContract({ repoRoot }),
    buildW402ReleaseOwnerDowngradeIntakeContract({ repoRoot }),
  ]);
  const m17Review = makeAcceptedM17Review();
  const downgradeReview = makeAcceptedDowngradeReview(downgradeContract);

  return {
    reports: {
      ops_m17_mapping_review: m17Review,
      release_decision_guard: downgradeReview,
    },
    results: {
      ops_m17_mapping_review: validateM17MappingReview({
        review: m17Review,
        reviewPath: M17_REPORT_PATH,
        contract: m17Contract,
      }),
      release_decision_guard: validateW402ReleaseOwnerDowngradeReview({
        review: downgradeReview,
        reviewPath: DOWNGRADE_REPORT_PATH,
        contract: downgradeContract,
      }),
    },
    contracts: {
      m17: m17Contract,
      downgrade: downgradeContract,
    },
  };
}

async function main() {
  const current = await buildV1LaunchOpsDecisionSubmissionIntegrity({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));
  const releaseGuard = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/w4-02-release-decision-guard.json"),
      "utf8",
    ),
  );

  assert.deepEqual(persisted, current);
  assert.equal(
    current.version,
    "v1-launch-ops-decision-submission-integrity-20260520",
  );
  assert.equal(current.project, "夏日足球杯");
  assert.equal(current.releaseDate, "2026-06-11");
  assert.equal(current.generatedAt, "2026-05-20T20:00:00.000+08:00");
  assert.equal(current.status, "blocked_missing_ops_decision_reports");
  assert.equal(current.owner, "A/release owner");
  assert.equal(current.policy.redactedSubmissionGuardOnly, true);
  assert.equal(current.policy.rawEvidenceCommitted, false);
  assert.equal(current.policy.rawPrivateMappingCommitted, false);
  assert.equal(current.policy.generatedReportsAreNotEvidence, true);
  assert.equal(current.policy.doesNotCloseRequirements, true);
  assert.equal(current.policy.validatesResultMatchesReport, true);
  assert.equal(current.policy.canApplyAutomatically, false);
  assert.deepEqual(current.generatedFrom, [
    "ops/release/v1-launch-ops-decision-draft-pack.json",
    "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
    "ops/release/w4-02-release-decision-guard.json",
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
    "ops/release/w4-02-release-owner-downgrade-intake-contract.json",
    M17_REPORT_PATH,
    M17_RESULT_PATH,
    DOWNGRADE_REPORT_PATH,
    DOWNGRADE_RESULT_PATH,
  ]);
  assert.deepEqual(current.summary, {
    submissionCount: 2,
    missingReportCount: 2,
    missingResultCount: 2,
    resultMismatchCount: 0,
    unsafeReportCount: 0,
    acceptedSubmissionCount: 0,
    candidateRequirementIds: [],
    blockedRequirementIds: [
      "ops_m17_mapping_review",
      "release_decision_guard",
    ],
    canProceedToM17ClosureReadiness: false,
    canProceedToReleaseDecisionGuard: false,
    canProceedToOwnerWriteback: false,
    stillNoGo: true,
  });
  assert.deepEqual(
    current.sourceReleaseDecisionGuard.releaseSafetyScanGuard,
    EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
  );
  assert.deepEqual(
    current.sourceReleaseDecisionGuard.blockingInputRequestFreshnessGuard,
    EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
  );
  assert.deepEqual(
    current.sourceReleaseDecisionGuard.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "OPS decision submission integrity should expose structured release-owner downgrade guard data",
  );
  assert.deepEqual(
    current.submissions.map((submission) => submission.status),
    [
      "blocked_missing_ops_decision_report",
      "blocked_missing_ops_decision_report",
    ],
  );
  assert.deepEqual(
    current.submissions.map((submission) => submission.reportPath),
    [M17_REPORT_PATH, DOWNGRADE_REPORT_PATH],
  );
  assert.deepEqual(
    current.submissions.map((submission) => submission.resultPath),
    [M17_RESULT_PATH, DOWNGRADE_RESULT_PATH],
  );
  const currentReleaseSubmission = current.submissions.find(
    (submission) => submission.requirementId === "release_decision_guard",
  );
  assert.deepEqual(
    currentReleaseSubmission.releaseSafetyScanGuard,
    EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
  );
  assert.deepEqual(
    currentReleaseSubmission.blockingInputRequestFreshnessGuard,
    EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
  );
  assert.deepEqual(
    currentReleaseSubmission.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "release-owner downgrade submission should carry the source downgrade guard state",
  );

  const acceptedInput = await acceptedInputs();
  assert.equal(
    acceptedInput.results.ops_m17_mapping_review.status,
    "accepted_for_dryrun_review",
  );
  assert.equal(
    acceptedInput.results.release_decision_guard.status,
    "accepted_for_release_owner_review",
  );

  const accepted = await buildV1LaunchOpsDecisionSubmissionIntegrity({
    repoRoot,
    reportOverrides: acceptedInput.reports,
    resultOverrides: acceptedInput.results,
  });

  assert.equal(
    accepted.status,
    "candidate_submissions_ready_for_ops_decision_closure",
  );
  assert.equal(accepted.summary.missingReportCount, 0);
  assert.equal(accepted.summary.missingResultCount, 0);
  assert.equal(accepted.summary.resultMismatchCount, 0);
  assert.equal(accepted.summary.unsafeReportCount, 0);
  assert.equal(accepted.summary.acceptedSubmissionCount, 2);
  assert.deepEqual(accepted.summary.candidateRequirementIds, [
    "ops_m17_mapping_review",
    "release_decision_guard",
  ]);
  assert.equal(accepted.summary.canProceedToM17ClosureReadiness, true);
  assert.equal(accepted.summary.canProceedToReleaseDecisionGuard, true);
  assert.equal(accepted.summary.canProceedToOwnerWriteback, false);
  assert.equal(accepted.summary.stillNoGo, true);
  const acceptedReleaseSubmission = accepted.submissions.find(
    (submission) => submission.requirementId === "release_decision_guard",
  );
  assert.deepEqual(
    acceptedReleaseSubmission.releaseSafetyScanGuard,
    EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
  );
  assert.deepEqual(
    acceptedReleaseSubmission.blockingInputRequestFreshnessGuard,
    EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
  );
  assert.deepEqual(
    acceptedReleaseSubmission.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "accepted release-owner downgrade submission should still expose source downgrade guard state",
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

  const mismatched = await buildV1LaunchOpsDecisionSubmissionIntegrity({
    repoRoot,
    reportOverrides: acceptedInput.reports,
    resultOverrides: {
      ...acceptedInput.results,
      ops_m17_mapping_review: {
        ...acceptedInput.results.ops_m17_mapping_review,
        blockingReasons: ["hand-edited fake pass"],
      },
    },
  });
  const mismatchedM17 = mismatched.submissions.find(
    (submission) => submission.requirementId === "ops_m17_mapping_review",
  );
  assert.equal(mismatched.status, "blocked_ops_decision_submission_integrity_failed");
  assert.equal(mismatched.summary.resultMismatchCount, 1);
  assert.equal(mismatchedM17.status, "blocked_result_mismatch");
  assert.equal(mismatchedM17.resultMatchesReport, false);
  assert.equal(
    mismatchedM17.blockingReasons.includes(
      "intake result does not match validator output for report",
    ),
    true,
  );

  const resultWithoutReport = await buildV1LaunchOpsDecisionSubmissionIntegrity({
    repoRoot,
    resultOverrides: {
      release_decision_guard: acceptedInput.results.release_decision_guard,
    },
  });
  const orphan = resultWithoutReport.submissions.find(
    (submission) => submission.requirementId === "release_decision_guard",
  );
  assert.equal(orphan.status, "blocked_missing_ops_decision_report");
  assert.equal(orphan.resultExists, true);
  assert.equal(
    orphan.blockingReasons.includes(
      "missing OPS decision report blocks result trust",
    ),
    true,
  );

  const unsafeReports = {
    ...acceptedInput.reports,
    ops_m17_mapping_review: structuredClone(
      acceptedInput.reports.ops_m17_mapping_review,
    ),
  };
  unsafeReports.ops_m17_mapping_review.mappingReview.rows[0].realContact =
    "张三 13800138000 wxid_raw_contact";
  const unsafeResults = {
    ...acceptedInput.results,
    ops_m17_mapping_review: validateM17MappingReview({
      review: unsafeReports.ops_m17_mapping_review,
      reviewPath: M17_REPORT_PATH,
      contract: acceptedInput.contracts.m17,
    }),
  };
  const unsafe = await buildV1LaunchOpsDecisionSubmissionIntegrity({
    repoRoot,
    reportOverrides: unsafeReports,
    resultOverrides: unsafeResults,
  });
  const unsafeM17 = unsafe.submissions.find(
    (submission) => submission.requirementId === "ops_m17_mapping_review",
  );
  assert.equal(unsafe.status, "blocked_ops_decision_submission_integrity_failed");
  assert.equal(unsafe.summary.unsafeReportCount, 1);
  assert.equal(unsafeM17.status, "blocked_unsafe_ops_decision_report");
  assert.equal(
    unsafeM17.blockingReasons.includes(
      "review contains raw contact, private evidence, or sensitive content",
    ),
    true,
  );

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

  console.log("V1 launch OPS decision submission integrity passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
