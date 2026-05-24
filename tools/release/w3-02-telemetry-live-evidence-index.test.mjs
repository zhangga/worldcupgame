import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const telemetryLiveReviewCommand =
  "node tools/release/w3-02-telemetry-live-review-intake.mjs --validate ops/release/w3-02-telemetry-live-review-intake-report.json --output ops/release/w3-02-telemetry-live-review-intake-result.json";

const index = readJson("ops/release/w3-02-telemetry-live-evidence-index.json");

assert.equal(index.version, "w3-02-telemetry-live-evidence-index-20260519");
assert.equal(index.project, "夏日足球杯");
assert.equal(index.releaseDate, "2026-06-11");
assert.equal(index.status, "blocked_live_evidence");
assert.equal(index.policy.redactedIndexOnly, true);
assert.equal(index.policy.rawPayloadCommitted, false);

const requiredLocalGateIds = [
  "T12:client",
  "W3-02:telemetry-coverage",
  "W3-02:runtime-hooks",
  "W3-02:settlement-telemetry",
  "T12",
  "W3-02:telemetry-live-review-intake",
];
const localGateIds = new Set(index.localGates.map((gate) => gate.id));

for (const gateId of requiredLocalGateIds) {
  assert.equal(localGateIds.has(gateId), true, `missing telemetry local gate: ${gateId}`);
}

for (const gate of index.localGates) {
  assert.equal(gate.status, "pass");
  assert.equal(typeof gate.command, "string");
  assert.equal(gate.command.length > 0, true);
  assert.equal(Array.isArray(gate.coverage), true);
  assert.equal(gate.coverage.length > 0, true);
}

const requiredLiveIds = [
  "cloudbase_telemetry_persistence",
  "telemetry_ttl_retention",
  "telemetry_export_permission",
  "wdt_runtime_visibility",
  "privacy_redaction_live_sample",
];
const liveById = new Map(index.liveRequirements.map((item) => [item.id, item]));

for (const liveId of requiredLiveIds) {
  assert.equal(liveById.has(liveId), true, `missing telemetry live requirement: ${liveId}`);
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
    assert.equal(requirement.missingEvidence.length, 0);
    assert.equal(
      requirement.evidenceRefs.some((evidence) =>
        ["cloudbase_live", "wdt", "owner_signoff"].includes(evidence.sourceType),
      ),
      true,
      `${requirement.id} cannot pass without live, WDT or owner-signoff evidence`,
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
      `${requirement.id} should include a live evidence collection playbook`,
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
      `${requirement.id} playbook should record evidence ids instead of raw payloads`,
    );
    assert.equal(Array.isArray(requirement.collectionPlaybook.doNotRecord), true);
    assert.equal(
      requirement.collectionPlaybook.doNotRecord.includes("raw telemetry payload"),
      true,
      `${requirement.id} playbook should ban raw telemetry payloads in repository`,
    );
    assert.equal(Array.isArray(requirement.collectionPlaybook.outputRefs), true);
    assert.equal(
      requirement.collectionPlaybook.outputRefs.includes(
        "ops/release/w3-02-telemetry-live-evidence-index.json",
      ),
      true,
      `${requirement.id} playbook should update the telemetry live index`,
    );
    assert.equal(
      requirement.collectionPlaybook.outputRefs.includes(
        "ops/release/w3-02-telemetry-live-review-intake-contract.json",
      ),
      true,
      `${requirement.id} playbook should cite the telemetry live review intake contract`,
    );
    assert.equal(
      requirement.collectionPlaybook.outputRefs.includes(
        "ops/release/w3-02-telemetry-live-review-intake-result.json",
      ),
      true,
      `${requirement.id} playbook should cite the telemetry live review intake result`,
    );
    assert.equal(
      requirement.collectionPlaybook.operatorSteps.some((step) =>
        step.includes(telemetryLiveReviewCommand),
      ),
      true,
      `${requirement.id} playbook should run the telemetry live review intake CLI`,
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
    .get("cloudbase_telemetry_persistence")
    .missingEvidence.includes("telemetry_log_live_request_id"),
  true,
);
assert.equal(
  liveById
    .get("telemetry_ttl_retention")
    .requiredEvidence.includes("retention or TTL policy"),
  true,
);
assert.equal(
  liveById
    .get("telemetry_export_permission")
    .missingEvidence.includes("least_privilege_export_owner_signoff"),
  true,
);
assert.equal(
  liveById
    .get("privacy_redaction_live_sample")
    .requiredEvidence.includes("live accepted event sample without private identifiers"),
  true,
);

const serialized = JSON.stringify(index);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid|phone|mobile/i.test(serialized), false);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

console.log("W3-02 telemetry live evidence index passed");
