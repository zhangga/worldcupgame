import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const cloudbaseLiveReviewCommand =
  "node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json";

const index = readJson("ops/release/w0-01-cloudbase-live-evidence-index.json");

assert.equal(index.version, "w0-01-cloudbase-live-evidence-index-20260519");
assert.equal(index.project, "夏日足球杯");
assert.equal(index.releaseDate, "2026-06-11");
assert.equal(index.taskId, "W0-01");
assert.equal(index.status, "blocked_missing_live_run");
assert.equal(index.policy.rawEvidenceCommitted, false);
assert.equal(index.policy.redactedIndexOnly, true);
assert.equal(
  index.policy.rawEvidenceStorage.includes("external"),
  true,
  "raw CloudBase logs and payloads should stay outside the repository",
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
const flowsById = new Map(index.flows.map((flow) => [flow.id, flow]));

for (const flowId of requiredFlowIds) {
  assert.equal(flowsById.has(flowId), true, `missing W0-01 flow: ${flowId}`);
}

for (const flow of index.flows) {
  assert.equal(typeof flow.name, "string");
  assert.equal(flow.name.length > 0, true);
  assert.equal(typeof flow.owner, "string");
  assert.equal(flow.owner.length > 0, true);
  assert.match(flow.status, /^(pass|blocked|needs_review)$/);
  assert.match(flow.dueAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  assert.equal(Array.isArray(flow.requiredEvidence), true);
  assert.equal(flow.requiredEvidence.length > 0, true);
  assert.equal(Array.isArray(flow.evidenceRefs), true);
  assert.equal(Array.isArray(flow.missingEvidence), true);
  assert.equal(typeof flow.degradation, "string");
  assert.equal(flow.degradation.length > 0, true);

  if (flow.status === "pass") {
    assert.equal(flow.missingEvidence.length, 0);
    assert.equal(
      flow.evidenceRefs.some((evidence) =>
        ["automated_gate", "doc_index"].includes(evidence.sourceType),
      ),
      true,
      `${flow.id} pass should cite a local/doc gate`,
    );
  } else {
    assert.equal(
      flow.missingEvidence.length > 0,
      true,
      `${flow.id} should list missing evidence while not pass`,
    );
    assert.equal(
      typeof flow.collectionPlaybook,
      "object",
      `${flow.id} should include a CloudBase live evidence collection playbook`,
    );
    assert.equal(flow.collectionPlaybook.flowId, flow.id);
    assert.equal(Array.isArray(flow.collectionPlaybook.operatorSteps), true);
    assert.equal(
      flow.collectionPlaybook.operatorSteps.length >= 3,
      true,
      `${flow.id} playbook should have concrete operator steps`,
    );
    assert.equal(Array.isArray(flow.collectionPlaybook.recordOnly), true);
    assert.equal(
      flow.collectionPlaybook.recordOnly.includes("evidence id"),
      true,
      `${flow.id} playbook should record evidence ids instead of raw payloads`,
    );
    assert.equal(
      flow.collectionPlaybook.recordOnly.includes("request-id summary"),
      true,
      `${flow.id} playbook should record only request-id summaries`,
    );
    assert.equal(Array.isArray(flow.collectionPlaybook.doNotRecord), true);
    assert.equal(
      flow.collectionPlaybook.doNotRecord.includes("raw CloudBase payload"),
      true,
      `${flow.id} playbook should ban raw CloudBase payloads in repository`,
    );
    assert.equal(Array.isArray(flow.collectionPlaybook.outputRefs), true);
    assert.equal(
      flow.collectionPlaybook.outputRefs.includes(
        "ops/release/w0-01-cloudbase-live-evidence-index.json",
      ),
      true,
      `${flow.id} playbook should update the CloudBase live evidence index`,
    );
    assert.equal(
      flow.collectionPlaybook.outputRefs.includes(
        "ops/release/w0-01-cloudbase-live-review-intake-contract.json",
      ),
      true,
      `${flow.id} playbook should cite the CloudBase live review intake`,
    );
    assert.equal(
      flow.collectionPlaybook.outputRefs.includes(
        "ops/release/w0-01-cloudbase-live-review-intake-result.json",
      ),
      true,
      `${flow.id} playbook should cite the CloudBase live review intake result`,
    );
    assert.equal(
      flow.collectionPlaybook.operatorSteps.some((step) =>
        step.includes(cloudbaseLiveReviewCommand),
      ),
      true,
      `${flow.id} playbook should run the CloudBase live review intake CLI before owner write-back`,
    );
    assert.equal(typeof flow.collectionPlaybook.fallbackDecision, "string");
    assert.equal(
      flow.collectionPlaybook.fallbackDecision.length > 0,
      true,
      `${flow.id} playbook should describe fallback decision`,
    );
  }

  for (const evidence of flow.evidenceRefs) {
    assert.equal(typeof evidence.id, "string");
    assert.match(
      evidence.sourceType,
      /^(automated_gate|doc_index|cloudbase_dev|cloudbase_staging|owner_signoff)$/,
    );
    assert.equal(
      /ops\/playtest\/.*\/evidence\//.test(evidence.ref || ""),
      false,
      `${flow.id}/${evidence.id} should not point to raw evidence`,
    );
  }
}

const coreSmoke = flowsById.get("cloudbase_core_smoke");
assert.equal(coreSmoke.status, "blocked");
assert.equal(
  coreSmoke.requiredEvidence.includes("M05_STORE_MODE=cloudbase live command exit 0"),
  true,
);
assert.equal(coreSmoke.missingEvidence.includes("dev_m05_live_request_ids"), true);
assert.equal(coreSmoke.missingEvidence.includes("staging_m05_live_request_ids"), true);

const idempotency = flowsById.get("idempotency_transactions");
assert.equal(idempotency.status, "blocked");
assert.equal(
  idempotency.requiredEvidence.includes("M06_LIVE_CLOUDBASE=1 live command exit 0"),
  true,
);
assert.equal(
  idempotency.missingEvidence.includes("staging_duplicate_trigger_idempotency"),
  true,
);

const remoteConfigs = flowsById.get("remote_configs_live");
assert.equal(remoteConfigs.status, "blocked");
assert.equal(remoteConfigs.missingEvidence.includes("remoteConfigs_live_read_request_ids"), true);
assert.equal(remoteConfigs.missingEvidence.includes("payment_pass_shop_forced_off_live"), true);

const rollback = flowsById.get("rollback_and_cleanup");
assert.equal(rollback.status, "needs_review");
assert.equal(rollback.missingEvidence.includes("rollback_owner_signoff"), true);
assert.equal(rollback.missingEvidence.includes("smoke_data_cleanup_confirmation"), true);

assert.equal(
  index.commandPlan.some((command) =>
    command.includes("tools/seed/w0-01-cloudbase-live-smoke-suite.mjs"),
  ),
  true,
  "index should point operators to the suite runner",
);
assert.equal(
  index.commandPlan.some((command) =>
    command.includes("--output ops/release/w0-01-cloudbase-live-smoke-report") &&
    command.includes(".json"),
  ),
  true,
  "suite runner should write a sanitized evidence report",
);
assert.equal(
  coreSmoke.requiredEvidence.includes("sanitized W0-01 live smoke report id"),
  true,
);
assert.equal(
  idempotency.requiredEvidence.includes("sanitized W0-01 live smoke report id"),
  true,
);
assert.equal(
  index.localGates.includes("W0-01:live-suite"),
  true,
  "index should keep the existing suite runner gate attached",
);
assert.equal(
  index.localGates.includes("W0-01:live-smoke-report-intake"),
  true,
  "index should include the live smoke report intake gate",
);
assert.equal(
  index.localGates.includes("W0-01:live-review-intake"),
  true,
  "index should include the CloudBase live review intake gate",
);

const incompleteFlowIds = index.flows
  .filter((flow) => flow.status !== "pass")
  .map((flow) => flow.id)
  .sort();
assert.deepEqual(index.releaseGate.blockingFlowIds.toSorted(), incompleteFlowIds);
assert.equal(index.releaseGate.blocksProduction, true);
assert.equal(index.releaseGate.productionStatus, "blocked");
assert.equal(
  index.releaseGate.nextAction.includes("TCB_ENV"),
  true,
  "next action should name the live environment requirement",
);

const serialized = JSON.stringify(index);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);

console.log("W0-01 CloudBase live evidence index passed");
