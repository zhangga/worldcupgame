import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchOpsSubmissionIntegrity,
} from "./v1-launch-ops-submission-integrity.mjs";
import {
  ACCEPTED_REVIEW_VERSION as TELEMETRY_REVIEW_VERSION,
  buildW302TelemetryLiveReviewIntakeContract,
  validateW302TelemetryLiveReview,
} from "./w3-02-telemetry-live-review-intake.mjs";
import {
  ACCEPTED_REVIEW_VERSION as STAGING_REVIEW_VERSION,
  buildW304StagingLoadReviewIntakeContract,
  validateW304StagingLoadReview,
} from "./w3-04-staging-load-review-intake.mjs";
import {
  ACCEPTED_REVIEW_VERSION as PLATFORM_REVIEW_VERSION,
  buildW402PlatformEvidenceReviewIntakeContract,
  validateW402PlatformEvidenceReview,
} from "./w4-02-platform-evidence-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-ops-submission-integrity.json",
);
const scriptPath = path.join(__dirname, "v1-launch-ops-submission-integrity.mjs");
const execFileAsync = promisify(execFile);

const TELEMETRY_REPORT_PATH =
  "ops/release/w3-02-telemetry-live-review-intake-report.json";
const TELEMETRY_RESULT_PATH =
  "ops/release/w3-02-telemetry-live-review-intake-result.json";
const STAGING_REPORT_PATH =
  "ops/release/w3-04-staging-load-review-intake-report.json";
const STAGING_RESULT_PATH =
  "ops/release/w3-04-staging-load-review-intake-result.json";
const PLATFORM_REPORT_PATH =
  "ops/release/w4-02-platform-evidence-review-intake-report.json";
const PLATFORM_RESULT_PATH =
  "ops/release/w4-02-platform-evidence-review-intake-result.json";

function telemetrySourceType(evidenceKey) {
  if (evidenceKey.includes("wdt")) {
    return "wdt";
  }

  if (
    evidenceKey.includes("owner") ||
    evidenceKey.includes("retention") ||
    evidenceKey.includes("ttl") ||
    evidenceKey.includes("export")
  ) {
    return "owner_signoff";
  }

  return "cloudbase_live";
}

function stagingSourceType(evidenceKey) {
  if (
    evidenceKey.includes("owner") ||
    evidenceKey.includes("rollback") ||
    evidenceKey.includes("cleanup")
  ) {
    return "owner_signoff";
  }

  if (evidenceKey.includes("index") || evidenceKey.includes("environment")) {
    return "cloudbase_live";
  }

  return "staging_live";
}

function platformSourceType(evidenceKey) {
  if (evidenceKey.includes("staging") || evidenceKey.includes("recalculate")) {
    return "staging_live";
  }

  if (evidenceKey.includes("cloudbase") || evidenceKey.includes("request_id")) {
    return "cloudbase_live";
  }

  if (evidenceKey.includes("real_device")) {
    return "real_device";
  }

  if (evidenceKey.includes("owner_conclusion")) {
    return "owner_signoff";
  }

  return "wdt";
}

function telemetryEvidenceRefs(requirement) {
  return requirement.requiredEvidenceKeys.map((evidenceKey) => ({
    id: `W3-02-TEL-${requirement.targetId}-${evidenceKey}`,
    evidenceKey,
    sourceType: telemetrySourceType(evidenceKey),
    ref: `external-private://w3-02-telemetry/${requirement.targetId}/${evidenceKey}`,
    viewport: evidenceKey.includes("wdt") ? "720x1280" : undefined,
    result: "accepted",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
  }));
}

function stagingEvidenceRefs(requirement) {
  return requirement.requiredEvidenceKeys.map((evidenceKey) => ({
    id: `W3-04-LOAD-${requirement.targetId}-${evidenceKey}`,
    evidenceKey,
    sourceType: stagingSourceType(evidenceKey),
    ref: `external-restricted://w3-04-staging-load/${requirement.targetId}/${evidenceKey}`,
    result: "accepted",
    rawMetricsCommitted: false,
    rawEvidenceCommitted: false,
  }));
}

function platformEvidenceRefs(flow) {
  return flow.requiredEvidenceKeys.map((evidenceKey) => ({
    id: `W4-02-PLATFORM-${flow.targetId}-${evidenceKey}`,
    evidenceKey,
    sourceType: platformSourceType(evidenceKey),
    ref: `external-private://w4-02-platform/${flow.targetId}/${evidenceKey}`,
    viewport:
      evidenceKey.includes("wdt") || evidenceKey.includes("cocos")
        ? "720x1280"
        : undefined,
    result: "accepted",
    rawEvidenceCommitted: false,
  }));
}

function makeTelemetryReview(contract) {
  return {
    version: TELEMETRY_REVIEW_VERSION,
    reviewedAt: "2026-05-20T13:30:00.000Z",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
    requirements: contract.requirementTargets.map((requirement) => ({
      requirementId: requirement.targetId,
      evidenceRefs: telemetryEvidenceRefs(requirement),
      redactionVerified: true,
      ownerConclusion: "accepted",
      rawPayloadCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

function makeStagingReview(contract) {
  return {
    version: STAGING_REVIEW_VERSION,
    reviewedAt: "2026-05-20T14:00:00.000Z",
    rawMetricsCommitted: false,
    rawEvidenceCommitted: false,
    requirements: contract.requirementTargets.map((requirement) => ({
      requirementId: requirement.targetId,
      evidenceRefs: stagingEvidenceRefs(requirement),
      redactionVerified: true,
      metricSummaryAccepted: true,
      rollbackVerified: true,
      ownerConclusion: "accepted",
      rawMetricsCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

function makePlatformReview(contract) {
  return {
    version: PLATFORM_REVIEW_VERSION,
    reviewedAt: "2026-05-20T14:30:00.000Z",
    rawEvidenceCommitted: false,
    flows: contract.indexTargets.map((flow) => ({
      flowId: flow.targetId,
      remoteSwitch: flow.remoteSwitch,
      remoteSwitchFallbackVerified: true,
      evidenceRefs: platformEvidenceRefs(flow),
      ownerConclusion: "accepted",
      rawEvidenceCommitted: false,
    })),
  };
}

async function acceptedInputs() {
  const [telemetryContract, stagingContract, platformContract] = await Promise.all([
    buildW302TelemetryLiveReviewIntakeContract({ repoRoot }),
    buildW304StagingLoadReviewIntakeContract({ repoRoot }),
    buildW402PlatformEvidenceReviewIntakeContract({ repoRoot }),
  ]);
  const telemetryReview = makeTelemetryReview(telemetryContract);
  const stagingReview = makeStagingReview(stagingContract);
  const platformReview = makePlatformReview(platformContract);

  return {
    reports: {
      telemetry_live: telemetryReview,
      staging_load_test: stagingReview,
      required_platform_flows: platformReview,
    },
    results: {
      telemetry_live: validateW302TelemetryLiveReview({
        review: telemetryReview,
        reviewPath: TELEMETRY_REPORT_PATH,
        contract: telemetryContract,
      }),
      staging_load_test: validateW304StagingLoadReview({
        review: stagingReview,
        reviewPath: STAGING_REPORT_PATH,
        contract: stagingContract,
      }),
      required_platform_flows: validateW402PlatformEvidenceReview({
        review: platformReview,
        reviewPath: PLATFORM_REPORT_PATH,
        contract: platformContract,
      }),
    },
  };
}

async function main() {
  const current = await buildV1LaunchOpsSubmissionIntegrity({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, current);
  assert.equal(current.version, "v1-launch-ops-submission-integrity-20260520");
  assert.equal(current.project, "夏日足球杯");
  assert.equal(current.releaseDate, "2026-06-11");
  assert.equal(current.generatedAt, "2026-05-20T19:00:00.000+08:00");
  assert.equal(current.status, "blocked_missing_ops_reports");
  assert.equal(current.owner, "观测负责人/压测负责人/社交传播负责人");
  assert.equal(current.policy.redactedSubmissionGuardOnly, true);
  assert.equal(current.policy.rawEvidenceCommitted, false);
  assert.equal(current.policy.rawPayloadCommitted, false);
  assert.equal(current.policy.rawMetricsCommitted, false);
  assert.equal(current.policy.generatedReportsAreNotEvidence, true);
  assert.equal(current.policy.doesNotCloseRequirements, true);
  assert.equal(current.policy.validatesResultMatchesReport, true);
  assert.equal(current.policy.canApplyAutomatically, false);
  assert.deepEqual(current.generatedFrom, [
    "ops/release/v1-launch-ops-review-draft-pack.json",
    "ops/release/v1-launch-ops-closure-readiness.json",
    "ops/release/w3-02-telemetry-live-review-intake-contract.json",
    "ops/release/w3-04-staging-load-review-intake-contract.json",
    "ops/release/w4-02-platform-evidence-review-intake-contract.json",
    TELEMETRY_REPORT_PATH,
    TELEMETRY_RESULT_PATH,
    STAGING_REPORT_PATH,
    STAGING_RESULT_PATH,
    PLATFORM_REPORT_PATH,
    PLATFORM_RESULT_PATH,
  ]);
  assert.deepEqual(current.summary, {
    submissionCount: 3,
    missingReportCount: 3,
    missingResultCount: 3,
    resultMismatchCount: 0,
    unsafeReportCount: 0,
    acceptedSubmissionCount: 0,
    candidateRequirementIds: [],
    blockedRequirementIds: [
      "telemetry_live",
      "staging_load_test",
      "required_platform_flows",
    ],
    canProceedToClosureReadiness: false,
    canProceedToEvidenceIndexWriteback: false,
    stillNoGo: true,
  });
  assert.deepEqual(
    current.submissions.map((submission) => submission.status),
    [
      "blocked_missing_ops_report",
      "blocked_missing_ops_report",
      "blocked_missing_ops_report",
    ],
  );
  assert.deepEqual(
    current.submissions.map((submission) => submission.reportPath),
    [TELEMETRY_REPORT_PATH, STAGING_REPORT_PATH, PLATFORM_REPORT_PATH],
  );
  assert.deepEqual(
    current.submissions.map((submission) => submission.resultPath),
    [TELEMETRY_RESULT_PATH, STAGING_RESULT_PATH, PLATFORM_RESULT_PATH],
  );

  const acceptedInput = await acceptedInputs();
  assert.equal(
    Object.values(acceptedInput.results).every(
      (result) => result.status === "accepted_for_owner_review",
    ),
    true,
  );

  const accepted = await buildV1LaunchOpsSubmissionIntegrity({
    repoRoot,
    reportOverrides: acceptedInput.reports,
    resultOverrides: acceptedInput.results,
  });

  assert.equal(
    accepted.status,
    "candidate_submissions_ready_for_closure_readiness",
  );
  assert.equal(accepted.summary.missingReportCount, 0);
  assert.equal(accepted.summary.missingResultCount, 0);
  assert.equal(accepted.summary.resultMismatchCount, 0);
  assert.equal(accepted.summary.unsafeReportCount, 0);
  assert.equal(accepted.summary.acceptedSubmissionCount, 3);
  assert.deepEqual(accepted.summary.candidateRequirementIds, [
    "telemetry_live",
    "staging_load_test",
    "required_platform_flows",
  ]);
  assert.equal(accepted.summary.canProceedToClosureReadiness, true);
  assert.equal(accepted.summary.canProceedToEvidenceIndexWriteback, false);
  assert.equal(accepted.summary.stillNoGo, true);
  assert.equal(
    accepted.submissions.every(
      (submission) =>
        submission.status === "candidate_report_and_result_match" &&
        submission.resultMatchesReport === true &&
        submission.canCloseRequirement === true,
    ),
    true,
  );

  const mismatched = await buildV1LaunchOpsSubmissionIntegrity({
    repoRoot,
    reportOverrides: acceptedInput.reports,
    resultOverrides: {
      ...acceptedInput.results,
      telemetry_live: {
        ...acceptedInput.results.telemetry_live,
        blockingReasons: ["hand-edited fake pass"],
      },
    },
  });
  const mismatchedTelemetry = mismatched.submissions.find(
    (submission) => submission.requirementId === "telemetry_live",
  );
  assert.equal(mismatched.status, "blocked_submission_integrity_failed");
  assert.equal(mismatched.summary.resultMismatchCount, 1);
  assert.equal(mismatchedTelemetry.status, "blocked_result_mismatch");
  assert.equal(mismatchedTelemetry.resultMatchesReport, false);
  assert.equal(
    mismatchedTelemetry.blockingReasons.includes(
      "intake result does not match validator output for report",
    ),
    true,
  );

  const resultWithoutReport = await buildV1LaunchOpsSubmissionIntegrity({
    repoRoot,
    resultOverrides: {
      staging_load_test: acceptedInput.results.staging_load_test,
    },
  });
  const orphan = resultWithoutReport.submissions.find(
    (submission) => submission.requirementId === "staging_load_test",
  );
  assert.equal(orphan.status, "blocked_missing_ops_report");
  assert.equal(orphan.resultExists, true);
  assert.equal(
    orphan.blockingReasons.includes("missing OPS report blocks result trust"),
    true,
  );

  const unsafeReports = {
    ...acceptedInput.reports,
    telemetry_live: structuredClone(acceptedInput.reports.telemetry_live),
  };
  unsafeReports.telemetry_live.requirements[0].evidenceRefs.push({
    id: "raw-local-path",
    evidenceKey: "telemetry_log_live_request_id",
    sourceType: "cloudbase_live",
    ref: "/Users/example/raw/telemetry.json",
    result: "accepted",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
  });
  const unsafeResults = {
    ...acceptedInput.results,
    telemetry_live: validateW302TelemetryLiveReview({
      review: unsafeReports.telemetry_live,
      reviewPath: TELEMETRY_REPORT_PATH,
      contract: await buildW302TelemetryLiveReviewIntakeContract({ repoRoot }),
    }),
  };
  const unsafe = await buildV1LaunchOpsSubmissionIntegrity({
    repoRoot,
    reportOverrides: unsafeReports,
    resultOverrides: unsafeResults,
  });
  const unsafeTelemetry = unsafe.submissions.find(
    (submission) => submission.requirementId === "telemetry_live",
  );
  assert.equal(unsafe.status, "blocked_submission_integrity_failed");
  assert.equal(unsafe.summary.unsafeReportCount, 1);
  assert.equal(unsafeTelemetry.status, "blocked_unsafe_ops_report");
  assert.equal(
    unsafeTelemetry.blockingReasons.includes(
      "review contains raw telemetry payload or sensitive content",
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
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch OPS submission integrity passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
