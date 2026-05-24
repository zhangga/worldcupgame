import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const stagingLoadReviewCommand =
  "node tools/release/w3-04-staging-load-review-intake.mjs --validate ops/release/w3-04-staging-load-review-intake-report.json --output ops/release/w3-04-staging-load-review-intake-result.json";
const telemetryLiveReviewCommand =
  "node tools/release/w3-02-telemetry-live-review-intake.mjs --validate ops/release/w3-02-telemetry-live-review-intake-report.json --output ops/release/w3-02-telemetry-live-review-intake-result.json";
const cloudbaseLiveReviewCommand =
  "node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json";
const dataSourceLiveReviewCommand =
  "node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json";
const w1CoreFlowReviewCommand =
  "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json";
const pkGuiReviewCommand =
  "node tools/release/w2-03-pk-gui-review-intake.mjs --validate ops/release/w2-03-pk-gui-review-intake-report.json --output ops/release/w2-03-pk-gui-review-intake-result.json";
const m17MappingReviewCommand =
  "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json";
const { REGRESSION_CHECKS } = await import("../test/mvp-regression.mjs");
const currentRegressionBaseline = `${REGRESSION_CHECKS.length}/${REGRESSION_CHECKS.length}`;

const checklist = readJson("ops/release/w4-02-rc-checklist.json");

assert.equal(checklist.version, "w4-02-rc-checklist-20260520");
assert.equal(checklist.project, "夏日足球杯");
assert.equal(checklist.releaseDate, "2026-06-11");
assert.equal(checklist.releaseDayPolicy.noLargeFeatures, true);
assert.equal(checklist.releaseDecision.status, "no_go_to_production");
assert.equal(checklist.releaseDecision.reason.includes("live"), true);
assert.equal(
  checklist.releaseDecision.lastScheduledReviewAt,
  "2026-05-19T18:00:00+08:00",
);
assert.equal(checklist.releaseDecision.nextReviewAt, "2026-05-20T18:00:00+08:00");
assert.equal(checklist.releaseDecision.rolloverStatus, "overdue_no_go_review");

const gateIds = new Set(checklist.gates.map((gate) => gate.id));
const requiredGateIds = [
  "auto_regression",
  "typecheck",
  "cloudbase_live_smoke",
  "data_source_live_sample",
  "cocos_wdt_manual",
  "ux_game_feel_review",
  "telemetry_live",
  "staging_load_test",
  "poster_share",
  "pk_opponent_gui",
  "ad_complete_watch",
  "leaderboard_recalculate",
];

for (const gateId of requiredGateIds) {
  assert.equal(gateIds.has(gateId), true, `missing RC gate: ${gateId}`);
}

for (const gate of checklist.gates) {
  assert.equal(typeof gate.owner, "string");
  assert.equal(gate.owner.length > 0, true);
  assert.equal(Array.isArray(gate.evidence), true);
  assert.equal(gate.evidence.length > 0, true, `${gate.id} should have evidence`);
  assert.match(gate.status, /^(pass|pass_local|blocked|needs_review)$/);

  if (gate.status !== "pass") {
    assert.equal(
      typeof gate.collectionPlaybook,
      "object",
      `${gate.id} should include an RC evidence collection playbook`,
    );
    assert.equal(gate.collectionPlaybook.gateId, gate.id);
    assert.equal(Array.isArray(gate.collectionPlaybook.operatorSteps), true);
    assert.equal(
      gate.collectionPlaybook.operatorSteps.length >= 3,
      true,
      `${gate.id} playbook should have concrete operator steps`,
    );
    assert.equal(Array.isArray(gate.collectionPlaybook.recordOnly), true);
    assert.equal(
      gate.collectionPlaybook.recordOnly.includes("evidence id"),
      true,
      `${gate.id} playbook should record evidence ids`,
    );
    assert.equal(
      gate.collectionPlaybook.recordOnly.includes("owner conclusion"),
      true,
      `${gate.id} playbook should record owner conclusions`,
    );
    assert.equal(Array.isArray(gate.collectionPlaybook.doNotRecord), true);
    assert.equal(
      gate.collectionPlaybook.doNotRecord.includes("raw evidence file"),
      true,
      `${gate.id} playbook should ban raw evidence files in repository`,
    );
    assert.equal(Array.isArray(gate.collectionPlaybook.outputRefs), true);
    assert.equal(
      gate.collectionPlaybook.outputRefs.includes("ops/release/w4-02-rc-checklist.json"),
      true,
      `${gate.id} playbook should update the RC checklist`,
    );
    assert.equal(typeof gate.collectionPlaybook.fallbackDecision, "string");
    assert.equal(gate.collectionPlaybook.fallbackDecision.length > 0, true);
  }
}

const autoRegression = checklist.gates.find((gate) => gate.id === "auto_regression");
assert.equal(autoRegression.status, "pass");
const autoRegressionDate = autoRegression.evidence
  .join(" ")
  .match(/\d{4}-\d{2}-\d{2}/)?.[0];
assert.equal(
  autoRegression.evidence.some((item) => item.includes(currentRegressionBaseline)),
  true,
  "RC checklist should cite the current full regression baseline",
);
assert.equal(
  autoRegression.evidence.some((item) => item.includes("98/98")),
  false,
  "RC checklist should not keep a stale 98/98 regression baseline",
);

const typecheck = checklist.gates.find((gate) => gate.id === "typecheck");
assert.equal(typecheck.status, "pass");
assert.equal(typecheck.evidence.some((item) => item.includes("shared")), true);
assert.equal(typecheck.evidence.some((item) => item.includes("client")), true);
assert.equal(
  typecheck.evidence.every((item) => item.includes(autoRegressionDate)),
  true,
  "typecheck evidence should use the same fresh date as the current full regression baseline",
);
assert.equal(
  typecheck.evidence.some((item) => item.includes("2026-05-18")),
  false,
  "typecheck evidence should not cite a stale 2026-05-18 baseline",
);

assert.equal(
  checklist.gates.find((gate) => gate.id === "cloudbase_live_smoke").status,
  "blocked",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cloudbase_live_smoke")
    .evidence.some((item) => item.includes("w0-01-cloudbase-live-evidence-index")),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cloudbase_live_smoke")
    .evidence.some((item) => item.includes("w0-01-live-smoke-report-intake-contract")),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cloudbase_live_smoke")
    .evidence.some((item) =>
      item.includes("w0-01-cloudbase-live-review-intake-contract"),
    ),
  true,
  "RC checklist should track W0-01 CloudBase live review intake",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cloudbase_live_smoke")
    .evidence.some((item) =>
      item.includes("w0-01-cloudbase-live-review-intake-result"),
    ),
  true,
  "RC checklist should track W0-01 CloudBase live review intake result",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cloudbase_live_smoke")
    .evidence.some((item) => item.includes("w0-external-readiness-snapshot")),
  true,
  "cloudbase_live_smoke should cite the W0 external readiness snapshot",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cloudbase_live_smoke")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w0-01-cloudbase-live-review-intake-contract.json",
    ),
  true,
  "cloudbase_live_smoke should cite the W0-01 CloudBase live review intake",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cloudbase_live_smoke")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w0-01-cloudbase-live-review-intake-result.json",
    ),
  true,
  "cloudbase_live_smoke should cite the W0-01 CloudBase live review intake result",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cloudbase_live_smoke")
    .collectionPlaybook.operatorSteps.some((step) =>
      step.includes(cloudbaseLiveReviewCommand),
    ),
  true,
  "cloudbase_live_smoke should run the W0-01 CloudBase live review intake CLI",
);
assert.equal(
  checklist.gates.find((gate) => gate.id === "data_source_live_sample").status,
  "blocked",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "data_source_live_sample")
    .evidence.some((item) => item.includes("w0-02-data-source-live-evidence-index")),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "data_source_live_sample")
    .evidence.some((item) => item.includes("w0-02-live-sample-report-intake-contract")),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "data_source_live_sample")
    .evidence.some((item) =>
      item.includes("w0-02-data-source-live-review-intake-contract"),
    ),
  true,
  "RC checklist should track W0-02 data-source live review intake",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "data_source_live_sample")
    .evidence.some((item) =>
      item.includes("w0-02-data-source-live-review-intake-result"),
    ),
  true,
  "RC checklist should track W0-02 data-source live review intake result",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "data_source_live_sample")
    .evidence.some((item) => item.includes("w0-external-readiness-snapshot")),
  true,
  "data_source_live_sample should cite the W0 external readiness snapshot",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "data_source_live_sample")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w0-02-data-source-live-review-intake-contract.json",
    ),
  true,
  "data_source_live_sample should cite the W0-02 data-source live review intake",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "data_source_live_sample")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w0-02-data-source-live-review-intake-result.json",
    ),
  true,
  "data_source_live_sample should cite the W0-02 data-source live review intake result",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "data_source_live_sample")
    .collectionPlaybook.operatorSteps.some((step) =>
      step.includes(dataSourceLiveReviewCommand),
    ),
  true,
  "data_source_live_sample should run the W0-02 data-source live review intake",
);
assert.equal(
  checklist.gates.find((gate) => gate.id === "telemetry_live").status,
  "blocked",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "ux_game_feel_review")
    .evidence.some((item) => item.includes("ux-game-feel-review-intake-contract")),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "ux_game_feel_review")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/ux-game-feel-review-intake-contract.json",
    ),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "ux_game_feel_review")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/ux-game-feel-review-intake-result.json",
    ),
  true,
);
assert.equal(
  checklist.gates.find((gate) => gate.id === "staging_load_test").status,
  "blocked",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "staging_load_test")
    .evidence.some((item) => item.includes("staging-load-evidence-index")),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "staging_load_test")
    .evidence.some((item) =>
      item.includes("w3-04-staging-load-review-intake-contract"),
    ),
  true,
  "RC checklist should track W3-04 staging load review intake contract",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "staging_load_test")
    .evidence.some((item) =>
      item.includes("w3-04-staging-load-review-intake-result"),
    ),
  true,
  "RC checklist should track W3-04 staging load review result",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "staging_load_test")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w3-04-staging-load-review-intake-contract.json",
    ),
  true,
  "staging_load_test should cite the W3-04 staging load review intake",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "staging_load_test")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w3-04-staging-load-review-intake-result.json",
    ),
  true,
  "staging_load_test should cite the W3-04 staging load review result",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "staging_load_test")
    .collectionPlaybook.operatorSteps.some((step) =>
      step.includes(stagingLoadReviewCommand),
    ),
  true,
  "staging_load_test should run the W3-04 staging load review CLI",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "telemetry_live")
    .evidence.some((item) => item.includes("telemetry-live-evidence-index")),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "telemetry_live")
    .evidence.some((item) =>
      item.includes("w3-02-telemetry-live-review-intake-contract"),
    ),
  true,
  "RC checklist should track telemetry live review intake contract",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "telemetry_live")
    .evidence.some((item) =>
      item.includes("w3-02-telemetry-live-review-intake-result"),
    ),
  true,
  "RC checklist should track telemetry live review intake result",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "telemetry_live")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w3-02-telemetry-live-review-intake-contract.json",
    ),
  true,
  "telemetry_live should cite the W3-02 telemetry live review intake",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "telemetry_live")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w3-02-telemetry-live-review-intake-result.json",
    ),
  true,
  "telemetry_live should cite the W3-02 telemetry live review intake result",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "telemetry_live")
    .collectionPlaybook.operatorSteps.some((step) =>
      step.includes(telemetryLiveReviewCommand),
    ),
  true,
  "telemetry_live should run the W3-02 telemetry live review intake CLI",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "poster_share")
    .evidence.some((item) => item.includes("platform-evidence-index")),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "poster_share")
    .evidence.some((item) => item.includes("collection playbook")),
  true,
  "RC checklist should mention the platform evidence collection playbooks",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "poster_share")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w4-02-platform-evidence-review-intake-contract.json",
    ),
  true,
  "poster_share should cite the W4-02 platform evidence review intake",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "poster_share")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w4-02-platform-evidence-review-intake-result.json",
    ),
  true,
  "poster_share should cite the W4-02 platform evidence review result",
);
assert.equal(
  checklist.gates.find((gate) => gate.id === "pk_opponent_gui").status,
  "needs_review",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "pk_opponent_gui")
    .evidence.some((item) => item.includes("w2-03-pk-gui-evidence-index")),
  true,
  "RC checklist should track PK GUI evidence",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "pk_opponent_gui")
    .evidence.some((item) => item.includes("w2-03-pk-gui-review-intake-contract")),
  true,
  "RC checklist should track PK GUI review intake",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "pk_opponent_gui")
    .evidence.some((item) => item.includes("w2-03-pk-gui-review-intake-result")),
  true,
  "RC checklist should track PK GUI review intake result",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "pk_opponent_gui")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w2-03-pk-gui-review-intake-contract.json",
    ),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "pk_opponent_gui")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w2-03-pk-gui-review-intake-result.json",
    ),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "pk_opponent_gui")
    .collectionPlaybook.operatorSteps.some((step) => step.includes(pkGuiReviewCommand)),
  true,
  "pk_opponent_gui should run the real W2-03 PK GUI review intake CLI",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "pk_opponent_gui")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w4-02-platform-evidence-review-intake-contract.json",
    ),
  true,
);
assert.equal(
  checklist.gates.find((gate) => gate.id === "cocos_wdt_manual").status,
  "needs_review",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cocos_wdt_manual")
    .evidence.some((item) => item.includes("w1-core-flow-gui-evidence-index")),
  true,
  "RC checklist should track Wave 1 productized GUI evidence",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cocos_wdt_manual")
    .evidence.some((item) => item.includes("w1-core-flow-review-intake-contract")),
  true,
  "RC checklist should track Wave 1 GUI review intake",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cocos_wdt_manual")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w1-core-flow-review-intake-contract.json",
    ),
  true,
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "cocos_wdt_manual")
    .collectionPlaybook.outputRefs.includes(
      "ops/release/w1-core-flow-review-intake-result.json",
    ),
  true,
);
assert.equal(
  checklist.gates.find((gate) => gate.id === "ux_game_feel_review").status,
  "needs_review",
);
assert.equal(
  checklist.gates
    .find((gate) => gate.id === "ux_game_feel_review")
    .evidence.some((item) => item.includes("ux-game-feel-evidence-index")),
  true,
);
for (const gateId of [
  "poster_share",
  "pk_opponent_gui",
  "ad_complete_watch",
  "leaderboard_recalculate",
]) {
  const gate = checklist.gates.find((item) => item.id === gateId);

  assert.equal(
    gate.evidence.some((item) =>
      item.includes("w4-02-platform-evidence-review-intake-contract"),
    ),
    true,
    `${gateId} should include platform evidence review intake evidence`,
  );
  assert.equal(
    gate.collectionPlaybook.operatorSteps.some((step) =>
      step.includes("w4-02-platform-evidence-review-intake.mjs --validate"),
    ),
    true,
    `${gateId} should run the W4-02 platform evidence review intake CLI`,
  );
  assert.equal(
    gate.collectionPlaybook.outputRefs.includes(
      "ops/release/w4-02-platform-evidence-review-intake-contract.json",
    ),
    true,
    `${gateId} should output to the W4-02 platform evidence review intake contract`,
  );
  assert.equal(
    gate.collectionPlaybook.outputRefs.includes(
      "ops/release/w4-02-platform-evidence-review-intake-result.json",
    ),
    true,
    `${gateId} should output to the W4-02 platform evidence review intake result`,
  );
}

assert.equal(checklist.riskLedger.unresolvedP0.length, 0);
assert.equal(checklist.riskLedger.openP1.length >= 5, true);
assert.equal(
  checklist.riskLedger.openP1.some(
    (risk) =>
      risk.id === "RC-P1-006" &&
      risk.title.includes("code2Session") &&
      risk.degradation.includes("mock/provided"),
  ),
  true,
  "RC checklist should track live code2Session/group decrypt evidence",
);
const cloudbaseLiveRisk = checklist.riskLedger.openP1.find(
  (risk) => risk.id === "RC-P1-001",
);
assert.ok(cloudbaseLiveRisk, "missing CloudBase live risk");
assert.equal(
  cloudbaseLiveRisk.resolutionPlaybook.outputRefs.includes(
    "ops/release/w0-01-cloudbase-live-review-intake-contract.json",
  ),
  true,
  "RC-P1-001 should cite the W0-01 CloudBase live review intake contract",
);
assert.equal(
  cloudbaseLiveRisk.resolutionPlaybook.outputRefs.includes(
    "ops/release/w0-01-cloudbase-live-review-intake-result.json",
  ),
  true,
  "RC-P1-001 should cite the W0-01 CloudBase live review intake result",
);
assert.equal(
  cloudbaseLiveRisk.resolutionPlaybook.operatorSteps.some((step) =>
    step.includes(cloudbaseLiveReviewCommand),
  ),
  true,
  "RC-P1-001 should validate CloudBase live review intake with the CLI before closure",
);
const dataSourceRisk = checklist.riskLedger.openP1.find(
  (risk) => risk.id === "RC-P1-002",
);
assert.ok(dataSourceRisk, "missing data-source live risk");
assert.equal(
  dataSourceRisk.resolutionPlaybook.outputRefs.includes(
    "ops/release/w0-02-data-source-live-review-intake-contract.json",
  ),
  true,
  "RC-P1-002 should cite the W0-02 data-source live review intake contract",
);
assert.equal(
  dataSourceRisk.resolutionPlaybook.outputRefs.includes(
    "ops/release/w0-02-data-source-live-review-intake-result.json",
  ),
  true,
  "RC-P1-002 should cite the W0-02 data-source live review intake result",
);
assert.equal(
  dataSourceRisk.resolutionPlaybook.operatorSteps.some((step) =>
    step.includes(dataSourceLiveReviewCommand),
  ),
  true,
  "RC-P1-002 should validate data-source live review intake before closure",
);
for (const riskId of ["RC-P1-004", "RC-P1-006", "RC-P1-010"]) {
  const risk = checklist.riskLedger.openP1.find((item) => item.id === riskId);

  assert.ok(risk, `missing platform review risk: ${riskId}`);
  assert.equal(
    risk.resolutionPlaybook.outputRefs.includes(
      "ops/release/w4-02-platform-evidence-review-intake-contract.json",
    ),
    true,
    `${riskId} should cite the W4-02 platform evidence review intake contract`,
  );
}
const pkGuiRisk = checklist.riskLedger.openP1.find(
  (risk) => risk.id === "RC-P1-010",
);
assert.equal(
  pkGuiRisk.resolutionPlaybook.outputRefs.includes(
    "ops/release/w2-03-pk-gui-review-intake-result.json",
  ),
  true,
  "RC-P1-010 should cite the W2-03 PK GUI review intake result",
);
assert.equal(
  pkGuiRisk.resolutionPlaybook.operatorSteps.some((step) =>
    step.includes(pkGuiReviewCommand),
  ),
  true,
  "RC-P1-010 should validate PK GUI owner review with the CLI before closure",
);
assert.equal(
  checklist.riskLedger.openP1.some(
    (risk) =>
      risk.id === "RC-P1-007" &&
      risk.title.includes("staging") &&
      risk.degradation.includes("hot-match capacity"),
  ),
  true,
  "RC checklist should track staging loadtest evidence",
);
const stagingLoadRisk = checklist.riskLedger.openP1.find(
  (risk) => risk.id === "RC-P1-007",
);
assert.equal(
  stagingLoadRisk.resolutionPlaybook.outputRefs.includes(
    "ops/release/w3-04-staging-load-review-intake-contract.json",
  ),
  true,
  "RC-P1-007 should cite the W3-04 staging load review intake contract",
);
assert.equal(
  stagingLoadRisk.resolutionPlaybook.outputRefs.includes(
    "ops/release/w3-04-staging-load-review-intake-result.json",
  ),
  true,
  "RC-P1-007 should cite the W3-04 staging load review intake result",
);
assert.equal(
  stagingLoadRisk.resolutionPlaybook.operatorSteps.some((step) =>
    step.includes(stagingLoadReviewCommand),
  ),
  true,
  "RC-P1-007 should validate staging review intake with the CLI before closure",
);

const m17MappingRisk = checklist.riskLedger.openP1.find(
  (risk) => risk.id === "RC-P1-005",
);
assert.ok(m17MappingRisk, "RC checklist should track M17 mapping review risk");
assert.equal(
  m17MappingRisk.resolutionPlaybook.outputRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
  ),
  true,
  "RC-P1-005 should cite the M17 mapping review intake contract",
);
assert.equal(
  m17MappingRisk.resolutionPlaybook.outputRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
  ),
  true,
  "RC-P1-005 should cite the real M17 mapping review intake result",
);
assert.equal(
  m17MappingRisk.resolutionPlaybook.operatorSteps.some((step) =>
    step.includes(m17MappingReviewCommand),
  ),
  true,
  "RC-P1-005 should validate M17 mapping review intake with the real CLI before dry-run expansion",
);

assert.equal(
  checklist.riskLedger.openP1.some(
    (risk) =>
      risk.id === "RC-P1-008" &&
      risk.title.includes("UX02") &&
      risk.degradation.includes("Player Home"),
  ),
  true,
  "RC checklist should track UX02 Player Home game-feel review",
);
assert.equal(
  checklist.riskLedger.openP1.some(
    (risk) =>
      risk.id === "RC-P1-009" &&
      risk.title.includes("Wave 1") &&
      risk.degradation.includes("fresh Cocos/WDT"),
  ),
  true,
  "RC checklist should track Wave 1 productized GUI evidence",
);
const w1GuiRisk = checklist.riskLedger.openP1.find(
  (risk) => risk.id === "RC-P1-009",
);
assert.equal(
  w1GuiRisk.resolutionPlaybook.outputRefs.includes(
    "ops/release/w1-core-flow-review-intake-result.json",
  ),
  true,
  "RC-P1-009 should cite the W1 core-flow review intake result",
);
assert.equal(
  w1GuiRisk.resolutionPlaybook.operatorSteps.some((step) =>
    step.includes(w1CoreFlowReviewCommand),
  ),
  true,
  "RC-P1-009 should validate W1 core-flow owner review with the real CLI before closure",
);
assert.equal(
  checklist.riskLedger.openP1.some(
    (risk) =>
      risk.id === "RC-P1-010" &&
      risk.title.includes("PK") &&
      risk.degradation.includes("pk.enabled"),
  ),
  true,
  "RC checklist should track PK GUI evidence",
);
assert.equal(
  checklist.riskLedger.openP1.some(
    (risk) =>
      risk.id === "RC-P1-003" &&
      risk.title.includes("Cocos splash") &&
      risk.degradation.includes("customSplash/removeSplash") &&
      risk.degradation.includes("incomplete"),
  ),
  true,
  "RC checklist should track the inspected Cocos information profile state",
);

for (const risk of checklist.riskLedger.openP1) {
  assert.equal(typeof risk.owner, "string");
  assert.equal(risk.owner.length > 0, true);
  assert.match(risk.dueAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  assert.equal(typeof risk.degradation, "string");
  assert.equal(risk.degradation.length > 0, true);
  assert.equal(
    typeof risk.resolutionPlaybook,
    "object",
    `${risk.id} should include an RC risk resolution playbook`,
  );
  assert.equal(risk.resolutionPlaybook.riskId, risk.id);
  assert.equal(Array.isArray(risk.resolutionPlaybook.operatorSteps), true);
  assert.equal(
    risk.resolutionPlaybook.operatorSteps.length >= 3,
    true,
    `${risk.id} playbook should have concrete operator steps`,
  );
  assert.equal(Array.isArray(risk.resolutionPlaybook.recordOnly), true);
  assert.equal(
    risk.resolutionPlaybook.recordOnly.includes("evidence id"),
    true,
    `${risk.id} playbook should record evidence ids`,
  );
  assert.equal(
    risk.resolutionPlaybook.recordOnly.includes("owner conclusion"),
    true,
    `${risk.id} playbook should record owner conclusions`,
  );
  assert.equal(Array.isArray(risk.resolutionPlaybook.doNotRecord), true);
  assert.equal(
    risk.resolutionPlaybook.doNotRecord.includes("raw evidence file"),
    true,
    `${risk.id} playbook should ban raw evidence files in repository`,
  );
  assert.equal(Array.isArray(risk.resolutionPlaybook.outputRefs), true);
  assert.equal(
    risk.resolutionPlaybook.outputRefs.includes("ops/release/w4-02-rc-checklist.json"),
    true,
    `${risk.id} playbook should update the RC checklist`,
  );
}

const serialized = JSON.stringify(checklist);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|openid|unionid/i.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

console.log("W4-02 RC checklist passed");
