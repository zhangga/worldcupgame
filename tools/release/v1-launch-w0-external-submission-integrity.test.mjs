import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchW0ExternalSubmissionIntegrity,
} from "./v1-launch-w0-external-submission-integrity.mjs";
import {
  ACCEPTED_REVIEW_VERSION as CLOUD_BASE_REVIEW_VERSION,
  buildW001CloudBaseLiveReviewIntakeContract,
  validateW001CloudBaseLiveReview,
} from "./w0-01-cloudbase-live-review-intake.mjs";
import {
  ACCEPTED_REPORT_VERSION as LIVE_SMOKE_REPORT_VERSION,
  buildLiveSmokeReportIntakeContract,
  validateLiveSmokeReport,
} from "./w0-01-live-smoke-report-intake.mjs";
import {
  ACCEPTED_REVIEW_VERSION as DATA_SOURCE_REVIEW_VERSION,
  buildW002DataSourceLiveReviewIntakeContract,
  validateW002DataSourceLiveReview,
} from "./w0-02-data-source-live-review-intake.mjs";
import {
  ACCEPTED_REPORT_VERSION as LIVE_SAMPLE_REPORT_VERSION,
  buildLiveSampleReportIntakeContract,
  validateLiveSampleReport,
} from "./w0-02-live-sample-report-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-w0-external-submission-integrity.json",
);
const scriptPath = path.join(
  __dirname,
  "v1-launch-w0-external-submission-integrity.mjs",
);
const execFileAsync = promisify(execFile);

const DEV_REPORT_PATH = "ops/release/w0-01-cloudbase-live-smoke-report.dev.json";
const DEV_RESULT_PATH =
  "ops/release/w0-01-live-smoke-report-intake-result.dev.json";
const STAGING_REPORT_PATH =
  "ops/release/w0-01-cloudbase-live-smoke-report.staging.json";
const STAGING_RESULT_PATH =
  "ops/release/w0-01-live-smoke-report-intake-result.staging.json";
const CLOUD_REVIEW_REPORT_PATH =
  "ops/release/w0-01-cloudbase-live-review-intake-report.json";
const CLOUD_REVIEW_RESULT_PATH =
  "ops/release/w0-01-cloudbase-live-review-intake-result.json";
const LIVE_SAMPLE_REPORT_PATH = "ops/data-source/w0-02-live-sample-report.json";
const LIVE_SAMPLE_RESULT_PATH =
  "ops/data-source/w0-02-live-sample-report-intake-result.json";
const DATA_REVIEW_REPORT_PATH =
  "ops/release/w0-02-data-source-live-review-intake-report.json";
const DATA_REVIEW_RESULT_PATH =
  "ops/release/w0-02-data-source-live-review-intake-result.json";

const REQUIRED_SAMPLE_FIELDS = [
  "kickoffAt",
  "lockAt",
  "status",
  "stage",
  "score",
  "clean_sheet",
  "red_card",
  "late_goal",
  "needs_review",
];

function makeLiveSmokeReport(environmentAlias) {
  return {
    version: LIVE_SMOKE_REPORT_VERSION,
    generatedAt: "2026-05-20T10:30:00.000Z",
    requestedAt: "2026-05-20T10:25:00.000Z",
    ok: true,
    status: "passed",
    redactedEnv: {
      TCB_ENV: `summer-cup-${environmentAlias}`,
    },
    missingEnv: [],
    indexManifest: {
      status: "ready",
    },
    commandPlan: [
      { id: "W0-01:index-manifest", category: "index_manifest" },
      { id: "W0-01:m05-live-smoke", category: "live_smoke" },
      { id: "W0-01:m06-live-idempotency", category: "live_idempotency" },
    ],
    commandResults: [
      {
        id: "W0-01:index-manifest",
        category: "index_manifest",
        exitCode: 0,
        stdoutTail: `index manifest verified for ${environmentAlias}`,
        stderrTail: "",
      },
      {
        id: "W0-01:m05-live-smoke",
        category: "live_smoke",
        exitCode: 0,
        stdoutTail: `live smoke ok requestId=${environmentAlias}-m05-summary`,
        stderrTail: "",
      },
      {
        id: "W0-01:m06-live-idempotency",
        category: "live_idempotency",
        exitCode: 0,
        stdoutTail: `idempotency ok requestId=${environmentAlias}-m06-summary`,
        stderrTail: "",
      },
    ],
    failedCommands: [],
    verification: {
      requiredEnvironments: ["TCB_ENV"],
      commandIds: [
        "W0-01:index-manifest",
        "W0-01:m05-live-smoke",
        "W0-01:m06-live-idempotency",
      ],
      liveCommandIds: [
        "W0-01:m05-live-smoke",
        "W0-01:m06-live-idempotency",
      ],
      failedCommandIds: [],
      liveSmokeComplete: true,
    },
  };
}

function cloudBaseEvidenceRefsForFlow(flow) {
  return flow.requiredEvidenceKeys.map((evidenceKey) => ({
    id: `W0-01-CB-${flow.targetId}-${evidenceKey}`,
    evidenceKey,
    sourceType: evidenceKey.includes("owner_conclusion")
      ? "owner_signoff"
      : "cloudbase_live",
    ref: `external-restricted://w0-01-cloudbase/${flow.targetId}/${evidenceKey}`,
    result: "accepted",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
  }));
}

function makeCloudBaseReview(contract) {
  return {
    version: CLOUD_BASE_REVIEW_VERSION,
    reviewedAt: "2026-05-20T12:30:00.000Z",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
    flows: contract.flowTargets.map((flow) => ({
      flowId: flow.targetId,
      evidenceRefs: cloudBaseEvidenceRefsForFlow(flow),
      redactionVerified: true,
      environmentCoverageAccepted: true,
      cleanupVerified: true,
      ownerConclusion: "accepted",
      rawPayloadCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

function fieldCoverage(missingFields = []) {
  return {
    requiredFields: REQUIRED_SAMPLE_FIELDS,
    fields: Object.fromEntries(
      REQUIRED_SAMPLE_FIELDS.map((field) => [
        field,
        {
          covered: !missingFields.includes(field),
          sampleCount: missingFields.includes(field) ? 0 : 2,
          sampleIds: missingFields.includes(field) ? [] : [`${field}-sample`],
        },
      ]),
    ),
    missingFields,
  };
}

function providerSummary(provider) {
  return {
    ok: true,
    provider,
    statusCode: 200,
    request: {
      url: `https://example.test/${provider}?api_key=%5BREDACTED%5D`,
      headers: {
        accept: "application/json",
        authorization: "[REDACTED]",
      },
    },
    sampleCount: 3,
    mappedCount: 3,
    failedCount: 0,
    needsReviewCount: provider === "api_football" ? 1 : 0,
    fieldCoverage: fieldCoverage(),
    manualReviewReasons: provider === "api_football" ? ["events_missing"] : [],
    samples: [
      {
        id: `${provider}:fixture-1`,
        status: "finished",
        stage: "group",
        kickoffAt: "2026-06-11T20:00:00.000Z",
        lockAt: "2026-06-11T19:45:00.000Z",
        homeTeam: { id: "home", name: "Summer Red", code: "RED" },
        awayTeam: { id: "away", name: "Harbor Blue", code: "BLU" },
        hasScore: true,
        score: { home: 2, away: 0 },
        specialEventTypes: ["clean_sheet", "red_card", "late_goal"],
        needsManualReview: provider === "api_football",
        manualReviewReason:
          provider === "api_football" ? "events_missing" : undefined,
        source: {
          provider,
          sourceName: provider,
          sourceMatchId: `${provider}-fixture-1`,
          rawStatus: "FT",
          hasEvents: true,
        },
      },
    ],
  };
}

function makeLiveSampleReport() {
  return {
    version: LIVE_SAMPLE_REPORT_VERSION,
    generatedAt: "2026-05-20T11:20:00.000Z",
    requestedAt: "2026-05-20T11:15:00.000Z",
    ok: true,
    status: "sampled",
    missingEnv: [],
    availableProviders: ["api_football", "football_data_org"],
    missingProviders: [],
    requiredFieldCoverage: fieldCoverage(),
    providers: [
      providerSummary("api_football"),
      providerSummary("football_data_org"),
    ],
    verification: {
      requiredProviders: ["api_football", "football_data_org"],
      sampledProviders: ["api_football", "football_data_org"],
      missingProviders: [],
      requiredFields: REQUIRED_SAMPLE_FIELDS,
      missingFields: [],
      liveSampleComplete: true,
    },
  };
}

function dataSourceEvidenceRefsForTarget(target) {
  return target.requiredEvidenceKeys.map((evidenceKey) => ({
    evidenceKey,
    evidenceId: `w0-02-review-${target.targetId}-${evidenceKey}`,
    sourceType: evidenceKey.includes("owner_conclusion")
      ? "owner_signoff"
      : "provider_live",
    summary: `${target.targetId} ${evidenceKey} accepted`,
  }));
}

function makeDataSourceReview(contract) {
  return {
    version: DATA_SOURCE_REVIEW_VERSION,
    generatedAt: "2026-05-20T12:00:00.000Z",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
    sampledProviders: ["api_football", "football_data_org"],
    requiredFields: REQUIRED_SAMPLE_FIELDS,
    missingProviders: [],
    missingFields: [],
    flows: contract.flowTargets.map((target) => ({
      flowId: target.targetId,
      ownerConclusion: "accepted",
      redactionVerified: true,
      providerCoverageAccepted: true,
      fieldCoverageAccepted: true,
      fallbackDecisionAccepted: true,
      quotaPlanAccepted: true,
      rawPayloadCommitted: false,
      rawEvidenceCommitted: false,
      evidenceRefs: dataSourceEvidenceRefsForTarget(target),
    })),
  };
}

async function acceptedInputs() {
  const [
    liveSmokeContract,
    cloudBaseContract,
    liveSampleContract,
    dataSourceContract,
  ] = await Promise.all([
    buildLiveSmokeReportIntakeContract({ repoRoot }),
    buildW001CloudBaseLiveReviewIntakeContract({ repoRoot }),
    buildLiveSampleReportIntakeContract({ repoRoot }),
    buildW002DataSourceLiveReviewIntakeContract({ repoRoot }),
  ]);
  const devSmokeReport = makeLiveSmokeReport("dev");
  const stagingSmokeReport = makeLiveSmokeReport("staging");
  const cloudBaseReview = makeCloudBaseReview(cloudBaseContract);
  const liveSampleReport = makeLiveSampleReport();
  const dataSourceReview = makeDataSourceReview(dataSourceContract);

  return {
    reports: {
      cloudbase_live_smoke_report_dev: devSmokeReport,
      cloudbase_live_smoke_report_staging: stagingSmokeReport,
      cloudbase_live_review: cloudBaseReview,
      data_source_live_sample_report: liveSampleReport,
      data_source_live_review: dataSourceReview,
    },
    results: {
      cloudbase_live_smoke_report_dev: validateLiveSmokeReport({
        report: devSmokeReport,
        reportPath: DEV_REPORT_PATH,
        contract: liveSmokeContract,
      }),
      cloudbase_live_smoke_report_staging: validateLiveSmokeReport({
        report: stagingSmokeReport,
        reportPath: STAGING_REPORT_PATH,
        contract: liveSmokeContract,
      }),
      cloudbase_live_review: validateW001CloudBaseLiveReview({
        review: cloudBaseReview,
        reviewPath: CLOUD_REVIEW_REPORT_PATH,
        contract: cloudBaseContract,
      }),
      data_source_live_sample_report: validateLiveSampleReport({
        report: liveSampleReport,
        reportPath: LIVE_SAMPLE_REPORT_PATH,
        contract: liveSampleContract,
      }),
      data_source_live_review: validateW002DataSourceLiveReview({
        review: dataSourceReview,
        reviewPath: DATA_REVIEW_REPORT_PATH,
        contract: dataSourceContract,
      }),
    },
  };
}

async function main() {
  const current = await buildV1LaunchW0ExternalSubmissionIntegrity({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, current);
  assert.equal(current.version, "v1-launch-w0-external-submission-integrity-20260520");
  assert.equal(current.project, "夏日足球杯");
  assert.equal(current.releaseDate, "2026-06-11");
  assert.equal(current.generatedAt, "2026-05-20T18:00:00.000+08:00");
  assert.equal(current.status, "blocked_missing_external_reports");
  assert.equal(current.owner, "C/D");
  assert.equal(current.policy.redactedSubmissionGuardOnly, true);
  assert.equal(current.policy.rawEvidenceCommitted, false);
  assert.equal(current.policy.rawPayloadCommitted, false);
  assert.equal(current.policy.generatedReportsAreNotEvidence, true);
  assert.equal(current.policy.doesNotCloseRequirements, true);
  assert.equal(current.policy.validatesResultMatchesReport, true);
  assert.equal(current.policy.canApplyAutomatically, false);
  assert.deepEqual(current.generatedFrom, [
    "ops/release/v1-launch-w0-external-review-draft-pack.json",
    "ops/release/w0-external-closure-readiness.json",
    "ops/release/w0-01-live-smoke-report-intake-contract.json",
    "ops/release/w0-01-cloudbase-live-review-intake-contract.json",
    "ops/release/w0-02-live-sample-report-intake-contract.json",
    "ops/release/w0-02-data-source-live-review-intake-contract.json",
    DEV_REPORT_PATH,
    DEV_RESULT_PATH,
    STAGING_REPORT_PATH,
    STAGING_RESULT_PATH,
    CLOUD_REVIEW_REPORT_PATH,
    CLOUD_REVIEW_RESULT_PATH,
    LIVE_SAMPLE_REPORT_PATH,
    LIVE_SAMPLE_RESULT_PATH,
    DATA_REVIEW_REPORT_PATH,
    DATA_REVIEW_RESULT_PATH,
  ]);
  assert.deepEqual(current.summary, {
    submissionCount: 5,
    missingReportCount: 5,
    missingResultCount: 5,
    resultMismatchCount: 0,
    unsafeReportCount: 0,
    acceptedSubmissionCount: 0,
    candidateDraftIds: [],
    blockedDraftIds: [
      "cloudbase_live_smoke_report_dev",
      "cloudbase_live_smoke_report_staging",
      "cloudbase_live_review",
      "data_source_live_sample_report",
      "data_source_live_review",
    ],
    candidateRequirementIds: [],
    blockedRequirementIds: [
      "cloudbase_live_smoke",
      "data_source_live_sample",
    ],
    canProceedToClosureReadiness: false,
    canProceedToEvidenceIndexWriteback: false,
    stillNoGo: true,
  });
  assert.deepEqual(
    current.submissions.map((submission) => submission.status),
    [
      "blocked_missing_external_report",
      "blocked_missing_external_report",
      "blocked_missing_external_report",
      "blocked_missing_external_report",
      "blocked_missing_external_report",
    ],
  );
  assert.deepEqual(
    current.submissions.map((submission) => submission.reportPath),
    [
      DEV_REPORT_PATH,
      STAGING_REPORT_PATH,
      CLOUD_REVIEW_REPORT_PATH,
      LIVE_SAMPLE_REPORT_PATH,
      DATA_REVIEW_REPORT_PATH,
    ],
  );
  assert.deepEqual(
    current.submissions.map((submission) => submission.resultPath),
    [
      DEV_RESULT_PATH,
      STAGING_RESULT_PATH,
      CLOUD_REVIEW_RESULT_PATH,
      LIVE_SAMPLE_RESULT_PATH,
      DATA_REVIEW_RESULT_PATH,
    ],
  );

  const acceptedInput = await acceptedInputs();
  assert.equal(
    Object.values(acceptedInput.results).every(
      (result) => result.status === "accepted_for_owner_review",
    ),
    true,
  );

  const accepted = await buildV1LaunchW0ExternalSubmissionIntegrity({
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
  assert.equal(accepted.summary.acceptedSubmissionCount, 5);
  assert.deepEqual(accepted.summary.candidateDraftIds, [
    "cloudbase_live_smoke_report_dev",
    "cloudbase_live_smoke_report_staging",
    "cloudbase_live_review",
    "data_source_live_sample_report",
    "data_source_live_review",
  ]);
  assert.deepEqual(accepted.summary.candidateRequirementIds, [
    "cloudbase_live_smoke",
    "data_source_live_sample",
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

  const mismatched = await buildV1LaunchW0ExternalSubmissionIntegrity({
    repoRoot,
    reportOverrides: acceptedInput.reports,
    resultOverrides: {
      ...acceptedInput.results,
      cloudbase_live_smoke_report_dev: {
        ...acceptedInput.results.cloudbase_live_smoke_report_dev,
        blockingReasons: ["hand-edited fake pass"],
      },
    },
  });
  const mismatchedDev = mismatched.submissions.find(
    (submission) => submission.draftId === "cloudbase_live_smoke_report_dev",
  );
  assert.equal(mismatched.status, "blocked_submission_integrity_failed");
  assert.equal(mismatched.summary.resultMismatchCount, 1);
  assert.equal(mismatchedDev.status, "blocked_result_mismatch");
  assert.equal(mismatchedDev.resultMatchesReport, false);
  assert.equal(
    mismatchedDev.blockingReasons.includes(
      "intake result does not match validator output for report",
    ),
    true,
  );

  const resultWithoutReport = await buildV1LaunchW0ExternalSubmissionIntegrity({
    repoRoot,
    resultOverrides: {
      data_source_live_sample_report:
        acceptedInput.results.data_source_live_sample_report,
    },
  });
  const orphan = resultWithoutReport.submissions.find(
    (submission) => submission.draftId === "data_source_live_sample_report",
  );
  assert.equal(resultWithoutReport.status, "blocked_missing_external_reports");
  assert.equal(orphan.status, "blocked_missing_external_report");
  assert.equal(orphan.reportExists, false);
  assert.equal(orphan.resultExists, true);
  assert.equal(
    orphan.blockingReasons.includes("missing external report blocks result trust"),
    true,
  );

  const templateOnly = await buildV1LaunchW0ExternalSubmissionIntegrity({
    repoRoot,
    reportOverrides: {
      ...acceptedInput.reports,
      cloudbase_live_review: {
        ...acceptedInput.reports.cloudbase_live_review,
        templateOnly: true,
      },
    },
    resultOverrides: acceptedInput.results,
  });
  const unsafeTemplate = templateOnly.submissions.find(
    (submission) => submission.draftId === "cloudbase_live_review",
  );
  assert.equal(templateOnly.status, "blocked_submission_integrity_failed");
  assert.equal(templateOnly.summary.unsafeReportCount, 1);
  assert.equal(unsafeTemplate.status, "blocked_unsafe_external_report");

  const sensitive = await buildV1LaunchW0ExternalSubmissionIntegrity({
    repoRoot,
    reportOverrides: {
      ...acceptedInput.reports,
      data_source_live_review: {
        ...acceptedInput.reports.data_source_live_review,
        providerConsole: "Authorization: Bearer raw-token API_KEY=raw-key",
      },
    },
    resultOverrides: acceptedInput.results,
  });
  const unsafeSensitive = sensitive.submissions.find(
    (submission) => submission.draftId === "data_source_live_review",
  );
  assert.equal(sensitive.status, "blocked_submission_integrity_failed");
  assert.equal(sensitive.summary.unsafeReportCount, 1);
  assert.equal(unsafeSensitive.status, "blocked_unsafe_external_report");
  assert.equal(unsafeSensitive.canCloseRequirement, false);

  const { stdout } = await execFileAsync(process.execPath, [
    scriptPath,
    "--print",
  ]);
  assert.deepEqual(JSON.parse(stdout), current);

  const serialized = JSON.stringify(current);
  assert.doesNotMatch(serialized, /API_KEY|SECRET|TOKEN|authorization|session_key|openid|unionid|1[3-9]\d{9}/i);
  assert.doesNotMatch(serialized, /ops\/playtest\/.*\/evidence\//);
  assert.doesNotMatch(serialized, /FIFA|World Cup|投注|下注|博彩/i);
}

await main();
