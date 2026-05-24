import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildW304StagingLoadReviewIntakeContract,
  validateW304StagingLoadReview,
} from "./w3-04-staging-load-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/w3-04-staging-load-review-intake-contract.json",
);

const requiredRequirementIds = [
  "cloudbase_staging_environment",
  "unique_indexes_deployed",
  "transaction_retry_behavior",
  "duplicate_trigger_idempotency",
  "partial_failure_retry",
  "latency_error_budget",
  "rollback_plan",
];

function sourceTypeForEvidenceKey(evidenceKey) {
  if (
    evidenceKey.includes("owner") ||
    evidenceKey.includes("operator") ||
    evidenceKey.includes("rollback") ||
    evidenceKey.includes("cleanup")
  ) {
    return "owner_signoff";
  }

  if (
    evidenceKey.includes("index") ||
    evidenceKey.includes("environment") ||
    evidenceKey.includes("w0_01")
  ) {
    return "cloudbase_live";
  }

  return "staging_live";
}

function evidenceRefsForRequirement(requirement) {
  return requirement.requiredEvidenceKeys.map((evidenceKey) => ({
    id: `W3-04-LOAD-${requirement.targetId}-${evidenceKey}`,
    evidenceKey,
    sourceType: sourceTypeForEvidenceKey(evidenceKey),
    ref: `external-restricted://w3-04-staging-load/${requirement.targetId}/${evidenceKey}`,
    result: "accepted",
    rawMetricsCommitted: false,
    rawEvidenceCommitted: false,
  }));
}

function makeAcceptedReview(contract) {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    reviewedAt: "2026-05-19T19:00:00.000Z",
    rawMetricsCommitted: false,
    rawEvidenceCommitted: false,
    requirements: contract.requirementTargets.map((requirement) => ({
      requirementId: requirement.targetId,
      evidenceRefs: evidenceRefsForRequirement(requirement),
      redactionVerified: true,
      metricSummaryAccepted: true,
      rollbackVerified: true,
      ownerConclusion: "accepted",
      rawMetricsCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

async function main() {
  const contract = await buildW304StagingLoadReviewIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(
    contract.version,
    "w3-04-staging-load-review-intake-contract-20260519",
  );
  assert.equal(contract.status, "awaiting_staging_load_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.equal(contract.taskId, "W3-04");
  assert.deepEqual(contract.requiredRequirementIds, requiredRequirementIds);
  assert.equal(contract.requiredProductionRequirementIds.length, requiredRequirementIds.length);
  assert.equal(contract.requirementTargets.length, requiredRequirementIds.length);
  assert.equal(contract.releaseGateRefs.rawMetricsCommitted, false);
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);

  for (const requirementId of requiredRequirementIds) {
    const target = contract.requirementTargets.find(
      (requirement) => requirement.targetId === requirementId,
    );

    assert.ok(target, `missing requirement target: ${requirementId}`);
    assert.equal(target.requiredForProduction, true);
    assert.equal(target.requiredEvidenceKeys.length > 0, true);
    assert.equal(
      target.requiredEvidenceKeys.some((key) => key.includes("owner_conclusion")),
      true,
      `${requirementId} should require owner conclusion evidence`,
    );
    assert.equal(
      target.outputRefs.includes(
        "ops/release/w3-04-staging-load-review-intake-contract.json",
      ),
      true,
      `${requirementId} should cite the staging load review intake contract`,
    );
    assert.equal(
      target.outputRefs.includes(
        "ops/release/w3-04-staging-load-review-intake-result.json",
      ),
      true,
      `${requirementId} should cite the staging load review intake result`,
    );
  }

  const accepted = validateW304StagingLoadReview({
    review: makeAcceptedReview(contract),
    reviewPath: "ops/release/w3-04-staging-load-review-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_owner_review");
  assert.equal(accepted.canUpdateEvidenceIndex, true);
  assert.equal(accepted.canCloseStagingLoadGate, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(
    accepted.indexUpdates.map((item) => [item.targetId, item.status]),
    requiredRequirementIds.map((requirementId) => [
      requirementId,
      "candidate_evidence_ready",
    ]),
  );

  const templateOnly = makeAcceptedReview(contract);
  templateOnly.status = "draft_template_not_evidence";
  templateOnly.templateOnly = true;

  const templateBlocked = validateW304StagingLoadReview({
    review: templateOnly,
    reviewPath: "ops/release/w3-04-staging-load-review-intake-report.json",
    contract,
  });

  assert.equal(templateBlocked.status, "blocked_unsafe_review_record");
  assert.equal(templateBlocked.canUpdateEvidenceIndex, false);
  assert.equal(templateBlocked.canCloseStagingLoadGate, false);
  assert.ok(
    templateBlocked.blockingReasons.includes(
      "review is a template skeleton, not staging load evidence",
    ),
  );
  assert.deepEqual(
    templateBlocked.indexUpdates.map((item) => item.status),
    requiredRequirementIds.map(() => "blocked"),
  );

  const placeholderOnly = makeAcceptedReview(contract);
  placeholderOnly.requirements[0].evidenceRefs[0].ref =
    "<redacted staging load request id>";

  const placeholderBlocked = validateW304StagingLoadReview({
    review: placeholderOnly,
    reviewPath: "ops/release/w3-04-staging-load-review-intake-report.json",
    contract,
  });

  assert.equal(placeholderBlocked.status, "blocked_unsafe_review_record");
  assert.equal(placeholderBlocked.canUpdateEvidenceIndex, false);
  assert.equal(placeholderBlocked.canCloseStagingLoadGate, false);
  assert.ok(
    placeholderBlocked.blockingReasons.includes(
      "review contains unresolved template placeholders",
    ),
  );
  assert.deepEqual(
    placeholderBlocked.indexUpdates.map((item) => item.status),
    requiredRequirementIds.map(() => "blocked"),
  );

  const tempDir = await mkdtemp(
    path.join(tmpdir(), "w3-staging-load-review-intake-"),
  );
  const reviewPath = path.join(
    tempDir,
    "w3-04-staging-load-review-intake-report.json",
  );
  const resultPath = path.join(
    tempDir,
    "w3-04-staging-load-review-intake-result.json",
  );

  await writeFile(
    reviewPath,
    `${JSON.stringify(makeAcceptedReview(contract), null, 2)}\n`,
  );

  execFileSync(
    process.execPath,
    [
      "tools/release/w3-04-staging-load-review-intake.mjs",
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
    "w3-04-staging-load-review-intake-result-20260519",
  );
  assert.equal(cliResult.status, "accepted_for_owner_review");
  assert.equal(cliResult.canUpdateEvidenceIndex, true);
  assert.equal(cliResult.canCloseStagingLoadGate, true);
  assert.equal(cliResult.reviewPath, reviewPath);

  const partialReview = makeAcceptedReview(contract);
  const latency = partialReview.requirements.find(
    (requirement) => requirement.requirementId === "latency_error_budget",
  );
  latency.evidenceRefs = latency.evidenceRefs.filter(
    (evidence) => evidence.evidenceKey !== "staging_p95_duration",
  );
  latency.ownerConclusion = "needs_review";

  const partial = validateW304StagingLoadReview({
    review: partialReview,
    reviewPath: "ops/release/w3-04-staging-load-review-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_owner_review");
  assert.equal(partial.canUpdateEvidenceIndex, true);
  assert.equal(partial.canCloseStagingLoadGate, false);
  assert.ok(partial.blockingReasons.includes("missing evidence: staging_p95_duration"));
  assert.ok(
    partial.blockingReasons.includes(
      "requirement latency_error_budget owner conclusion is not accepted",
    ),
  );
  assert.equal(
    partial.indexUpdates.find((item) => item.targetId === "latency_error_budget").status,
    "candidate_partial_evidence_ready",
  );

  const metricsRejected = makeAcceptedReview(contract);
  metricsRejected.requirements.find(
    (requirement) => requirement.requirementId === "latency_error_budget",
  ).metricSummaryAccepted = false;

  const metricsBlocked = validateW304StagingLoadReview({
    review: metricsRejected,
    reviewPath: "ops/release/w3-04-staging-load-review-intake-report.json",
    contract,
  });

  assert.equal(metricsBlocked.canUpdateEvidenceIndex, true);
  assert.equal(metricsBlocked.canCloseStagingLoadGate, false);
  assert.ok(
    metricsBlocked.blockingReasons.includes(
      "requirement latency_error_budget metric summary is not accepted",
    ),
  );

  const rollbackRejected = makeAcceptedReview(contract);
  rollbackRejected.requirements.find(
    (requirement) => requirement.requirementId === "rollback_plan",
  ).rollbackVerified = false;

  const rollbackBlocked = validateW304StagingLoadReview({
    review: rollbackRejected,
    reviewPath: "ops/release/w3-04-staging-load-review-intake-report.json",
    contract,
  });

  assert.equal(rollbackBlocked.canUpdateEvidenceIndex, true);
  assert.equal(rollbackBlocked.canCloseStagingLoadGate, false);
  assert.ok(
    rollbackBlocked.blockingReasons.includes(
      "requirement rollback_plan rollback verification is missing",
    ),
  );

  const unsafe = makeAcceptedReview(contract);
  unsafe.requirements[0].evidenceRefs[0].ref =
    "ops/playtest/m15-gui-qa/evidence/load-result.csv";
  unsafe.requirements[5].notes =
    "raw load metrics include database export and direct user rows";

  const rejected = validateW304StagingLoadReview({
    review: unsafe,
    reviewPath: "ops/release/w3-04-staging-load-review-intake-report.json",
    contract,
  });

  assert.equal(rejected.status, "blocked_unsafe_review_record");
  assert.equal(rejected.canUpdateEvidenceIndex, false);
  assert.equal(rejected.canCloseStagingLoadGate, false);
  assert.ok(
    rejected.blockingReasons.includes(
      "review contains raw load evidence or sensitive content",
    ),
  );

  const serializedContract = JSON.stringify(contract);
  assert.match(serializedContract, /latency_error_budget/);
  assert.doesNotMatch(serializedContract, /sid=|ops\/playtest\/.*\/evidence\//i);
  assert.doesNotMatch(
    serializedContract,
    /API_KEY|SECRET|TOKEN|SESSION_KEY|PASSWORD|openid|unionid|1[3-9]\d{9}/i,
  );
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i);
}

await main();
