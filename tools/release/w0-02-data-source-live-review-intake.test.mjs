import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildW002DataSourceLiveReviewIntakeContract,
  validateW002DataSourceLiveReview,
} from "./w0-02-data-source-live-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/w0-02-data-source-live-review-intake-contract.json",
);

const REQUIRED_FLOW_IDS = [
  "credential_readiness",
  "api_football_fixture_sample",
  "football_data_backup_sample",
  "cross_source_field_coverage",
  "manual_review_degradation",
  "quota_and_rate_limit_plan",
  "sanitized_report_storage",
];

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

function evidenceRefsForTarget(target, { missingLast = false } = {}) {
  const keys = missingLast
    ? target.requiredEvidenceKeys.slice(0, -1)
    : target.requiredEvidenceKeys;

  return keys.map((evidenceKey) => ({
    evidenceKey,
    evidenceId: `w0-02-review-${target.targetId}-${evidenceKey}`,
    sourceType: evidenceKey.includes("owner_conclusion")
      ? "owner_signoff"
      : "provider_live",
    summary: `${target.targetId} ${evidenceKey} accepted`,
  }));
}

function makeAcceptedReview(contract) {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    generatedAt: "2026-05-19T12:00:00.000Z",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
    sampledProviders: ["api_football", "football_data_org"],
    requiredFields: REQUIRED_FIELDS,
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
      evidenceRefs: evidenceRefsForTarget(target),
    })),
  };
}

async function main() {
  const contract = await buildW002DataSourceLiveReviewIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(
    contract.version,
    "w0-02-data-source-live-review-intake-contract-20260519",
  );
  assert.equal(contract.status, "awaiting_data_source_live_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.deepEqual(contract.requiredFlowIds, REQUIRED_FLOW_IDS);
  assert.deepEqual(contract.requiredProviders, [
    "api_football",
    "football_data_org",
  ]);
  assert.deepEqual(contract.requiredFields, REQUIRED_FIELDS);
  assert.equal(
    contract.releaseGateRefs.evidenceIndexPath,
    "ops/release/w0-02-data-source-live-evidence-index.json",
  );
  assert.equal(contract.releaseGateRefs.rawPayloadCommitted, false);
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);
  assert.deepEqual(
    contract.flowTargets.map((target) => target.targetId),
    REQUIRED_FLOW_IDS,
  );
  assert.equal(
    contract.flowTargets.every((target) =>
      target.outputRefs.includes(
        "ops/release/w0-02-data-source-live-review-intake-contract.json",
      ),
    ),
    true,
  );
  assert.equal(
    contract.flowTargets.every((target) =>
      target.outputRefs.includes(
        "ops/release/w0-02-data-source-live-review-intake-result.json",
      ),
    ),
    true,
  );
  assert.ok(
    contract.requiredEvidenceKeys.includes("owner_conclusion_credential_readiness"),
  );
  assert.ok(
    contract.requiredEvidenceKeys.includes("primary_provider_credential_available"),
  );
  assert.ok(
    contract.requiredEvidenceKeys.includes("required_field_coverage_live_summary"),
  );

  const accepted = validateW002DataSourceLiveReview({
    review: makeAcceptedReview(contract),
    reviewPath: "ops/release/w0-02-data-source-live-review-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_owner_review");
  assert.equal(accepted.canUpdateEvidenceIndex, true);
  assert.equal(accepted.canCloseDataSourceLiveGate, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(accepted.evidenceSummary.readyFlowIds, REQUIRED_FLOW_IDS);
  assert.deepEqual(
    accepted.indexUpdates.map((item) => [item.targetId, item.status]),
    REQUIRED_FLOW_IDS.map((flowId) => [flowId, "candidate_evidence_ready"]),
  );

  const templateOnly = makeAcceptedReview(contract);
  templateOnly.status = "draft_template_not_evidence";
  templateOnly.templateOnly = true;

  const templateBlocked = validateW002DataSourceLiveReview({
    review: templateOnly,
    reviewPath: "ops/release/w0-02-data-source-live-review-intake-report.json",
    contract,
  });

  assert.equal(templateBlocked.status, "blocked_unsafe_review_record");
  assert.equal(templateBlocked.canUpdateEvidenceIndex, false);
  assert.equal(templateBlocked.canCloseDataSourceLiveGate, false);
  assert.ok(
    templateBlocked.blockingReasons.includes(
      "review is a template skeleton, not data-source live evidence",
    ),
  );
  assert.equal(
    templateBlocked.indexUpdates.every((item) => item.status === "blocked"),
    true,
  );

  const placeholderOnly = makeAcceptedReview(contract);
  placeholderOnly.flows[0].notes = "<redacted provider status>";

  const placeholderBlocked = validateW002DataSourceLiveReview({
    review: placeholderOnly,
    reviewPath: "ops/release/w0-02-data-source-live-review-intake-report.json",
    contract,
  });

  assert.equal(placeholderBlocked.status, "blocked_unsafe_review_record");
  assert.equal(placeholderBlocked.canUpdateEvidenceIndex, false);
  assert.equal(placeholderBlocked.canCloseDataSourceLiveGate, false);
  assert.ok(
    placeholderBlocked.blockingReasons.includes(
      "review contains unresolved template placeholders",
    ),
  );
  assert.equal(
    placeholderBlocked.indexUpdates.every((item) => item.status === "blocked"),
    true,
  );

  const tempDir = await mkdtemp(
    path.join(tmpdir(), "w0-02-data-source-review-intake-"),
  );
  const reviewPath = path.join(
    tempDir,
    "w0-02-data-source-live-review-intake-report.json",
  );
  const resultPath = path.join(
    tempDir,
    "w0-02-data-source-live-review-intake-result.json",
  );
  await writeFile(
    reviewPath,
    `${JSON.stringify(makeAcceptedReview(contract), null, 2)}\n`,
  );
  execFileSync(
    "node",
    [
      "tools/release/w0-02-data-source-live-review-intake.mjs",
      "--validate",
      reviewPath,
      "--output",
      resultPath,
    ],
    { cwd: repoRoot, stdio: "pipe" },
  );
  const cliResult = JSON.parse(await readFile(resultPath, "utf8"));

  assert.equal(
    cliResult.version,
    "w0-02-data-source-live-review-intake-result-20260519",
  );
  assert.equal(cliResult.status, "accepted_for_owner_review");
  assert.equal(cliResult.canUpdateEvidenceIndex, true);
  assert.equal(cliResult.canCloseDataSourceLiveGate, true);
  assert.equal(cliResult.reviewPath, reviewPath);

  const partialReview = makeAcceptedReview(contract);
  partialReview.missingFields = ["late_goal"];
  partialReview.flows = partialReview.flows.map((flow) =>
    flow.flowId === "cross_source_field_coverage"
      ? {
          ...flow,
          fieldCoverageAccepted: false,
          evidenceRefs: evidenceRefsForTarget(
            contract.flowTargets.find(
              (target) => target.targetId === "cross_source_field_coverage",
            ),
            { missingLast: true },
          ),
        }
      : flow,
  );

  const partial = validateW002DataSourceLiveReview({
    review: partialReview,
    reviewPath: "ops/release/w0-02-data-source-live-review-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_owner_review");
  assert.equal(partial.canUpdateEvidenceIndex, true);
  assert.equal(partial.canCloseDataSourceLiveGate, false);
  assert.ok(partial.blockingReasons.includes("missing field: late_goal"));
  assert.ok(
    partial.blockingReasons.includes(
      "flow cross_source_field_coverage field coverage is not accepted",
    ),
  );
  assert.ok(
    partial.indexUpdates.some(
      (item) =>
        item.targetId === "cross_source_field_coverage" &&
        item.status === "candidate_partial_evidence_ready",
    ),
  );

  const unsafe = makeAcceptedReview(contract);
  unsafe.providerConsole = "Authorization: Bearer raw-token API_KEY=raw-key";

  const rejected = validateW002DataSourceLiveReview({
    review: unsafe,
    reviewPath: "ops/release/w0-02-data-source-live-review-intake-report.json",
    contract,
  });

  assert.equal(rejected.canUpdateEvidenceIndex, false);
  assert.equal(rejected.canCloseDataSourceLiveGate, false);
  assert.ok(
    rejected.blockingReasons.includes(
      "review contains raw provider evidence or sensitive content",
    ),
  );

  const serializedContract = JSON.stringify(contract);
  assert.doesNotMatch(
    serializedContract,
    /API_KEY|SECRET|TOKEN|authorization|openid|unionid|1[3-9]\d{9}/i,
  );
  assert.doesNotMatch(serializedContract, /ops\/playtest\/.*\/evidence\//);
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i);
}

await main();
