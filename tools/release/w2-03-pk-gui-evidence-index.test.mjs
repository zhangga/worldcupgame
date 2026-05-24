import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const index = readJson("ops/release/w2-03-pk-gui-evidence-index.json");
const pkGuiReviewCommand =
  "node tools/release/w2-03-pk-gui-review-intake.mjs --validate ops/release/w2-03-pk-gui-review-intake-report.json --output ops/release/w2-03-pk-gui-review-intake-result.json";

assert.equal(index.version, "w2-03-pk-gui-evidence-index-20260519");
assert.equal(index.project, "夏日足球杯");
assert.equal(index.releaseDate, "2026-06-11");
assert.equal(index.status, "needs_review");
assert.deepEqual(index.localGates, [
  "W2-03:pk-gui-evidence",
  "W2-03:pk-gui-review-intake",
]);
assert.equal(index.policy.rawEvidenceCommitted, false);
assert.equal(index.policy.redactedIndexOnly, true);
assert.equal(
  index.policy.rawEvidenceStorage.includes("external"),
  true,
  "raw PK GUI evidence should stay outside the repository",
);
assert.equal(index.policy.remoteSwitch, "pk.enabled");
assert.equal(index.policy.reviewProfileEnabled, false);
assert.equal(index.policy.grayProductionDefaultEnabled, true);

const requiredSurfaceIds = [
  "pk_entry_visibility",
  "opponent_candidate_selection",
  "opponent_refresh_empty_failure",
  "battle_report_generation",
];
const surfacesById = new Map(index.surfaces.map((surface) => [surface.id, surface]));

for (const surfaceId of requiredSurfaceIds) {
  assert.equal(surfacesById.has(surfaceId), true, `missing PK GUI surface: ${surfaceId}`);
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
    `${surface.id} should require Cocos Preview evidence`,
  );
  assert.equal(
    surface.requiredEvidence.some((item) => item.includes("WDT 720x1280")),
    true,
    `${surface.id} should require WDT evidence`,
  );
  assert.equal(Array.isArray(surface.acceptanceChecks), true);
  assert.equal(
    surface.acceptanceChecks.some((item) => item.includes("no overlap")),
    true,
    `${surface.id} should include a no-overlap check`,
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
  assert.equal(
    surface.acceptanceChecks.some((item) => item.includes("server-generated battle report")),
    true,
    `${surface.id} should keep outcome generation server-side`,
  );
  assert.equal(Array.isArray(surface.evidenceRefs), true);
  assert.equal(
    surface.evidenceRefs.some((evidence) => evidence.sourceType === "automated_gate"),
    true,
    `${surface.id} should cite automated PK gates`,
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
      `${surface.id} should include a PK GUI collection playbook`,
    );
    assert.equal(surface.collectionPlaybook.surfaceId, surface.id);
    assert.equal(surface.collectionPlaybook.remoteSwitch, "pk.enabled");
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
        "ops/release/w2-03-pk-gui-evidence-index.json",
      ),
      true,
      `${surface.id} playbook should update the PK GUI evidence index`,
    );
    assert.equal(
      surface.collectionPlaybook.outputRefs.includes(
        "ops/release/w2-03-pk-gui-review-intake-contract.json",
      ),
      true,
      `${surface.id} playbook should cite the PK GUI review intake contract`,
    );
    assert.equal(
      surface.collectionPlaybook.outputRefs.includes(
        "ops/release/w2-03-pk-gui-review-intake-result.json",
      ),
      true,
      `${surface.id} playbook should cite the PK GUI review intake result`,
    );
    assert.equal(
      surface.collectionPlaybook.operatorSteps.some((step) =>
        step.includes(pkGuiReviewCommand),
      ),
      true,
      `${surface.id} playbook should run the real PK GUI review intake CLI`,
    );
    assert.equal(typeof surface.collectionPlaybook.fallbackDecision, "string");
    assert.equal(
      surface.collectionPlaybook.fallbackDecision.includes("pk.enabled"),
      true,
      `${surface.id} fallback decision should name pk.enabled`,
    );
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

const candidateSurface = surfacesById.get("opponent_candidate_selection");
assert.equal(
  candidateSurface.evidenceRefs.some((evidence) => evidence.id === "W2-03:pk-opponent-flow"),
  true,
  "candidate selection should cite the W2-03 opponent flow gate",
);
assert.equal(
  candidateSurface.requiredEvidence.includes("AI and leaderboard fallback candidate visible without WeChat friend graph"),
  true,
);

const reportSurface = surfacesById.get("battle_report_generation");
assert.equal(
  reportSurface.evidenceRefs.some((evidence) => evidence.id === "M10"),
  true,
  "battle report generation should cite server-side pk.simulate",
);
assert.equal(
  reportSurface.acceptanceChecks.some((item) => item.includes("client does not decide win/loss")),
  true,
);

const incompleteSurfaceIds = index.surfaces
  .filter((surface) => surface.status !== "pass")
  .map((surface) => surface.id)
  .sort();

assert.deepEqual(index.releaseGate.blockingSurfaceIds.toSorted(), incompleteSurfaceIds);
assert.equal(index.releaseGate.blocksProduction, false);
assert.equal(index.releaseGate.productionStatus, "needs_review");
assert.equal(index.releaseGate.remoteSwitch, "pk.enabled");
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

console.log("W2-03 PK GUI evidence index passed");
