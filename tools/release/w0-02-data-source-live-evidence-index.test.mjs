import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");
const dataSourceLiveReviewCommand =
  "node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json";

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const index = readJson("ops/release/w0-02-data-source-live-evidence-index.json");

assert.equal(index.version, "w0-02-data-source-live-evidence-index-20260519");
assert.equal(index.project, "夏日足球杯");
assert.equal(index.releaseDate, "2026-06-11");
assert.equal(index.taskId, "W0-02");
assert.equal(index.status, "blocked_missing_live_sample");
assert.equal(index.policy.rawEvidenceCommitted, false);
assert.equal(index.policy.redactedIndexOnly, true);
assert.equal(
  index.policy.rawEvidenceStorage.includes("external"),
  true,
  "raw provider payloads should stay outside the repository",
);

assert.deepEqual(index.requiredProviders, ["api_football", "football_data_org"]);
assert.deepEqual(index.requiredFields, [
  "kickoffAt",
  "lockAt",
  "status",
  "stage",
  "score",
  "clean_sheet",
  "red_card",
  "late_goal",
  "needs_review",
]);

const requiredFlowIds = [
  "credential_readiness",
  "api_football_fixture_sample",
  "football_data_backup_sample",
  "cross_source_field_coverage",
  "manual_review_degradation",
  "quota_and_rate_limit_plan",
  "sanitized_report_storage",
];
const flowsById = new Map(index.flows.map((flow) => [flow.id, flow]));

for (const flowId of requiredFlowIds) {
  assert.equal(flowsById.has(flowId), true, `missing W0-02 flow: ${flowId}`);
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
  } else {
    assert.equal(
      flow.missingEvidence.length > 0,
      true,
      `${flow.id} should list missing evidence while not pass`,
    );
    assert.equal(
      typeof flow.collectionPlaybook,
      "object",
      `${flow.id} should include a data-source live evidence collection playbook`,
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
      flow.collectionPlaybook.recordOnly.includes("sanitized report id"),
      true,
      `${flow.id} playbook should record sanitized report ids instead of raw provider payloads`,
    );
    assert.equal(
      flow.collectionPlaybook.recordOnly.includes("owner conclusion"),
      true,
      `${flow.id} playbook should record owner conclusions`,
    );
    assert.equal(Array.isArray(flow.collectionPlaybook.doNotRecord), true);
    assert.equal(
      flow.collectionPlaybook.doNotRecord.includes("raw provider payload"),
      true,
      `${flow.id} playbook should ban raw provider payloads in repository`,
    );
    assert.equal(Array.isArray(flow.collectionPlaybook.outputRefs), true);
    assert.equal(
      flow.collectionPlaybook.outputRefs.includes(
        "ops/release/w0-02-data-source-live-evidence-index.json",
      ),
      true,
      `${flow.id} playbook should update the data-source live evidence index`,
    );
    assert.equal(
      flow.collectionPlaybook.outputRefs.includes(
        "ops/release/w0-02-data-source-live-review-intake-contract.json",
      ),
      true,
      `${flow.id} playbook should cite the data-source live review intake`,
    );
    assert.equal(
      flow.collectionPlaybook.outputRefs.includes(
        "ops/release/w0-02-data-source-live-review-intake-result.json",
      ),
      true,
      `${flow.id} playbook should cite the data-source live review intake result`,
    );
    assert.equal(
      flow.collectionPlaybook.operatorSteps.some((step) =>
        step.includes(dataSourceLiveReviewCommand),
      ),
      true,
      `${flow.id} playbook should run review intake before owner write-back`,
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
      /^(automated_gate|doc_index|provider_live|owner_signoff)$/,
    );
    assert.equal(
      /ops\/playtest\/.*\/evidence\//.test(evidence.ref || ""),
      false,
      `${flow.id}/${evidence.id} should not point to raw evidence`,
    );
  }
}

const credentialReadiness = flowsById.get("credential_readiness");
assert.equal(credentialReadiness.status, "blocked");
assert.equal(
  credentialReadiness.missingEvidence.includes("primary_provider_credential_available"),
  true,
);
assert.equal(
  credentialReadiness.missingEvidence.includes("backup_provider_credential_available"),
  true,
);
assert.equal(
  credentialReadiness.requiredEvidence.some((item) =>
    item.includes("partial_sampled"),
  ),
  true,
  "credential readiness should allow recording partial provider evidence",
);

const apiFootballSample = flowsById.get("api_football_fixture_sample");
assert.equal(apiFootballSample.status, "blocked");
assert.equal(apiFootballSample.requiredEvidence.includes("3-5 sanitized fixture samples"), true);
assert.equal(apiFootballSample.missingEvidence.includes("api_football_live_sample_report"), true);

const backupSample = flowsById.get("football_data_backup_sample");
assert.equal(backupSample.status, "blocked");
assert.equal(backupSample.missingEvidence.includes("football_data_live_sample_report"), true);

const fieldCoverage = flowsById.get("cross_source_field_coverage");
assert.equal(fieldCoverage.status, "blocked");
assert.equal(fieldCoverage.requiredEvidence.includes("requiredFieldCoverage.missingFields is empty or each missing field has manual fallback"), true);
assert.equal(fieldCoverage.missingEvidence.includes("required_field_coverage_live_summary"), true);

const sanitizedStorage = flowsById.get("sanitized_report_storage");
assert.equal(
  sanitizedStorage.requiredEvidence.some((item) =>
    item.includes("verification.missingProviders"),
  ),
  true,
  "sanitized report storage should track missingProviders for partial samples",
);

const manualReview = flowsById.get("manual_review_degradation");
assert.equal(manualReview.status, "needs_review");
assert.equal(manualReview.requiredEvidence.includes("needs_review sample or owner sign-off fallback"), true);
assert.equal(manualReview.missingEvidence.includes("needs_review_live_sample_or_signoff"), true);

assert.equal(
  index.commandPlan.some((command) =>
    command.includes("tools/seed/w0-02-live-sample.mjs --output"),
  ),
  true,
  "index should point operators to the report writer",
);
assert.equal(
  index.commandPlan.some((command) => command.includes("partial_sampled")),
  true,
  "index should document partial provider sampling behavior",
);
assert.equal(
  index.localGates.includes("W0-02:live-sample-helper"),
  true,
  "index should keep the existing helper gate attached",
);
assert.equal(
  index.localGates.includes("W0-02:live-sample-report-intake"),
  true,
  "index should include the live sample report intake gate",
);
assert.equal(
  index.localGates.includes("W0-02:live-sample-review-intake"),
  true,
  "index should include the live sample owner review intake gate",
);

const incompleteFlowIds = index.flows
  .filter((flow) => flow.status !== "pass")
  .map((flow) => flow.id)
  .sort();
assert.deepEqual(index.releaseGate.blockingFlowIds.toSorted(), incompleteFlowIds);
assert.equal(index.releaseGate.blocksProduction, true);
assert.equal(index.releaseGate.productionStatus, "blocked");
assert.equal(
  index.releaseGate.nextAction.includes("W0_02_OUTPUT_PATH"),
  true,
  "next action should name the sanitized report output path",
);
assert.equal(
  index.releaseGate.nextAction.includes("partial_sampled"),
  true,
  "next action should keep partial samples blocked until both providers are sampled",
);

const serialized = JSON.stringify(index);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);

console.log("W0-02 data source live evidence index passed");
