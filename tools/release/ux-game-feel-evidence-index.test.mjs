import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const index = readJson("ops/release/ux-game-feel-evidence-index.json");
const cocosInformationProfile = readJson("client/settings/v2/packages/information.json");

assert.equal(index.version, "ux-game-feel-evidence-index-20260518");
assert.equal(index.project, "夏日足球杯");
assert.equal(index.releaseDate, "2026-06-11");
assert.equal(index.status, "needs_review");
assert.deepEqual(index.localGates, [
  "UX-GUI:game-feel-evidence",
  "UX-GUI:game-feel-review-intake",
]);
assert.equal(index.policy.rawEvidenceCommitted, false);
assert.equal(index.policy.redactedIndexOnly, true);
assert.equal(
  index.policy.rawEvidenceStorage.includes("external"),
  true,
  "raw visual files should stay outside the repository",
);

const requiredSurfaceIds = [
  "onboarding_branding",
  "match_center",
  "match_detail_prediction",
  "player_home_game_feel",
  "settlement_claim",
  "growth_upgrade",
  "poster_share_entry",
  "feature_flags_review",
];
const surfacesById = new Map(index.surfaces.map((surface) => [surface.id, surface]));

for (const surfaceId of requiredSurfaceIds) {
  assert.equal(surfacesById.has(surfaceId), true, `missing UX surface: ${surfaceId}`);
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
  assert.equal(Array.isArray(surface.evidenceRefs), true);
  assert.equal(Array.isArray(surface.missingEvidence), true);

  if (surface.status === "pass") {
    assert.equal(surface.missingEvidence.length, 0);
    assert.equal(
      surface.evidenceRefs.length > 0,
      true,
      `${surface.id} should cite accepted evidence`,
    );
  } else {
    assert.equal(
      surface.missingEvidence.length > 0,
      true,
      `${surface.id} should list missing evidence while not pass`,
    );
    assert.equal(
      typeof surface.collectionPlaybook,
      "object",
      `${surface.id} should include a visual evidence collection playbook`,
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
      `${surface.id} playbook should record evidence ids instead of raw visual files`,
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
        "ops/release/ux-game-feel-evidence-index.json",
      ),
      true,
      `${surface.id} playbook should update the UX evidence index`,
    );
    assert.equal(typeof surface.collectionPlaybook.fallbackDecision, "string");
    assert.equal(
      surface.collectionPlaybook.fallbackDecision.length > 0,
      true,
      `${surface.id} playbook should describe fallback decision`,
    );
  }

  for (const evidence of surface.evidenceRefs) {
    assert.equal(typeof evidence.id, "string");
    assert.match(
      evidence.sourceType,
      /^(automated_gate|doc_index|cocos_preview|wdt|owner_signoff)$/,
    );
    assert.equal(
      /ops\/playtest\/.*\/evidence\//.test(evidence.ref || ""),
      false,
      `${surface.id}/${evidence.id} should not point to raw evidence under ops/playtest/**/evidence`,
    );
  }
}

const playerHome = surfacesById.get("player_home_game_feel");
assert.equal(playerHome.status, "needs_review");
assert.equal(
  playerHome.requiredEvidence.includes("fresh Cocos Preview 720x1280 Player Home game-feel screenshot"),
  true,
);
assert.equal(
  playerHome.requiredEvidence.includes("fresh WDT 720x1280 Player Home game-feel screenshot or recording"),
  true,
);
assert.equal(playerHome.requiredEvidence.includes("UX owner sign-off"), true);
assert.equal(
  playerHome.missingEvidence.includes("fresh_cocos_720x1280_player_home_game_feel"),
  true,
);
assert.equal(
  playerHome.missingEvidence.includes("fresh_wdt_720x1280_player_home_game_feel"),
  true,
);
assert.equal(playerHome.missingEvidence.includes("ux_owner_signoff"), true);
assert.equal(
  playerHome.evidenceRefs.some((evidence) => evidence.id === "W1-03:promotion-moment"),
  true,
  "Player Home should still cite the automated promotion moment gate",
);

assert.equal(index.clientSettingsReview.path, "client/settings/v2/packages/information.json");
assert.equal(index.clientSettingsReview.status, "needs_review");
assert.equal(
  index.clientSettingsReview.missingEvidence.includes(
    "cocos_information_json_release_owner_confirmation",
  ),
  true,
);
assert.equal(
  index.clientSettingsReview.requiredEvidence.includes(
    "automated inspection records current customSplash/removeSplash state without raw SID",
  ),
  true,
);

const profileInformation = cocosInformationProfile.information;
assert.equal(profileInformation.customSplash.enable, true);
assert.equal(profileInformation.removeSplash.enable, true);
assert.equal(profileInformation.customSplash.customSplash.complete, false);
assert.equal(profileInformation.removeSplash.removeSplash.complete, false);
assert.match(
  profileInformation.customSplash.customSplash.form,
  /^https:\/\/creator-api\.cocos\.com\/api\/form\/show\?sid=/,
);
assert.match(
  profileInformation.removeSplash.removeSplash.form,
  /^https:\/\/creator-api\.cocos\.com\/api\/form\/show\?sid=/,
);

assert.equal(index.clientSettingsReview.automatedInspection.path, index.clientSettingsReview.path);
assert.equal(index.clientSettingsReview.automatedInspection.profileVersion, "1.0.1");
assert.equal(index.clientSettingsReview.automatedInspection.customSplash.enable, true);
assert.equal(index.clientSettingsReview.automatedInspection.customSplash.complete, false);
assert.equal(index.clientSettingsReview.automatedInspection.customSplash.formHost, "creator-api.cocos.com");
assert.equal(index.clientSettingsReview.automatedInspection.customSplash.formSidRedacted, true);
assert.equal(index.clientSettingsReview.automatedInspection.removeSplash.enable, true);
assert.equal(index.clientSettingsReview.automatedInspection.removeSplash.complete, false);
assert.equal(index.clientSettingsReview.automatedInspection.removeSplash.formHost, "creator-api.cocos.com");
assert.equal(index.clientSettingsReview.automatedInspection.removeSplash.formSidRedacted, true);
assert.equal(
  index.clientSettingsReview.automatedInspection.releaseRisk,
  "needs_release_owner_confirmation",
);
assert.equal(
  typeof index.clientSettingsReview.collectionPlaybook,
  "object",
  "client settings review should include a collection playbook",
);
assert.equal(index.clientSettingsReview.collectionPlaybook.path, index.clientSettingsReview.path);
assert.equal(Array.isArray(index.clientSettingsReview.collectionPlaybook.operatorSteps), true);
assert.equal(
  index.clientSettingsReview.collectionPlaybook.operatorSteps.length >= 3,
  true,
  "client settings playbook should have concrete operator steps",
);
assert.equal(Array.isArray(index.clientSettingsReview.collectionPlaybook.recordOnly), true);
assert.equal(
  index.clientSettingsReview.collectionPlaybook.recordOnly.includes("owner conclusion"),
  true,
  "client settings playbook should record owner conclusions",
);
assert.equal(Array.isArray(index.clientSettingsReview.collectionPlaybook.doNotRecord), true);
assert.equal(
  index.clientSettingsReview.collectionPlaybook.doNotRecord.includes("raw SID URL"),
  true,
  "client settings playbook should ban raw SID URLs",
);
assert.equal(Array.isArray(index.clientSettingsReview.collectionPlaybook.outputRefs), true);
assert.equal(
  index.clientSettingsReview.collectionPlaybook.outputRefs.includes(
    "ops/release/ux-game-feel-evidence-index.json",
  ),
  true,
  "client settings playbook should update the UX evidence index",
);
assert.equal(typeof index.clientSettingsReview.collectionPlaybook.fallbackDecision, "string");
assert.equal(index.clientSettingsReview.collectionPlaybook.fallbackDecision.length > 0, true);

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
  "next action should name the visual capture requirement",
);

const serialized = JSON.stringify(index);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
assert.equal(/sid=/.test(serialized), false);

console.log("UX Game-Feel evidence index passed");
