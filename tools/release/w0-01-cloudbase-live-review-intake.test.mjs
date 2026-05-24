import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildW001CloudBaseLiveReviewIntakeContract,
  validateW001CloudBaseLiveReview,
} from "./w0-01-cloudbase-live-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/w0-01-cloudbase-live-review-intake-contract.json",
);

const requiredFlowIds = [
  "index_manifest_deployment",
  "cloudbase_core_smoke",
  "idempotency_transactions",
  "remote_configs_live",
  "admin_settlement_ops_live",
  "auth_group_session_live",
  "poster_ad_leaderboard_live",
  "rollback_and_cleanup",
];

function sourceTypeForEvidenceKey(evidenceKey) {
  if (
    evidenceKey.includes("owner") ||
    evidenceKey.includes("signoff") ||
    evidenceKey.includes("cleanup") ||
    evidenceKey.includes("rollback") ||
    evidenceKey.includes("no_go")
  ) {
    return "owner_signoff";
  }

  if (evidenceKey.includes("dev")) {
    return "cloudbase_dev";
  }

  return "cloudbase_staging";
}

function evidenceRefsForFlow(flow) {
  return flow.requiredEvidenceKeys.map((evidenceKey) => ({
    id: `W0-01-CB-${flow.targetId}-${evidenceKey}`,
    evidenceKey,
    sourceType: sourceTypeForEvidenceKey(evidenceKey),
    ref: `external-restricted://w0-01-cloudbase/${flow.targetId}/${evidenceKey}`,
    result: "accepted",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
  }));
}

function makeAcceptedReview(contract) {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    reviewedAt: "2026-05-19T20:30:00.000Z",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
    flows: contract.flowTargets.map((flow) => ({
      flowId: flow.targetId,
      evidenceRefs: evidenceRefsForFlow(flow),
      redactionVerified: true,
      environmentCoverageAccepted: true,
      cleanupVerified: true,
      ownerConclusion: "accepted",
      rawPayloadCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

async function main() {
  const contract = await buildW001CloudBaseLiveReviewIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(
    contract.version,
    "w0-01-cloudbase-live-review-intake-contract-20260519",
  );
  assert.equal(contract.status, "awaiting_cloudbase_live_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.equal(contract.taskId, "W0-01");
  assert.deepEqual(contract.requiredFlowIds, requiredFlowIds);
  assert.equal(contract.requiredProductionFlowIds.length, requiredFlowIds.length);
  assert.equal(contract.flowTargets.length, requiredFlowIds.length);
  assert.equal(contract.releaseGateRefs.rawPayloadCommitted, false);
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);

  for (const flowId of requiredFlowIds) {
    const target = contract.flowTargets.find((flow) => flow.targetId === flowId);

    assert.ok(target, `missing flow target: ${flowId}`);
    assert.equal(target.requiredForProduction, true);
    assert.equal(target.requiredEvidenceKeys.length > 0, true);
    assert.equal(
      target.requiredEvidenceKeys.some((key) => key.includes("owner_conclusion")),
      true,
      `${flowId} should require owner conclusion evidence`,
    );
    assert.equal(
      target.outputRefs.includes(
        "ops/release/w0-01-cloudbase-live-review-intake-contract.json",
      ),
      true,
      `${flowId} should cite the CloudBase live review intake contract`,
    );
    assert.equal(
      target.outputRefs.includes(
        "ops/release/w0-01-cloudbase-live-review-intake-result.json",
      ),
      true,
      `${flowId} should cite the CloudBase live review intake result`,
    );
  }

  const accepted = validateW001CloudBaseLiveReview({
    review: makeAcceptedReview(contract),
    reviewPath: "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_owner_review");
  assert.equal(accepted.canUpdateEvidenceIndex, true);
  assert.equal(accepted.canCloseCloudBaseLiveGate, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(
    accepted.indexUpdates.map((item) => [item.targetId, item.status]),
    requiredFlowIds.map((flowId) => [flowId, "candidate_evidence_ready"]),
  );

  const templateOnly = makeAcceptedReview(contract);
  templateOnly.status = "draft_template_not_evidence";
  templateOnly.templateOnly = true;

  const templateBlocked = validateW001CloudBaseLiveReview({
    review: templateOnly,
    reviewPath: "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    contract,
  });

  assert.equal(templateBlocked.status, "blocked_unsafe_review_record");
  assert.equal(templateBlocked.canUpdateEvidenceIndex, false);
  assert.equal(templateBlocked.canCloseCloudBaseLiveGate, false);
  assert.ok(
    templateBlocked.blockingReasons.includes(
      "review is a template skeleton, not CloudBase live evidence",
    ),
  );
  assert.equal(
    templateBlocked.indexUpdates.every((item) => item.status === "blocked"),
    true,
  );

  const placeholderOnly = makeAcceptedReview(contract);
  placeholderOnly.flows[0].notes = "<redacted requestId summary>";

  const placeholderBlocked = validateW001CloudBaseLiveReview({
    review: placeholderOnly,
    reviewPath: "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    contract,
  });

  assert.equal(placeholderBlocked.status, "blocked_unsafe_review_record");
  assert.equal(placeholderBlocked.canUpdateEvidenceIndex, false);
  assert.equal(placeholderBlocked.canCloseCloudBaseLiveGate, false);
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
    path.join(tmpdir(), "w0-cloudbase-live-review-intake-"),
  );
  const reviewPath = path.join(
    tempDir,
    "w0-01-cloudbase-live-review-intake-report.json",
  );
  const resultPath = path.join(
    tempDir,
    "w0-01-cloudbase-live-review-intake-result.json",
  );

  await writeFile(
    reviewPath,
    `${JSON.stringify(makeAcceptedReview(contract), null, 2)}\n`,
  );

  execFileSync(
    process.execPath,
    [
      "tools/release/w0-01-cloudbase-live-review-intake.mjs",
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
    "w0-01-cloudbase-live-review-intake-result-20260519",
  );
  assert.equal(cliResult.status, "accepted_for_owner_review");
  assert.equal(cliResult.canUpdateEvidenceIndex, true);
  assert.equal(cliResult.canCloseCloudBaseLiveGate, true);
  assert.equal(cliResult.reviewPath, reviewPath);

  const partialReview = makeAcceptedReview(contract);
  const remoteConfig = partialReview.flows.find(
    (flow) => flow.flowId === "remote_configs_live",
  );
  remoteConfig.evidenceRefs = remoteConfig.evidenceRefs.filter(
    (evidence) => evidence.evidenceKey !== "remoteConfigs_live_read_request_ids",
  );
  remoteConfig.ownerConclusion = "needs_review";

  const partial = validateW001CloudBaseLiveReview({
    review: partialReview,
    reviewPath: "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_owner_review");
  assert.equal(partial.canUpdateEvidenceIndex, true);
  assert.equal(partial.canCloseCloudBaseLiveGate, false);
  assert.ok(partial.blockingReasons.includes("missing evidence: remoteConfigs_live_read_request_ids"));
  assert.ok(
    partial.blockingReasons.includes(
      "flow remote_configs_live owner conclusion is not accepted",
    ),
  );
  assert.equal(
    partial.indexUpdates.find((item) => item.targetId === "remote_configs_live").status,
    "candidate_partial_evidence_ready",
  );

  const environmentRejected = makeAcceptedReview(contract);
  environmentRejected.flows.find(
    (flow) => flow.flowId === "cloudbase_core_smoke",
  ).environmentCoverageAccepted = false;

  const environmentBlocked = validateW001CloudBaseLiveReview({
    review: environmentRejected,
    reviewPath: "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    contract,
  });

  assert.equal(environmentBlocked.canUpdateEvidenceIndex, true);
  assert.equal(environmentBlocked.canCloseCloudBaseLiveGate, false);
  assert.ok(
    environmentBlocked.blockingReasons.includes(
      "flow cloudbase_core_smoke environment coverage is not accepted",
    ),
  );

  const cleanupRejected = makeAcceptedReview(contract);
  cleanupRejected.flows.find(
    (flow) => flow.flowId === "rollback_and_cleanup",
  ).cleanupVerified = false;

  const cleanupBlocked = validateW001CloudBaseLiveReview({
    review: cleanupRejected,
    reviewPath: "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    contract,
  });

  assert.equal(cleanupBlocked.canUpdateEvidenceIndex, true);
  assert.equal(cleanupBlocked.canCloseCloudBaseLiveGate, false);
  assert.ok(
    cleanupBlocked.blockingReasons.includes(
      "flow rollback_and_cleanup cleanup verification is missing",
    ),
  );

  const unsafe = makeAcceptedReview(contract);
  unsafe.flows[0].evidenceRefs[0].ref =
    "ops/playtest/m15-gui-qa/evidence/cloudbase-live-raw.json";
  unsafe.flows[1].notes =
    "raw CloudBase payload includes openid and database export";

  const rejected = validateW001CloudBaseLiveReview({
    review: unsafe,
    reviewPath: "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    contract,
  });

  assert.equal(rejected.status, "blocked_unsafe_review_record");
  assert.equal(rejected.canUpdateEvidenceIndex, false);
  assert.equal(rejected.canCloseCloudBaseLiveGate, false);
  assert.ok(
    rejected.blockingReasons.includes(
      "review contains raw CloudBase evidence or sensitive content",
    ),
  );

  const serializedContract = JSON.stringify(contract);
  assert.match(serializedContract, /remote_configs_live/);
  assert.doesNotMatch(serializedContract, /sid=|ops\/playtest\/.*\/evidence\//i);
  assert.doesNotMatch(
    serializedContract,
    /API_KEY|SECRET|TOKEN|SESSION_KEY|openid|unionid|1[3-9]\d{9}/i,
  );
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i);
}

await main();
