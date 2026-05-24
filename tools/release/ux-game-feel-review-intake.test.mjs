import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildUxGameFeelReviewIntakeContract,
  validateUxGameFeelReview,
} from "./ux-game-feel-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/ux-game-feel-review-intake-contract.json",
);

function makeAcceptedReview() {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    reviewedAt: "2026-05-22T10:30:00+08:00",
    surfaceId: "player_home_game_feel",
    orientation: "portrait",
    viewport: "720x1280",
    rawMediaCommitted: false,
    evidenceRefs: [
      {
        id: "UX02-COCOS-PLAYER-HOME-001",
        evidenceKey: "fresh_cocos_720x1280_player_home_game_feel",
        sourceType: "cocos_preview",
        ref: "external-private://ux02/player-home-cocos",
        viewport: "720x1280",
        result: "accepted",
        rawMediaCommitted: false,
      },
      {
        id: "UX02-WDT-PLAYER-HOME-001",
        evidenceKey: "fresh_wdt_720x1280_player_home_game_feel",
        sourceType: "wdt",
        ref: "external-private://ux02/player-home-wdt",
        viewport: "720x1280",
        result: "accepted",
        rawMediaCommitted: false,
      },
      {
        id: "UX02-OWNER-SIGNOFF-001",
        evidenceKey: "ux_owner_signoff",
        sourceType: "owner_signoff",
        ref: "ops/release/ux-game-feel-evidence-index.json",
        result: "accepted",
        rawMediaCommitted: false,
      },
      {
        id: "COCOS-INFO-OWNER-001",
        evidenceKey: "cocos_information_json_release_owner_confirmation",
        sourceType: "owner_signoff",
        ref: "client/settings/v2/packages/information.json",
        result: "accepted",
        rawMediaCommitted: false,
      },
    ],
    visualChecks: {
      playerHomeVisible: true,
      promotionMomentVisible: true,
      attributeUpgradeFeedbackVisible: true,
      noOverlap: true,
      tapTargetsUsable: true,
      productionCopyOnly: true,
    },
    cocosInformationProfile: {
      path: "client/settings/v2/packages/information.json",
      releaseOwnerConfirmed: true,
      customSplash: {
        enable: true,
        complete: false,
        formHost: "creator-api.cocos.com",
        formSidRedacted: true,
      },
      removeSplash: {
        enable: true,
        complete: false,
        formHost: "creator-api.cocos.com",
        formSidRedacted: true,
      },
    },
  };
}

async function main() {
  const contract = await buildUxGameFeelReviewIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(contract.version, "ux-game-feel-review-intake-contract-20260519");
  assert.equal(contract.status, "awaiting_fresh_visual_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.equal(contract.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");
  assert.equal(contract.surfaceId, "player_home_game_feel");
  assert.equal(contract.requiredViewport, "720x1280");
  assert.deepEqual(contract.requiredEvidenceKeys, [
    "fresh_cocos_720x1280_player_home_game_feel",
    "fresh_wdt_720x1280_player_home_game_feel",
    "ux_owner_signoff",
    "cocos_information_json_release_owner_confirmation",
  ]);
  assert.equal(
    contract.releaseGateRefs.evidenceIndexPath,
    "ops/release/ux-game-feel-evidence-index.json",
  );
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);
  assert.ok(
    contract.validationRules.some((rule) =>
      rule.includes("sourceType") &&
      rule.includes("result=accepted") &&
      rule.includes("rawMediaCommitted=false"),
    ),
  );
  assert.ok(
    contract.validationRules.some(
      (rule) =>
        rule.includes("reviewedAt") &&
        rule.includes("2026-05-22T00:00:00+08:00"),
    ),
  );

  const accepted = validateUxGameFeelReview({
    review: makeAcceptedReview(),
    reviewPath: "ops/release/ux-game-feel-review-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_owner_review");
  assert.equal(accepted.canUpdateEvidenceIndex, true);
  assert.equal(accepted.canCloseUxGate, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(
    accepted.indexUpdates.map((item) => [item.targetId, item.status]),
    [
      ["player_home_game_feel", "candidate_evidence_ready"],
      ["client/settings/v2/packages/information.json", "candidate_evidence_ready"],
    ],
  );
  assert.ok(accepted.ownerReviewChecklist.includes("evidence id"));
  assert.ok(accepted.ownerReviewChecklist.includes("owner conclusion"));

  const badEvidenceRefQuality = makeAcceptedReview();
  badEvidenceRefQuality.evidenceRefs.find(
    (evidence) =>
      evidence.evidenceKey === "fresh_cocos_720x1280_player_home_game_feel",
  ).result = "needs_review";
  badEvidenceRefQuality.evidenceRefs.find(
    (evidence) =>
      evidence.evidenceKey === "fresh_wdt_720x1280_player_home_game_feel",
  ).sourceType = "cocos_preview";
  badEvidenceRefQuality.evidenceRefs.find(
    (evidence) => evidence.evidenceKey === "ux_owner_signoff",
  ).rawMediaCommitted = true;

  const blockedBadEvidenceRefQuality = validateUxGameFeelReview({
    review: badEvidenceRefQuality,
    reviewPath: "ops/release/ux-game-feel-review-intake-report.json",
    contract,
  });

  assert.equal(
    blockedBadEvidenceRefQuality.status,
    "blocked_unsafe_review_record",
  );
  assert.equal(blockedBadEvidenceRefQuality.canUpdateEvidenceIndex, false);
  assert.equal(blockedBadEvidenceRefQuality.canCloseUxGate, false);
  assert.ok(
    blockedBadEvidenceRefQuality.blockingReasons.includes(
      "evidence fresh_cocos_720x1280_player_home_game_feel result is not accepted",
    ),
  );
  assert.ok(
    blockedBadEvidenceRefQuality.blockingReasons.includes(
      "evidence fresh_wdt_720x1280_player_home_game_feel sourceType is not wdt",
    ),
  );
  assert.ok(
    blockedBadEvidenceRefQuality.blockingReasons.includes(
      "evidence ux_owner_signoff raw media committed flag is not false",
    ),
  );
  assert.ok(
    blockedBadEvidenceRefQuality.indexUpdates.every(
      (item) => item.status === "blocked",
    ),
  );

  const staleReview = makeAcceptedReview();
  staleReview.reviewedAt = "2026-05-19T12:30:00.000Z";

  const blockedStaleReview = validateUxGameFeelReview({
    review: staleReview,
    reviewPath: "ops/release/ux-game-feel-review-intake-report.json",
    contract,
  });

  assert.equal(blockedStaleReview.status, "blocked_unsafe_review_record");
  assert.equal(blockedStaleReview.canUpdateEvidenceIndex, false);
  assert.equal(blockedStaleReview.canCloseUxGate, false);
  assert.ok(
    blockedStaleReview.blockingReasons.includes(
      "reviewedAt is before fresh review cutoff 2026-05-22T00:00:00+08:00",
    ),
  );
  assert.ok(
    blockedStaleReview.indexUpdates.every((item) => item.status === "blocked"),
  );

  const templateOnly = makeAcceptedReview();
  templateOnly.status = "draft_template_not_evidence";
  templateOnly.templateOnly = true;

  const blockedTemplate = validateUxGameFeelReview({
    review: templateOnly,
    reviewPath: "ops/release/ux-game-feel-review-intake-report.json",
    contract,
  });

  assert.equal(blockedTemplate.status, "blocked_unsafe_review_record");
  assert.equal(blockedTemplate.canUpdateEvidenceIndex, false);
  assert.equal(blockedTemplate.canCloseUxGate, false);
  assert.ok(
    blockedTemplate.blockingReasons.includes(
      "review is a template skeleton, not UX game-feel evidence",
    ),
  );
  assert.ok(
    blockedTemplate.indexUpdates.every((item) => item.status === "blocked"),
  );

  const placeholderOnly = makeAcceptedReview();
  placeholderOnly.evidenceRefs[2].ref = "<redacted UX owner signoff>";

  const blockedPlaceholder = validateUxGameFeelReview({
    review: placeholderOnly,
    reviewPath: "ops/release/ux-game-feel-review-intake-report.json",
    contract,
  });

  assert.equal(blockedPlaceholder.status, "blocked_unsafe_review_record");
  assert.equal(blockedPlaceholder.canUpdateEvidenceIndex, false);
  assert.equal(blockedPlaceholder.canCloseUxGate, false);
  assert.ok(
    blockedPlaceholder.blockingReasons.includes(
      "review contains unresolved template placeholders",
    ),
  );
  assert.ok(
    blockedPlaceholder.indexUpdates.every((item) => item.status === "blocked"),
  );

  const tempDir = await mkdtemp(path.join(tmpdir(), "ux-game-feel-review-intake-"));
  const reviewPath = path.join(tempDir, "ux-game-feel-review-intake-report.json");
  const resultPath = path.join(tempDir, "ux-game-feel-review-intake-result.json");
  await writeFile(reviewPath, `${JSON.stringify(makeAcceptedReview(), null, 2)}\n`);
  execFileSync("node", [
    "tools/release/ux-game-feel-review-intake.mjs",
    "--validate",
    reviewPath,
    "--output",
    resultPath,
  ], { cwd: repoRoot, stdio: "pipe" });
  const cliResult = JSON.parse(await readFile(resultPath, "utf8"));

  assert.equal(cliResult.version, "ux-game-feel-review-intake-result-20260519");
  assert.equal(cliResult.status, "accepted_for_owner_review");
  assert.equal(cliResult.canUpdateEvidenceIndex, true);
  assert.equal(cliResult.canCloseUxGate, true);
  assert.equal(cliResult.reviewPath, reviewPath);

  const partialReview = makeAcceptedReview();
  partialReview.evidenceRefs = partialReview.evidenceRefs.filter(
    (evidence) =>
      ![
        "fresh_wdt_720x1280_player_home_game_feel",
        "cocos_information_json_release_owner_confirmation",
      ].includes(evidence.evidenceKey),
  );
  partialReview.cocosInformationProfile.releaseOwnerConfirmed = false;

  const partial = validateUxGameFeelReview({
    review: partialReview,
    reviewPath: "ops/release/ux-game-feel-review-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_owner_review");
  assert.equal(partial.canUpdateEvidenceIndex, true);
  assert.equal(partial.canCloseUxGate, false);
  assert.ok(
    partial.blockingReasons.includes(
      "missing evidence: fresh_wdt_720x1280_player_home_game_feel",
    ),
  );
  assert.ok(
    partial.blockingReasons.includes(
      "missing evidence: cocos_information_json_release_owner_confirmation",
    ),
  );
  assert.ok(partial.blockingReasons.includes("release owner confirmation is missing"));
  assert.deepEqual(
    partial.indexUpdates.map((item) => [item.targetId, item.status]),
    [
      ["player_home_game_feel", "candidate_partial_evidence_ready"],
      ["client/settings/v2/packages/information.json", "blocked"],
    ],
  );

  const unsafe = makeAcceptedReview();
  unsafe.evidenceRefs[0].ref =
    "ops/playtest/m15-gui-qa/evidence/player-home-raw.png";
  unsafe.cocosInformationProfile.customSplash.formUrl =
    "https://creator-api.cocos.com/api/form/show?sid=raw-sid";

  const rejected = validateUxGameFeelReview({
    review: unsafe,
    reviewPath: "ops/release/ux-game-feel-review-intake-report.json",
    contract,
  });

  assert.equal(rejected.status, "blocked_unsafe_review_record");
  assert.equal(rejected.canUpdateEvidenceIndex, false);
  assert.equal(rejected.canCloseUxGate, false);
  assert.ok(rejected.blockingReasons.includes("review contains raw media path or sensitive content"));

  const wrongViewport = makeAcceptedReview();
  wrongViewport.viewport = "750x1334";
  wrongViewport.evidenceRefs[0].viewport = "750x1334";

  const blockedViewport = validateUxGameFeelReview({
    review: wrongViewport,
    reviewPath: "ops/release/ux-game-feel-review-intake-report.json",
    contract,
  });

  assert.equal(blockedViewport.canCloseUxGate, false);
  assert.ok(blockedViewport.blockingReasons.includes("review viewport is not 720x1280"));

  const serializedContract = JSON.stringify(contract);
  assert.match(serializedContract, /player_home_game_feel/);
  assert.doesNotMatch(serializedContract, /sid=|ops\/playtest\/.*\/evidence\//i);
  assert.doesNotMatch(serializedContract, /API_KEY|SECRET|TOKEN|session_key|openid|unionid|1[3-9]\d{9}/i);
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i);
}

await main();
