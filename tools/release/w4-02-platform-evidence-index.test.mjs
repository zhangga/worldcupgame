import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const index = readJson("ops/release/w4-02-platform-evidence-index.json");
const pkGuiReviewCommand =
  "node tools/release/w2-03-pk-gui-review-intake.mjs --validate ops/release/w2-03-pk-gui-review-intake-report.json --output ops/release/w2-03-pk-gui-review-intake-result.json";

assert.equal(index.version, "w4-02-platform-evidence-index-20260519");
assert.equal(index.project, "夏日足球杯");
assert.equal(index.releaseDate, "2026-06-11");
assert.deepEqual(index.localGates, [
  "W4-02:platform-evidence-index",
  "W4-02:platform-evidence-review-intake",
]);
assert.equal(index.policy.rawEvidenceCommitted, false);
assert.equal(index.policy.redactedIndexOnly, true);
assert.equal(
  index.policy.rawEvidenceStorage.includes("external"),
  true,
  "raw evidence should be kept outside the repository",
);

const requiredFlowIds = [
  "cocos_wdt_rc_flow",
  "poster_save_share",
  "group_code2session_decrypt",
  "pk_opponent_gui",
  "ad_complete_watch",
  "leaderboard_recalculate",
];
const flowsById = new Map(index.flows.map((flow) => [flow.id, flow]));

for (const flowId of requiredFlowIds) {
  assert.equal(flowsById.has(flowId), true, `missing platform evidence flow: ${flowId}`);
}

for (const flow of index.flows) {
  assert.equal(typeof flow.name, "string");
  assert.equal(flow.name.length > 0, true);
  assert.equal(typeof flow.owner, "string");
  assert.equal(flow.owner.length > 0, true);
  assert.match(flow.status, /^(pass|pass_local|blocked|needs_review)$/);
  assert.match(flow.dueAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  assert.equal(Array.isArray(flow.requiredEvidence), true);
  assert.equal(flow.requiredEvidence.length > 0, true);
  assert.equal(Array.isArray(flow.evidenceRefs), true);
  assert.equal(typeof flow.degradation, "string");
  assert.equal(flow.degradation.length > 0, true);

  if (flow.status === "pass") {
    assert.equal(
      flow.evidenceRefs.some((evidence) =>
        ["wdt", "real_device", "cloudbase_live", "staging_live"].includes(
          evidence.sourceType,
        ),
      ),
      true,
      `${flow.id} cannot pass without live/platform evidence`,
    );
    assert.deepEqual(flow.missingEvidence, []);
  } else {
    assert.equal(
      Array.isArray(flow.missingEvidence) && flow.missingEvidence.length > 0,
      true,
      `${flow.id} should list missing evidence while not pass`,
    );
    assert.equal(
      typeof flow.collectionPlaybook,
      "object",
      `${flow.id} should include a collection playbook while evidence is incomplete`,
    );
    assert.equal(flow.collectionPlaybook.flowId, flow.id);
    assert.equal(flow.collectionPlaybook.remoteSwitch, flow.remoteSwitch);
    assert.equal(Array.isArray(flow.collectionPlaybook.operatorSteps), true);
    assert.equal(
      flow.collectionPlaybook.operatorSteps.length >= 3,
      true,
      `${flow.id} collection playbook should have concrete operator steps`,
    );
    assert.equal(Array.isArray(flow.collectionPlaybook.recordOnly), true);
    assert.equal(
      flow.collectionPlaybook.recordOnly.includes("evidence id"),
      true,
      `${flow.id} playbook should record evidence ids instead of raw files`,
    );
    assert.equal(Array.isArray(flow.collectionPlaybook.doNotRecord), true);
    assert.equal(
      flow.collectionPlaybook.doNotRecord.includes("raw screenshots or recordings"),
      true,
      `${flow.id} playbook should ban raw visual evidence in repository`,
    );
    assert.equal(Array.isArray(flow.collectionPlaybook.outputRefs), true);
    assert.equal(
      flow.collectionPlaybook.outputRefs.includes("ops/release/w4-02-platform-evidence-index.json"),
      true,
      `${flow.id} playbook should update the platform evidence index`,
    );
    assert.equal(
      flow.collectionPlaybook.outputRefs.includes(
        "ops/release/w4-02-platform-evidence-review-intake-contract.json",
      ),
      true,
      `${flow.id} playbook should cite the platform evidence review intake contract`,
    );
    assert.equal(
      flow.collectionPlaybook.outputRefs.includes(
        "ops/release/w4-02-platform-evidence-review-intake-result.json",
      ),
      true,
      `${flow.id} playbook should cite the platform evidence review intake result`,
    );
    assert.equal(
      flow.collectionPlaybook.operatorSteps.some((step) =>
        step.includes("w4-02-platform-evidence-review-intake.mjs --validate"),
      ),
      true,
      `${flow.id} playbook should run the W4-02 platform evidence review intake CLI`,
    );
    assert.equal(typeof flow.collectionPlaybook.fallbackDecision, "string");
    assert.equal(
      flow.collectionPlaybook.fallbackDecision.includes(flow.remoteSwitch),
      true,
      `${flow.id} fallback decision should name its remote switch`,
    );
  }

  for (const evidence of flow.evidenceRefs) {
    assert.equal(typeof evidence.id, "string");
    assert.match(evidence.sourceType, /^(automated_gate|doc_index|wdt|real_device|cloudbase_live|staging_live|owner_signoff)$/);
    assert.equal(
      /ops\/playtest\/.*\/evidence\//.test(evidence.ref || ""),
      false,
      `${flow.id}/${evidence.id} should not point to raw evidence under ops/playtest/**/evidence`,
    );
  }
}

const posterFlow = flowsById.get("poster_save_share");
const cocosFlow = flowsById.get("cocos_wdt_rc_flow");
assert.equal(cocosFlow.status, "needs_review");
assert.equal(
  cocosFlow.evidenceRefs.some((evidence) => evidence.id === "W1-GUI:core-flow-evidence"),
  true,
  "Cocos/WDT platform flow should cite the Wave 1 GUI evidence gate",
);
assert.equal(
  cocosFlow.missingEvidence.includes("fresh_wave1_cocos_wdt_core_flow"),
  true,
);
assert.equal(
  cocosFlow.missingEvidence.includes("wave1_gui_owner_conclusion"),
  true,
);

assert.equal(posterFlow.remoteSwitch, "poster.enabled");
assert.equal(posterFlow.status, "pass_local");
assert.equal(
  posterFlow.missingEvidence.includes("wdt_save_album_result"),
  true,
);
assert.equal(
  posterFlow.missingEvidence.includes("wdt_share_payload_result"),
  true,
);

const groupFlow = flowsById.get("group_code2session_decrypt");
assert.equal(groupFlow.remoteSwitch, "groupShare.enabled");
assert.equal(groupFlow.status, "blocked");
assert.equal(
  groupFlow.requiredEvidence.includes("code2Session live requestId"),
  true,
);
assert.equal(
  groupFlow.missingEvidence.includes("cloudbase_code2session_request_id"),
  true,
);

const adFlow = flowsById.get("ad_complete_watch");
const pkFlow = flowsById.get("pk_opponent_gui");
assert.equal(pkFlow.remoteSwitch, "pk.enabled");
assert.equal(pkFlow.status, "needs_review");
assert.equal(pkFlow.requiredForProduction, false);
assert.equal(
  pkFlow.evidenceRefs.some((evidence) => evidence.id === "W2-03:pk-gui-evidence"),
  true,
  "PK platform flow should cite the W2-03 PK GUI evidence gate",
);
assert.equal(
  pkFlow.collectionPlaybook.outputRefs.includes(
    "ops/release/w2-03-pk-gui-review-intake-contract.json",
  ),
  true,
  "PK platform flow should cite the W2-03 PK GUI review intake contract",
);
assert.equal(
  pkFlow.collectionPlaybook.outputRefs.includes(
    "ops/release/w2-03-pk-gui-review-intake-result.json",
  ),
  true,
  "PK platform flow should cite the W2-03 PK GUI review intake result",
);
assert.equal(
  pkFlow.collectionPlaybook.operatorSteps.some((step) =>
    step.includes(pkGuiReviewCommand),
  ),
  true,
  "PK platform flow should run the real W2-03 PK GUI review intake CLI",
);
assert.equal(
  pkFlow.missingEvidence.includes("wdt_pk_opponent_candidate_selection"),
  true,
);
assert.equal(
  pkFlow.missingEvidence.includes("wdt_pk_battle_report_generation"),
  true,
);

assert.equal(adFlow.remoteSwitch, "ad.enabled");
assert.equal(adFlow.requiredForProduction, false);
assert.equal(
  adFlow.missingEvidence.includes("wdt_complete_watch_callback"),
  true,
);

const leaderboardFlow = flowsById.get("leaderboard_recalculate");
assert.equal(leaderboardFlow.remoteSwitch, "leaderboard.enabled");
assert.equal(
  leaderboardFlow.missingEvidence.includes("staging_scheduled_recalculate_run"),
  true,
);

const serialized = JSON.stringify(index);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

console.log("W4-02 platform evidence index passed");
