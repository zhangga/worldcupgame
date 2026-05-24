import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildW203PkGuiReviewIntakeContract,
  validateW203PkGuiReview,
} from "./w2-03-pk-gui-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/w2-03-pk-gui-review-intake-contract.json",
);
const resultPath = "ops/release/w2-03-pk-gui-review-intake-result.json";

const requiredSurfaceIds = [
  "pk_entry_visibility",
  "opponent_candidate_selection",
  "opponent_refresh_empty_failure",
  "battle_report_generation",
];

function evidenceRefs(surfaceId) {
  return [
    {
      id: `W2-03-PK-COCOS-${surfaceId}`,
      evidenceKey: `fresh_cocos_720x1280_${surfaceId}`,
      sourceType: "cocos_preview",
      ref: `external-private://w2-03-pk-gui/${surfaceId}/cocos`,
      viewport: "720x1280",
      result: "accepted",
      rawMediaCommitted: false,
    },
    {
      id: `W2-03-PK-WDT-${surfaceId}`,
      evidenceKey: `fresh_wdt_720x1280_${surfaceId}`,
      sourceType: "wdt",
      ref: `external-private://w2-03-pk-gui/${surfaceId}/wdt`,
      viewport: "720x1280",
      result: "accepted",
      rawMediaCommitted: false,
    },
    {
      id: `W2-03-PK-OWNER-${surfaceId}`,
      evidenceKey: `owner_conclusion_${surfaceId}`,
      sourceType: "owner_signoff",
      ref: `external-private://w2-03-pk-gui/${surfaceId}/owner-signoff`,
      result: "accepted",
      rawMediaCommitted: false,
    },
  ];
}

function makeAcceptedReview() {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    reviewedAt: "2026-05-19T15:30:00.000Z",
    orientation: "portrait",
    viewport: "720x1280",
    remoteSwitch: "pk.enabled",
    remoteSwitchFallbackVerified: true,
    rawMediaCommitted: false,
    surfaces: requiredSurfaceIds.map((surfaceId) => ({
      surfaceId,
      evidenceRefs: evidenceRefs(surfaceId),
      acceptanceChecks: {
        noOverlap: true,
        tapTargetsUsable: true,
        productionCopyOnly: true,
        serverGeneratedBattleReport: true,
      },
      ownerConclusion: "accepted",
      rawMediaCommitted: false,
    })),
  };
}

async function main() {
  const contract = await buildW203PkGuiReviewIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(contract.version, "w2-03-pk-gui-review-intake-contract-20260519");
  assert.equal(contract.status, "awaiting_fresh_pk_gui_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.equal(contract.taskId, "W2-03");
  assert.equal(contract.requiredViewport, "720x1280");
  assert.equal(contract.requiredOrientation, "portrait");
  assert.equal(contract.remoteSwitch, "pk.enabled");
  assert.deepEqual(contract.requiredSurfaceIds, requiredSurfaceIds);
  assert.deepEqual(contract.requiredAcceptanceChecks, [
    "noOverlap",
    "tapTargetsUsable",
    "productionCopyOnly",
    "serverGeneratedBattleReport",
  ]);
  assert.equal(contract.requiredEvidenceKeys.length, requiredSurfaceIds.length * 3);
  for (const surfaceId of requiredSurfaceIds) {
    assert.ok(contract.requiredEvidenceKeys.includes(`fresh_cocos_720x1280_${surfaceId}`));
    assert.ok(contract.requiredEvidenceKeys.includes(`fresh_wdt_720x1280_${surfaceId}`));
    assert.ok(contract.requiredEvidenceKeys.includes(`owner_conclusion_${surfaceId}`));
  }
  assert.equal(
    contract.releaseGateRefs.evidenceIndexPath,
    "ops/release/w2-03-pk-gui-evidence-index.json",
  );
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);
  assert.equal(contract.indexTargets.length, requiredSurfaceIds.length);
  for (const target of contract.indexTargets) {
    assert.equal(
      target.outputRefs.includes(resultPath),
      true,
      `${target.targetId} should cite the durable W2-03 review intake result`,
    );
  }

  const accepted = validateW203PkGuiReview({
    review: makeAcceptedReview(),
    reviewPath: "ops/release/w2-03-pk-gui-review-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_owner_review");
  assert.equal(accepted.canUpdateEvidenceIndex, true);
  assert.equal(accepted.canClosePkGuiGate, true);
  assert.equal(accepted.canEnableBeyondGray, true);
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

  const templateOnly = makeAcceptedReview();
  templateOnly.status = "draft_template_not_evidence";
  templateOnly.templateOnly = true;

  const templateBlocked = validateW203PkGuiReview({
    review: templateOnly,
    reviewPath: "ops/release/w2-03-pk-gui-review-intake-report.json",
    contract,
  });

  assert.equal(templateBlocked.status, "blocked_unsafe_review_record");
  assert.equal(templateBlocked.canUpdateEvidenceIndex, false);
  assert.equal(templateBlocked.canClosePkGuiGate, false);
  assert.equal(templateBlocked.canEnableBeyondGray, false);
  assert.ok(
    templateBlocked.blockingReasons.includes(
      "review is a template skeleton, not PK GUI evidence",
    ),
  );
  assert.deepEqual(
    templateBlocked.indexUpdates.map((item) => item.status),
    requiredSurfaceIds.map(() => "blocked"),
  );

  const placeholderOnly = makeAcceptedReview();
  placeholderOnly.surfaces[0].evidenceRefs[0].ref =
    "<redacted pk gui evidence id>";

  const placeholderBlocked = validateW203PkGuiReview({
    review: placeholderOnly,
    reviewPath: "ops/release/w2-03-pk-gui-review-intake-report.json",
    contract,
  });

  assert.equal(placeholderBlocked.status, "blocked_unsafe_review_record");
  assert.equal(placeholderBlocked.canUpdateEvidenceIndex, false);
  assert.equal(placeholderBlocked.canClosePkGuiGate, false);
  assert.equal(placeholderBlocked.canEnableBeyondGray, false);
  assert.ok(
    placeholderBlocked.blockingReasons.includes(
      "review contains unresolved template placeholders",
    ),
  );
  assert.deepEqual(
    placeholderBlocked.indexUpdates.map((item) => item.status),
    requiredSurfaceIds.map(() => "blocked"),
  );

  const partialReview = makeAcceptedReview();
  const partialSurface = partialReview.surfaces.find(
    (surface) => surface.surfaceId === "opponent_candidate_selection",
  );
  partialSurface.evidenceRefs = partialSurface.evidenceRefs.filter(
    (evidence) =>
      ![
        "fresh_wdt_720x1280_opponent_candidate_selection",
        "owner_conclusion_opponent_candidate_selection",
      ].includes(evidence.evidenceKey),
  );
  partialSurface.ownerConclusion = "needs_review";

  const partial = validateW203PkGuiReview({
    review: partialReview,
    reviewPath: "ops/release/w2-03-pk-gui-review-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_owner_review");
  assert.equal(partial.canUpdateEvidenceIndex, true);
  assert.equal(partial.canClosePkGuiGate, false);
  assert.equal(partial.canEnableBeyondGray, false);
  assert.ok(
    partial.blockingReasons.includes(
      "missing evidence: fresh_wdt_720x1280_opponent_candidate_selection",
    ),
  );
  assert.ok(
    partial.blockingReasons.includes(
      "missing evidence: owner_conclusion_opponent_candidate_selection",
    ),
  );
  assert.ok(
    partial.blockingReasons.includes(
      "surface opponent_candidate_selection owner conclusion is not accepted",
    ),
  );
  assert.deepEqual(
    partial.indexUpdates.map((item) => [item.targetId, item.status]),
    [
      ["pk_entry_visibility", "candidate_evidence_ready"],
      ["opponent_candidate_selection", "candidate_partial_evidence_ready"],
      ["opponent_refresh_empty_failure", "candidate_evidence_ready"],
      ["battle_report_generation", "candidate_evidence_ready"],
    ],
  );

  const noFallback = makeAcceptedReview();
  noFallback.remoteSwitchFallbackVerified = false;

  const fallbackBlocked = validateW203PkGuiReview({
    review: noFallback,
    reviewPath: "ops/release/w2-03-pk-gui-review-intake-report.json",
    contract,
  });

  assert.equal(fallbackBlocked.canClosePkGuiGate, false);
  assert.equal(fallbackBlocked.canEnableBeyondGray, false);
  assert.ok(
    fallbackBlocked.blockingReasons.includes(
      "pk.enabled remote fallback verification is missing",
    ),
  );

  const unsafe = makeAcceptedReview();
  unsafe.surfaces[0].evidenceRefs[0].ref =
    "ops/playtest/m15-gui-qa/evidence/pk-entry-raw.png";
  unsafe.surfaces[1].notes = "openid=o_sensitive_user";

  const rejected = validateW203PkGuiReview({
    review: unsafe,
    reviewPath: "ops/release/w2-03-pk-gui-review-intake-report.json",
    contract,
  });

  assert.equal(rejected.status, "blocked_unsafe_review_record");
  assert.equal(rejected.canUpdateEvidenceIndex, false);
  assert.equal(rejected.canClosePkGuiGate, false);
  assert.equal(rejected.canEnableBeyondGray, false);
  assert.ok(
    rejected.blockingReasons.includes(
      "review contains raw media path or sensitive content",
    ),
  );

  const wrongViewport = makeAcceptedReview();
  wrongViewport.viewport = "750x1334";
  wrongViewport.surfaces[0].evidenceRefs[0].viewport = "750x1334";

  const blockedViewport = validateW203PkGuiReview({
    review: wrongViewport,
    reviewPath: "ops/release/w2-03-pk-gui-review-intake-report.json",
    contract,
  });

  assert.equal(blockedViewport.canUpdateEvidenceIndex, true);
  assert.equal(blockedViewport.canClosePkGuiGate, false);
  assert.ok(blockedViewport.blockingReasons.includes("review viewport is not 720x1280"));
  assert.ok(
    blockedViewport.blockingReasons.includes(
      "evidence fresh_cocos_720x1280_pk_entry_visibility viewport is not 720x1280",
    ),
  );

  const serializedContract = JSON.stringify(contract);
  assert.match(serializedContract, /pk_entry_visibility/);
  assert.doesNotMatch(serializedContract, /sid=|ops\/playtest\/.*\/evidence\//i);
  assert.doesNotMatch(
    serializedContract,
    /API_KEY|SECRET|TOKEN|session_key|openid|unionid|1[3-9]\d{9}/i,
  );
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i);

  const tmpRoot = await mkdtemp(path.join(tmpdir(), "w2-03-pk-gui-review-"));
  const reviewPath = path.join(tmpRoot, "accepted-review.json");
  const cliResultPath = path.join(tmpRoot, "review-result.json");

  await writeFile(reviewPath, `${JSON.stringify(makeAcceptedReview(), null, 2)}\n`);
  execFileSync(
    process.execPath,
    [
      path.join(repoRoot, "tools/release/w2-03-pk-gui-review-intake.mjs"),
      "--validate",
      reviewPath,
      "--output",
      cliResultPath,
    ],
    {
      cwd: repoRoot,
      stdio: "pipe",
    },
  );

  const cliResult = JSON.parse(await readFile(cliResultPath, "utf8"));

  assert.equal(
    cliResult.version,
    "w2-03-pk-gui-review-intake-result-20260519",
  );
  assert.equal(cliResult.status, "accepted_for_owner_review");
  assert.equal(cliResult.canUpdateEvidenceIndex, true);
  assert.equal(cliResult.canClosePkGuiGate, true);
  assert.equal(cliResult.canEnableBeyondGray, true);
  assert.equal(cliResult.reviewPath, reviewPath);
  assert.equal(cliResult.indexUpdates.length, requiredSurfaceIds.length);
  assert.equal(
    cliResult.indexUpdates.every((update) => update.outputRefs.includes(resultPath)),
    true,
    "CLI index updates should preserve the W2-03 result output ref",
  );
}

await main();
