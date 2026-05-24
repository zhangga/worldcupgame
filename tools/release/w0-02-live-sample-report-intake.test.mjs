import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REPORT_VERSION,
  buildLiveSampleReportIntakeContract,
  validateLiveSampleReport,
} from "./w0-02-live-sample-report-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/w0-02-live-sample-report-intake-contract.json",
);

const REQUIRED_FIELDS = [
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

function fieldCoverage(missingFields = []) {
  const fields = Object.fromEntries(
    REQUIRED_FIELDS.map((field) => [
      field,
      {
        covered: !missingFields.includes(field),
        sampleCount: missingFields.includes(field) ? 0 : 2,
        sampleIds: missingFields.includes(field) ? [] : [`${field}-sample`],
      },
    ]),
  );

  return {
    requiredFields: REQUIRED_FIELDS,
    fields,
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

function makeCompleteReport() {
  return {
    version: ACCEPTED_REPORT_VERSION,
    generatedAt: "2026-05-19T11:20:00.000Z",
    requestedAt: "2026-05-19T11:15:00.000Z",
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
      requiredFields: REQUIRED_FIELDS,
      missingFields: [],
      liveSampleComplete: true,
    },
  };
}

async function main() {
  const contract = await buildLiveSampleReportIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(contract.version, "w0-02-live-sample-report-intake-contract-20260519");
  assert.equal(contract.status, "awaiting_real_live_sample_report");
  assert.equal(contract.acceptedReportVersion, ACCEPTED_REPORT_VERSION);
  assert.deepEqual(contract.requiredProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.deepEqual(contract.requiredFields, REQUIRED_FIELDS);
  assert.deepEqual(contract.expectedReportPaths, [
    "ops/data-source/w0-02-live-sample-report.json",
  ]);
  assert.deepEqual(
    contract.flowMappings.map((flow) => flow.flowId),
    [
      "credential_readiness",
      "api_football_fixture_sample",
      "football_data_backup_sample",
      "cross_source_field_coverage",
      "manual_review_degradation",
      "quota_and_rate_limit_plan",
      "sanitized_report_storage",
    ],
  );
  assert.equal(
    contract.releaseGateRefs.evidenceIndexPath,
    "ops/release/w0-02-data-source-live-evidence-index.json",
  );
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReportOnly, true);

  const accepted = validateLiveSampleReport({
    report: makeCompleteReport(),
    reportPath: "ops/data-source/w0-02-live-sample-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_owner_review");
  assert.equal(accepted.canUpdateEvidenceIndex, true);
  assert.equal(accepted.canCloseProductionGate, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(accepted.providerSummary, {
    sampledProviders: ["api_football", "football_data_org"],
    missingProviders: [],
    missingFields: [],
  });
  assert.deepEqual(
    accepted.flowUpdates.map((flow) => [flow.flowId, flow.status]),
    [
      ["credential_readiness", "candidate_evidence_ready"],
      ["api_football_fixture_sample", "candidate_evidence_ready"],
      ["football_data_backup_sample", "candidate_evidence_ready"],
      ["cross_source_field_coverage", "candidate_evidence_ready"],
      ["manual_review_degradation", "candidate_evidence_ready"],
      ["quota_and_rate_limit_plan", "candidate_evidence_ready"],
      ["sanitized_report_storage", "candidate_evidence_ready"],
    ],
  );

  const templateOnly = makeCompleteReport();
  templateOnly.templateOnly = true;
  const templateBlocked = validateLiveSampleReport({
    report: templateOnly,
    reportPath: "ops/data-source/w0-02-live-sample-report.json",
    contract,
  });

  assert.equal(templateBlocked.status, "blocked_missing_live_sample_report");
  assert.equal(templateBlocked.canUpdateEvidenceIndex, false);
  assert.equal(templateBlocked.canCloseProductionGate, false);
  assert.ok(
    templateBlocked.blockingReasons.includes(
      "report is a template skeleton, not data-source live evidence",
    ),
  );
  assert.ok(templateBlocked.flowUpdates.every((flow) => flow.status === "blocked"));

  const placeholderOnly = makeCompleteReport();
  placeholderOnly.providers[0].samples[0].id = "<redacted provider sample id>";
  const placeholderBlocked = validateLiveSampleReport({
    report: placeholderOnly,
    reportPath: "ops/data-source/w0-02-live-sample-report.json",
    contract,
  });

  assert.equal(placeholderBlocked.status, "blocked_missing_live_sample_report");
  assert.equal(placeholderBlocked.canUpdateEvidenceIndex, false);
  assert.equal(placeholderBlocked.canCloseProductionGate, false);
  assert.ok(
    placeholderBlocked.blockingReasons.includes(
      "report contains unresolved template placeholders",
    ),
  );
  assert.ok(placeholderBlocked.flowUpdates.every((flow) => flow.status === "blocked"));

  const tempDir = await mkdtemp(path.join(tmpdir(), "w0-02-live-sample-intake-"));
  const reportPath = path.join(tempDir, "w0-02-live-sample-report.json");
  const resultPath = path.join(tempDir, "w0-02-live-sample-report-intake-result.json");
  await writeFile(reportPath, `${JSON.stringify(makeCompleteReport(), null, 2)}\n`);
  execFileSync("node", [
    "tools/release/w0-02-live-sample-report-intake.mjs",
    "--validate",
    reportPath,
    "--output",
    resultPath,
  ], { cwd: repoRoot, stdio: "pipe" });
  const cliResult = JSON.parse(await readFile(resultPath, "utf8"));

  assert.equal(cliResult.version, "w0-02-live-sample-report-intake-result-20260519");
  assert.equal(cliResult.status, "accepted_for_owner_review");
  assert.equal(cliResult.canUpdateEvidenceIndex, true);
  assert.equal(cliResult.canCloseProductionGate, true);
  assert.equal(cliResult.reportPath, reportPath);

  const partialReport = {
    ...makeCompleteReport(),
    ok: false,
    status: "partial_sampled",
    missingEnv: ["FOOTBALL_DATA_TOKEN"],
    availableProviders: ["api_football"],
    missingProviders: ["football_data_org"],
    requiredFieldCoverage: fieldCoverage(["late_goal", "needs_review"]),
    providers: [providerSummary("api_football")],
    verification: {
      requiredProviders: ["api_football", "football_data_org"],
      sampledProviders: ["api_football"],
      missingProviders: ["football_data_org"],
      requiredFields: REQUIRED_FIELDS,
      missingFields: ["late_goal", "needs_review"],
      liveSampleComplete: false,
    },
  };
  const partial = validateLiveSampleReport({
    report: partialReport,
    reportPath: "ops/data-source/w0-02-live-sample-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_owner_review");
  assert.equal(partial.canUpdateEvidenceIndex, true);
  assert.equal(partial.canCloseProductionGate, false);
  assert.ok(partial.blockingReasons.includes("missing provider: football_data_org"));
  assert.ok(partial.blockingReasons.includes("missing required field: late_goal"));
  assert.ok(partial.blockingReasons.includes("verification.liveSampleComplete is not true"));
  assert.deepEqual(
    partial.flowUpdates.map((flow) => [flow.flowId, flow.status]),
    [
      ["credential_readiness", "blocked"],
      ["api_football_fixture_sample", "candidate_partial_evidence_ready"],
      ["football_data_backup_sample", "blocked"],
      ["cross_source_field_coverage", "blocked"],
      ["manual_review_degradation", "candidate_owner_review_required"],
      ["quota_and_rate_limit_plan", "candidate_partial_evidence_ready"],
      ["sanitized_report_storage", "candidate_partial_evidence_ready"],
    ],
  );

  const blocked = validateLiveSampleReport({
    report: {
      ...partialReport,
      status: "blocked_missing_credentials",
      availableProviders: [],
      providers: [],
      verification: {
        ...partialReport.verification,
        sampledProviders: [],
      },
    },
    reportPath: "ops/data-source/w0-02-live-sample-report.json",
    contract,
  });

  assert.equal(blocked.status, "blocked_missing_live_sample_report");
  assert.equal(blocked.canUpdateEvidenceIndex, false);
  assert.equal(blocked.canCloseProductionGate, false);
  assert.ok(blocked.blockingReasons.includes("no provider samples available"));

  const unsafe = makeCompleteReport();
  unsafe.providers[0].request.headers.authorization = "Bearer raw-provider-token";
  unsafe.providers[0].request.url = "https://example.test/fixtures?api_key=raw-provider-key";

  const rejected = validateLiveSampleReport({
    report: unsafe,
    reportPath: "ops/data-source/w0-02-live-sample-report.json",
    contract,
  });

  assert.equal(rejected.canUpdateEvidenceIndex, false);
  assert.ok(rejected.blockingReasons.includes("report contains raw sensitive or banned content"));

  const serializedContract = JSON.stringify(contract);
  assert.match(serializedContract, /w0-02-live-sample-report\.json/);
  assert.doesNotMatch(serializedContract, /raw-provider|session_key|openid|unionid|1[3-9]\d{9}/i);
  assert.doesNotMatch(serializedContract, /ops\/playtest\/.*\/evidence\//);
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i);
}

await main();
