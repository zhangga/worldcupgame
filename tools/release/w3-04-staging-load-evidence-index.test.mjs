import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const stagingLoadReviewCommand =
  "node tools/release/w3-04-staging-load-review-intake.mjs --validate ops/release/w3-04-staging-load-review-intake-report.json --output ops/release/w3-04-staging-load-review-intake-result.json";

const index = readJson("ops/release/w3-04-staging-load-evidence-index.json");

assert.equal(index.version, "w3-04-staging-load-evidence-index-20260519");
assert.equal(index.project, "夏日足球杯");
assert.equal(index.releaseDate, "2026-06-11");
assert.equal(index.status, "blocked_staging_live");
assert.equal(index.policy.redactedIndexOnly, true);
assert.equal(index.policy.rawMetricsCommitted, false);

assert.equal(index.profile.id, "hot-match-100k");
assert.equal(index.profile.predictions, 100000);
assert.equal(index.profile.failures, 370);
assert.equal(index.profile.claimSample, 256);
assert.equal(index.profile.acceptanceTarget, "hot_match_100k_predictions");
assert.equal(index.profile.liveRequired, true);

assert.equal(index.dryRunGate.id, "W3-04:loadtest-profile");
assert.equal(index.dryRunGate.status, "pass");
assert.equal(
  index.dryRunGate.command.includes("--profile=hot-match-100k --dry-run"),
  true,
);

const localGateById = new Map(index.localGates.map((gate) => [gate.id, gate]));
assert.equal(localGateById.get("W3-04:staging-load-evidence").status, "pass");
assert.equal(
  localGateById
    .get("W3-04:staging-load-evidence")
    .coverage.includes("staging_load_evidence"),
  true,
);
assert.equal(localGateById.get("W3-04:staging-load-review-intake").status, "pass");
assert.equal(
  localGateById
    .get("W3-04:staging-load-review-intake")
    .coverage.includes("staging_load_review_intake"),
  true,
);

const requiredLiveIds = [
  "cloudbase_staging_environment",
  "unique_indexes_deployed",
  "transaction_retry_behavior",
  "duplicate_trigger_idempotency",
  "partial_failure_retry",
  "latency_error_budget",
  "rollback_plan",
];
const liveById = new Map(index.liveRequirements.map((item) => [item.id, item]));

for (const liveId of requiredLiveIds) {
  assert.equal(liveById.has(liveId), true, `missing W3-04 live requirement: ${liveId}`);
}

for (const requirement of index.liveRequirements) {
  assert.match(requirement.status, /^(blocked|pass|needs_review)$/);
  assert.equal(typeof requirement.owner, "string");
  assert.equal(requirement.owner.length > 0, true);
  assert.match(requirement.dueAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  assert.equal(Array.isArray(requirement.requiredEvidence), true);
  assert.equal(requirement.requiredEvidence.length > 0, true);
  assert.equal(Array.isArray(requirement.evidenceRefs), true);
  assert.equal(typeof requirement.degradation, "string");
  assert.equal(requirement.degradation.length > 0, true);

  if (requirement.status === "pass") {
    assert.deepEqual(requirement.missingEvidence, []);
    assert.equal(
      requirement.evidenceRefs.some((evidence) =>
        ["staging_live", "cloudbase_live", "owner_signoff"].includes(
          evidence.sourceType,
        ),
      ),
      true,
      `${requirement.id} cannot pass without staging/live or owner-signoff evidence`,
    );
  } else {
    assert.equal(
      requirement.missingEvidence.length > 0,
      true,
      `${requirement.id} should list missing evidence while not pass`,
    );
    assert.equal(
      typeof requirement.collectionPlaybook,
      "object",
      `${requirement.id} should include a staging evidence collection playbook`,
    );
    assert.equal(requirement.collectionPlaybook.requirementId, requirement.id);
    assert.equal(Array.isArray(requirement.collectionPlaybook.operatorSteps), true);
    assert.equal(
      requirement.collectionPlaybook.operatorSteps.length >= 3,
      true,
      `${requirement.id} playbook should have concrete operator steps`,
    );
    assert.equal(Array.isArray(requirement.collectionPlaybook.recordOnly), true);
    assert.equal(
      requirement.collectionPlaybook.recordOnly.includes("evidence id"),
      true,
      `${requirement.id} playbook should record evidence ids instead of raw metrics`,
    );
    assert.equal(Array.isArray(requirement.collectionPlaybook.doNotRecord), true);
    assert.equal(
      requirement.collectionPlaybook.doNotRecord.includes("raw load metrics"),
      true,
      `${requirement.id} playbook should ban raw load metrics in repository`,
    );
    assert.equal(Array.isArray(requirement.collectionPlaybook.outputRefs), true);
    assert.equal(
      requirement.collectionPlaybook.outputRefs.includes(
        "ops/release/w3-04-staging-load-evidence-index.json",
      ),
      true,
      `${requirement.id} playbook should update the staging load evidence index`,
    );
    assert.equal(
      requirement.collectionPlaybook.outputRefs.includes(
        "ops/release/w3-04-staging-load-review-intake-contract.json",
      ),
      true,
      `${requirement.id} playbook should cite the staging load review intake`,
    );
    assert.equal(
      requirement.collectionPlaybook.outputRefs.includes(
        "ops/release/w3-04-staging-load-review-intake-result.json",
      ),
      true,
      `${requirement.id} playbook should cite the staging load review result`,
    );
    assert.equal(
      requirement.collectionPlaybook.operatorSteps.some((step) =>
        step.includes(stagingLoadReviewCommand),
      ),
      true,
      `${requirement.id} playbook should run review intake CLI before owner write-back`,
    );
    assert.equal(typeof requirement.collectionPlaybook.fallbackDecision, "string");
    assert.equal(
      requirement.collectionPlaybook.fallbackDecision.length > 0,
      true,
      `${requirement.id} playbook should describe fallback decision`,
    );
  }
}

assert.equal(
  liveById
    .get("unique_indexes_deployed")
    .requiredEvidence.includes("settlements.idempotencyKey unique index"),
  true,
);
assert.equal(
  liveById
    .get("duplicate_trigger_idempotency")
    .missingEvidence.includes("duplicate_trigger_reward_delta_zero"),
  true,
);
assert.equal(
  liveById
    .get("latency_error_budget")
    .requiredEvidence.includes("p95 and p99 duration summary"),
  true,
);

const serialized = JSON.stringify(index);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|PASSWORD|PRIVATE/i.test(serialized), false);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

console.log("W3-04 staging load evidence index passed");
