import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildW1CoreFlowReviewIntakeContract,
  validateW1CoreFlowReview,
} from "./w1-core-flow-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/w1-core-flow-review-intake-contract.json",
);

const requiredSurfaceIds = [
  "onboarding_first_session",
  "match_center_scan",
  "match_detail_prediction_states",
  "settlement_claim_reveal",
  "growth_upgrade_flow",
  "post_match_share_band",
];

function evidenceRefs(surfaceId) {
  return [
    {
      id: `W1-GUI-COCOS-${surfaceId}`,
      evidenceKey: `fresh_cocos_720x1280_${surfaceId}`,
      sourceType: "cocos_preview",
      ref: `external-private://w1-core-flow/${surfaceId}/cocos`,
      viewport: "720x1280",
      result: "accepted",
      rawMediaCommitted: false,
    },
    {
      id: `W1-GUI-WDT-${surfaceId}`,
      evidenceKey: `fresh_wdt_720x1280_${surfaceId}`,
      sourceType: "wdt",
      ref: `external-private://w1-core-flow/${surfaceId}/wdt`,
      viewport: "720x1280",
      result: "accepted",
      rawMediaCommitted: false,
    },
    {
      id: `W1-GUI-OWNER-${surfaceId}`,
      evidenceKey: `owner_conclusion_${surfaceId}`,
      sourceType: "owner_signoff",
      ref: `external-private://w1-core-flow/${surfaceId}/owner-signoff`,
      result: "accepted",
      rawMediaCommitted: false,
    },
  ];
}

function makeAcceptedReview() {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    reviewedAt: "2026-05-22T10:30:00+08:00",
    orientation: "portrait",
    viewport: "720x1280",
    rawMediaCommitted: false,
    surfaces: requiredSurfaceIds.map((surfaceId) => ({
      surfaceId,
      evidenceRefs: evidenceRefs(surfaceId),
      acceptanceChecks: {
        noOverlap: true,
        tapTargetsUsable: true,
        productionCopyOnly: true,
      },
      ownerConclusion: "accepted",
      rawMediaCommitted: false,
    })),
  };
}

async function main() {
  const contract = await buildW1CoreFlowReviewIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(contract.version, "w1-core-flow-review-intake-contract-20260519");
  assert.equal(contract.status, "awaiting_fresh_core_flow_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.equal(contract.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");
  assert.equal(contract.taskId, "W1-GUI");
  assert.equal(contract.requiredViewport, "720x1280");
  assert.equal(contract.requiredOrientation, "portrait");
  assert.deepEqual(contract.requiredSurfaceIds, requiredSurfaceIds);
  assert.deepEqual(contract.requiredAcceptanceChecks, [
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
  ]);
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
  assert.equal(contract.requiredEvidenceKeys.length, requiredSurfaceIds.length * 3);
  for (const surfaceId of requiredSurfaceIds) {
    assert.ok(contract.requiredEvidenceKeys.includes(`fresh_cocos_720x1280_${surfaceId}`));
    assert.ok(contract.requiredEvidenceKeys.includes(`fresh_wdt_720x1280_${surfaceId}`));
    assert.ok(contract.requiredEvidenceKeys.includes(`owner_conclusion_${surfaceId}`));
  }
  assert.equal(
    contract.releaseGateRefs.evidenceIndexPath,
    "ops/release/w1-core-flow-gui-evidence-index.json",
  );
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);
  assert.equal(contract.indexTargets.length, requiredSurfaceIds.length);

  const accepted = validateW1CoreFlowReview({
    review: makeAcceptedReview(),
    reviewPath: "ops/release/w1-core-flow-review-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_owner_review");
  assert.equal(accepted.canUpdateEvidenceIndex, true);
  assert.equal(accepted.canCloseGuiGate, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(
    accepted.indexUpdates.map((item) => [item.targetId, item.status]),
    requiredSurfaceIds.map((surfaceId) => [
      surfaceId,
      "candidate_evidence_ready",
    ]),
  );
  assert.ok(accepted.ownerReviewChecklist.includes("evidence id"));
  assert.ok(accepted.ownerReviewChecklist.includes("owner conclusion"));

  const badEvidenceRefQuality = makeAcceptedReview();
  const badEvidenceSurface = badEvidenceRefQuality.surfaces.find(
    (surface) => surface.surfaceId === "onboarding_first_session",
  );
  badEvidenceSurface.evidenceRefs.find(
    (evidence) =>
      evidence.evidenceKey === "fresh_cocos_720x1280_onboarding_first_session",
  ).result = "needs_review";
  badEvidenceSurface.evidenceRefs.find(
    (evidence) =>
      evidence.evidenceKey === "fresh_wdt_720x1280_onboarding_first_session",
  ).sourceType = "cocos_preview";
  badEvidenceSurface.evidenceRefs.find(
    (evidence) =>
      evidence.evidenceKey === "owner_conclusion_onboarding_first_session",
  ).rawMediaCommitted = true;

  const blockedBadEvidenceRefQuality = validateW1CoreFlowReview({
    review: badEvidenceRefQuality,
    reviewPath: "ops/release/w1-core-flow-review-intake-report.json",
    contract,
  });

  assert.equal(
    blockedBadEvidenceRefQuality.status,
    "blocked_unsafe_review_record",
  );
  assert.equal(blockedBadEvidenceRefQuality.canUpdateEvidenceIndex, false);
  assert.equal(blockedBadEvidenceRefQuality.canCloseGuiGate, false);
  assert.ok(
    blockedBadEvidenceRefQuality.blockingReasons.includes(
      "evidence fresh_cocos_720x1280_onboarding_first_session result is not accepted",
    ),
  );
  assert.ok(
    blockedBadEvidenceRefQuality.blockingReasons.includes(
      "evidence fresh_wdt_720x1280_onboarding_first_session sourceType is not wdt",
    ),
  );
  assert.ok(
    blockedBadEvidenceRefQuality.blockingReasons.includes(
      "evidence owner_conclusion_onboarding_first_session raw media committed flag is not false",
    ),
  );
  assert.ok(
    blockedBadEvidenceRefQuality.indexUpdates.every(
      (item) => item.status === "blocked",
    ),
  );

  const staleReview = makeAcceptedReview();
  staleReview.reviewedAt = "2026-05-19T14:30:00.000Z";

  const blockedStaleReview = validateW1CoreFlowReview({
    review: staleReview,
    reviewPath: "ops/release/w1-core-flow-review-intake-report.json",
    contract,
  });

  assert.equal(blockedStaleReview.status, "blocked_unsafe_review_record");
  assert.equal(blockedStaleReview.canUpdateEvidenceIndex, false);
  assert.equal(blockedStaleReview.canCloseGuiGate, false);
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

  const blockedTemplate = validateW1CoreFlowReview({
    review: templateOnly,
    reviewPath: "ops/release/w1-core-flow-review-intake-report.json",
    contract,
  });

  assert.equal(blockedTemplate.status, "blocked_unsafe_review_record");
  assert.equal(blockedTemplate.canUpdateEvidenceIndex, false);
  assert.equal(blockedTemplate.canCloseGuiGate, false);
  assert.ok(
    blockedTemplate.blockingReasons.includes(
      "review is a template skeleton, not Wave 1 GUI evidence",
    ),
  );
  assert.ok(
    blockedTemplate.indexUpdates.every((item) => item.status === "blocked"),
  );

  const placeholderOnly = makeAcceptedReview();
  placeholderOnly.surfaces[0].evidenceRefs[2].ref =
    "<redacted owner conclusion>";

  const blockedPlaceholder = validateW1CoreFlowReview({
    review: placeholderOnly,
    reviewPath: "ops/release/w1-core-flow-review-intake-report.json",
    contract,
  });

  assert.equal(blockedPlaceholder.status, "blocked_unsafe_review_record");
  assert.equal(blockedPlaceholder.canUpdateEvidenceIndex, false);
  assert.equal(blockedPlaceholder.canCloseGuiGate, false);
  assert.ok(
    blockedPlaceholder.blockingReasons.includes(
      "review contains unresolved template placeholders",
    ),
  );
  assert.ok(
    blockedPlaceholder.indexUpdates.every((item) => item.status === "blocked"),
  );

  const tempDir = await mkdtemp(path.join(tmpdir(), "w1-core-flow-review-intake-"));
  const reviewPath = path.join(tempDir, "w1-core-flow-review-intake-report.json");
  const resultPath = path.join(tempDir, "w1-core-flow-review-intake-result.json");
  await writeFile(reviewPath, `${JSON.stringify(makeAcceptedReview(), null, 2)}\n`);
  execFileSync(process.execPath, [
    "tools/release/w1-core-flow-review-intake.mjs",
    "--validate",
    reviewPath,
    "--output",
    resultPath,
  ], {
    cwd: repoRoot,
    stdio: "pipe",
  });
  const cliResult = JSON.parse(await readFile(resultPath, "utf8"));
  assert.equal(cliResult.version, "w1-core-flow-review-intake-result-20260519");
  assert.equal(cliResult.status, "accepted_for_owner_review");
  assert.equal(cliResult.canUpdateEvidenceIndex, true);
  assert.equal(cliResult.canCloseGuiGate, true);
  assert.equal(cliResult.reviewPath, reviewPath);

  const partialReview = makeAcceptedReview();
  const partialSurface = partialReview.surfaces.find(
    (surface) => surface.surfaceId === "match_center_scan",
  );
  partialSurface.evidenceRefs = partialSurface.evidenceRefs.filter(
    (evidence) =>
      ![
        "fresh_wdt_720x1280_match_center_scan",
        "owner_conclusion_match_center_scan",
      ].includes(evidence.evidenceKey),
  );
  partialSurface.ownerConclusion = "needs_review";

  const partial = validateW1CoreFlowReview({
    review: partialReview,
    reviewPath: "ops/release/w1-core-flow-review-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_owner_review");
  assert.equal(partial.canUpdateEvidenceIndex, true);
  assert.equal(partial.canCloseGuiGate, false);
  assert.ok(
    partial.blockingReasons.includes(
      "missing evidence: fresh_wdt_720x1280_match_center_scan",
    ),
  );
  assert.ok(
    partial.blockingReasons.includes(
      "missing evidence: owner_conclusion_match_center_scan",
    ),
  );
  assert.ok(
    partial.blockingReasons.includes(
      "surface match_center_scan owner conclusion is not accepted",
    ),
  );
  assert.deepEqual(
    partial.indexUpdates.map((item) => [item.targetId, item.status]),
    [
      ["onboarding_first_session", "candidate_evidence_ready"],
      ["match_center_scan", "candidate_partial_evidence_ready"],
      ["match_detail_prediction_states", "candidate_evidence_ready"],
      ["settlement_claim_reveal", "candidate_evidence_ready"],
      ["growth_upgrade_flow", "candidate_evidence_ready"],
      ["post_match_share_band", "candidate_evidence_ready"],
    ],
  );

  const unsafe = makeAcceptedReview();
  unsafe.surfaces[0].evidenceRefs[0].ref =
    "ops/playtest/m15-gui-qa/evidence/onboarding-raw.png";
  unsafe.surfaces[1].evidenceRefs[0].ref =
    "https://creator-api.cocos.com/api/form/show?sid=raw-sid";

  const rejected = validateW1CoreFlowReview({
    review: unsafe,
    reviewPath: "ops/release/w1-core-flow-review-intake-report.json",
    contract,
  });

  assert.equal(rejected.status, "blocked_unsafe_review_record");
  assert.equal(rejected.canUpdateEvidenceIndex, false);
  assert.equal(rejected.canCloseGuiGate, false);
  assert.ok(
    rejected.blockingReasons.includes(
      "review contains raw media path or sensitive content",
    ),
  );

  const wrongViewport = makeAcceptedReview();
  wrongViewport.viewport = "750x1334";
  wrongViewport.surfaces[0].evidenceRefs[0].viewport = "750x1334";

  const blockedViewport = validateW1CoreFlowReview({
    review: wrongViewport,
    reviewPath: "ops/release/w1-core-flow-review-intake-report.json",
    contract,
  });

  assert.equal(blockedViewport.canUpdateEvidenceIndex, true);
  assert.equal(blockedViewport.canCloseGuiGate, false);
  assert.ok(blockedViewport.blockingReasons.includes("review viewport is not 720x1280"));
  assert.ok(
    blockedViewport.blockingReasons.includes(
      "evidence fresh_cocos_720x1280_onboarding_first_session viewport is not 720x1280",
    ),
  );

  const serializedContract = JSON.stringify(contract);
  assert.match(serializedContract, /onboarding_first_session/);
  assert.doesNotMatch(serializedContract, /sid=|ops\/playtest\/.*\/evidence\//i);
  assert.doesNotMatch(
    serializedContract,
    /API_KEY|SECRET|TOKEN|session_key|openid|unionid|1[3-9]\d{9}/i,
  );
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i);
}

await main();
