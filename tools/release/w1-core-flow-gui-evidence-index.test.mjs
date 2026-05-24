import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const index = readJson("ops/release/w1-core-flow-gui-evidence-index.json");

assert.equal(index.version, "w1-core-flow-gui-evidence-index-20260519");
assert.equal(index.project, "夏日足球杯");
assert.equal(index.releaseDate, "2026-06-11");
assert.equal(index.status, "needs_review");
assert.deepEqual(index.localGates, [
  "W1-GUI:core-flow-evidence",
  "W1-GUI:core-flow-review-intake",
]);
assert.equal(index.policy.rawEvidenceCommitted, false);
assert.equal(index.policy.redactedIndexOnly, true);
assert.equal(
  index.policy.rawEvidenceStorage.includes("external"),
  true,
  "raw Wave 1 GUI evidence should stay outside the repository",
);
assert.equal(index.policy.visualBaseline.orientation, "portrait");
assert.equal(index.policy.visualBaseline.designResolution, "720x1280");

const requiredSurfaceIds = [
  "onboarding_first_session",
  "match_center_scan",
  "match_detail_prediction_states",
  "settlement_claim_reveal",
  "growth_upgrade_flow",
  "post_match_share_band",
];
const surfacesById = new Map(index.surfaces.map((surface) => [surface.id, surface]));

for (const surfaceId of requiredSurfaceIds) {
  assert.equal(surfacesById.has(surfaceId), true, `missing Wave 1 GUI surface: ${surfaceId}`);
}

for (const surface of index.surfaces) {
  assert.equal(typeof surface.name, "string");
  assert.equal(surface.name.length > 0, true);
  assert.equal(typeof surface.owner, "string");
  assert.equal(surface.owner.length > 0, true);
  assert.match(surface.status, /^(pass|needs_review|blocked)$/);
  assert.match(surface.dueAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  assert.equal(Array.isArray(surface.requiredEvidence), true);
  assert.equal(surface.requiredEvidence.length > 0, true);
  assert.equal(
    surface.requiredEvidence.some((item) => item.includes("Cocos Preview 720x1280")),
    true,
    `${surface.id} should require fresh Cocos Preview evidence`,
  );
  assert.equal(
    surface.requiredEvidence.some((item) => item.includes("WDT 720x1280")),
    true,
    `${surface.id} should require fresh WDT evidence`,
  );
  assert.equal(Array.isArray(surface.acceptanceChecks), true);
  assert.equal(
    surface.acceptanceChecks.some((item) => item.includes("no overlap")),
    true,
    `${surface.id} should include a no-overlap visual check`,
  );
  assert.equal(
    surface.acceptanceChecks.some((item) => item.includes("tap target")),
    true,
    `${surface.id} should include tap-target acceptance`,
  );
  assert.equal(
    surface.acceptanceChecks.some((item) => item.includes("production copy")),
    true,
    `${surface.id} should include production-copy acceptance`,
  );
  assert.equal(Array.isArray(surface.evidenceRefs), true);
  assert.equal(
    surface.evidenceRefs.some((evidence) => evidence.sourceType === "automated_gate"),
    true,
    `${surface.id} should cite at least one automated gate`,
  );
  assert.equal(Array.isArray(surface.missingEvidence), true);

  if (surface.status === "pass") {
    assert.deepEqual(surface.missingEvidence, []);
  } else {
    assert.equal(
      surface.missingEvidence.some((item) => item.includes("fresh_cocos_720x1280")),
      true,
      `${surface.id} should list missing fresh Cocos evidence`,
    );
    assert.equal(
      surface.missingEvidence.some((item) => item.includes("fresh_wdt_720x1280")),
      true,
      `${surface.id} should list missing fresh WDT evidence`,
    );
    assert.equal(
      typeof surface.collectionPlaybook,
      "object",
      `${surface.id} should include a GUI collection playbook`,
    );
    assert.equal(surface.collectionPlaybook.surfaceId, surface.id);
    assert.equal(Array.isArray(surface.collectionPlaybook.operatorSteps), true);
    assert.equal(
      surface.collectionPlaybook.operatorSteps.length >= 3,
      true,
      `${surface.id} playbook should have concrete operator steps`,
    );
    assert.equal(Array.isArray(surface.collectionPlaybook.recordOnly), true);
    assert.equal(
      surface.collectionPlaybook.recordOnly.includes("evidence id"),
      true,
      `${surface.id} playbook should record evidence ids`,
    );
    assert.equal(
      surface.collectionPlaybook.recordOnly.includes("owner conclusion"),
      true,
      `${surface.id} playbook should record owner conclusions`,
    );
    assert.equal(Array.isArray(surface.collectionPlaybook.doNotRecord), true);
    assert.equal(
      surface.collectionPlaybook.doNotRecord.includes("raw screenshot or recording"),
      true,
      `${surface.id} playbook should ban raw visual files in repository`,
    );
    assert.equal(Array.isArray(surface.collectionPlaybook.outputRefs), true);
    assert.equal(
      surface.collectionPlaybook.outputRefs.includes(
        "ops/release/w1-core-flow-gui-evidence-index.json",
      ),
      true,
      `${surface.id} playbook should update the Wave 1 GUI evidence index`,
    );
    assert.equal(
      surface.collectionPlaybook.outputRefs.includes(
        "ops/release/w1-core-flow-review-intake-contract.json",
      ),
      true,
      `${surface.id} playbook should cite the Wave 1 GUI review intake contract`,
    );
    assert.equal(typeof surface.collectionPlaybook.fallbackDecision, "string");
    assert.equal(surface.collectionPlaybook.fallbackDecision.length > 0, true);
  }

  for (const evidence of surface.evidenceRefs) {
    assert.equal(typeof evidence.id, "string");
    assert.match(evidence.sourceType, /^(automated_gate|doc_index|cocos_preview|wdt|owner_signoff)$/);
    assert.equal(
      /ops\/playtest\/.*\/evidence\//.test(evidence.ref || ""),
      false,
      `${surface.id}/${evidence.id} should not point to raw evidence under ops/playtest/**/evidence`,
    );
  }
}

const predictionSurface = surfacesById.get("match_detail_prediction_states");
assert.equal(
  predictionSurface.evidenceRefs.some((evidence) => evidence.id === "W1-02:prediction-states"),
  true,
  "prediction GUI surface should cite the W1-02 state model gate",
);

const growthSurface = surfacesById.get("growth_upgrade_flow");
assert.equal(
  growthSurface.evidenceRefs.some((evidence) => evidence.id === "W1-03:promotion-moment"),
  true,
  "growth GUI surface should cite the W1-03 promotion moment gate",
);

const shareBand = surfacesById.get("post_match_share_band");
assert.equal(
  shareBand.evidenceRefs.some((evidence) => evidence.id === "W2-GUI:post-match-share-band-layout"),
  true,
  "post-match share band should cite the 720x1280 layout guard",
);

const incompleteSurfaceIds = index.surfaces
  .filter((surface) => surface.status !== "pass")
  .map((surface) => surface.id)
  .sort();

assert.deepEqual(index.releaseGate.blockingSurfaceIds.toSorted(), incompleteSurfaceIds);
assert.equal(index.releaseGate.blocksProduction, true);
assert.equal(index.releaseGate.productionStatus, "needs_review");
assert.equal(
  index.releaseGate.nextAction.includes("720x1280"),
  true,
  "next action should name the portrait evidence requirement",
);

const serialized = JSON.stringify(index);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);

console.log("W1 core flow GUI evidence index passed");
