import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildW402ReleaseOwnerDowngradeIntakeContract,
  validateW402ReleaseOwnerDowngradeReview,
} from "./w4-02-release-owner-downgrade-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/w4-02-release-owner-downgrade-intake-contract.json",
);

function makeAcceptedDowngradeReview(contract) {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    reviewedAt: "2026-05-20T14:00:00.000Z",
    releaseOwner: "release-owner-redacted",
    rawEvidenceCommitted: false,
    targetDowngrades: contract.downgradeTargets.map((target) => ({
      targetId: target.targetId,
      targetType: target.targetType,
      decision: "downgrade_accepted",
      rationale:
        "Release owner accepts a temporary launch downgrade with explicit compensating controls and post-launch closure follow-up.",
      compensatingControls: [
        "keep affected remote switch disabled or scope limited until evidence is accepted",
        "track owner follow-up in W4-02 readiness summary",
      ],
      rollbackPlan:
        "Return the release decision to no_go_to_production if the downgraded path impacts core prediction, settlement, claim, or growth.",
      expiryAt: "2026-06-11T23:59:59+08:00",
      userImpactAccepted: true,
      rawEvidenceCommitted: false,
    })),
  };
}

async function main() {
  const contract = await buildW402ReleaseOwnerDowngradeIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(
    contract.version,
    "w4-02-release-owner-downgrade-intake-contract-20260520",
  );
  assert.equal(contract.status, "awaiting_release_owner_downgrade_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.equal(contract.taskId, "W4-02");
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);
  assert.equal(
    contract.releaseGateRefs.releaseDecisionGuardPath,
    "ops/release/w4-02-release-decision-guard.json",
  );
  assert.equal(
    contract.downgradeTargets.some(
      (target) => target.targetId === "cloudbase_live_smoke",
    ),
    true,
  );
  assert.equal(
    contract.downgradeTargets.some(
      (target) =>
        target.targetId === "ops/release/w0-01-cloudbase-live-evidence-index.json",
    ),
    true,
  );
  for (const platformFlowId of [
    "cocos_wdt_rc_flow",
    "poster_save_share",
    "group_code2session_decrypt",
  ]) {
    const platformTarget = contract.downgradeTargets.find(
      (target) => target.targetId === platformFlowId,
    );

    assert.equal(
      platformTarget?.blockingReason.includes(
        "ops/release/w4-02-platform-evidence-index.json",
      ),
      true,
      `${platformFlowId} downgrade target should point to the platform evidence index`,
    );
    assert.equal(
      platformTarget?.blockingReason.includes(
        "ops/release/w4-02-platform-evidence-review-intake-contract.json",
      ),
      false,
      `${platformFlowId} downgrade target should not tell owners to edit the review intake contract`,
    );
  }
  for (const evidenceIndexTarget of contract.downgradeTargets.filter(
    (target) => target.targetType === "production_evidence_index",
  )) {
    assert.equal(
      evidenceIndexTarget.blockingReason.startsWith(
        `production evidence index ${evidenceIndexTarget.targetId} remains`,
      ),
      true,
      `${evidenceIndexTarget.targetId} should use the evidence-index-level blocking reason`,
    );
  }
  assert.equal(contract.downgradeTargets.length, 17);
  assert.equal(
    contract.requiredTargetIds.length,
    contract.downgradeTargets.length,
  );
  assert.equal(
    contract.validationRules.some((rule) =>
      rule.includes("raw screenshots, local evidence paths"),
    ),
    true,
  );

  const accepted = validateW402ReleaseOwnerDowngradeReview({
    review: makeAcceptedDowngradeReview(contract),
    reviewPath: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_release_owner_review");
  assert.equal(accepted.canUpdateReleaseArtifacts, true);
  assert.equal(accepted.canSatisfyReleaseGuardDowngradePath, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(accepted.missingTargetIds, []);
  assert.equal(
    accepted.downgradeSummary.earliestExpiryAt,
    "2026-06-11T23:59:59+08:00",
  );
  assert.equal(
    accepted.downgradeUpdates.every(
      (item) => item.expiryAt === "2026-06-11T23:59:59+08:00",
    ),
    true,
  );
  assert.deepEqual(
    accepted.downgradeUpdates.map((item) => [item.targetId, item.status]),
    contract.downgradeTargets.map((target) => [
      target.targetId,
      "candidate_downgrade_accepted",
    ]),
  );

  const tempDir = await mkdtemp(path.join(tmpdir(), "w4-downgrade-intake-"));
  const reviewPath = path.join(
    tempDir,
    "w4-02-release-owner-downgrade-intake-report.json",
  );
  const resultPath = path.join(
    tempDir,
    "w4-02-release-owner-downgrade-intake-result.json",
  );
  await writeFile(
    reviewPath,
    `${JSON.stringify(makeAcceptedDowngradeReview(contract), null, 2)}\n`,
  );
  execFileSync(process.execPath, [
    "tools/release/w4-02-release-owner-downgrade-intake.mjs",
    "--validate",
    reviewPath,
    "--output",
    resultPath,
  ], {
    cwd: repoRoot,
    stdio: "pipe",
  });
  const cliResult = JSON.parse(await readFile(resultPath, "utf8"));
  assert.equal(
    cliResult.version,
    "w4-02-release-owner-downgrade-intake-result-20260520",
  );
  assert.equal(cliResult.status, "accepted_for_release_owner_review");
  assert.equal(cliResult.canSatisfyReleaseGuardDowngradePath, true);
  assert.equal(cliResult.reviewPath, reviewPath);
  assert.equal(
    cliResult.downgradeSummary.earliestExpiryAt,
    "2026-06-11T23:59:59+08:00",
  );

  const partialReview = makeAcceptedDowngradeReview(contract);
  partialReview.targetDowngrades = partialReview.targetDowngrades.filter(
    (target) => target.targetId !== "cloudbase_live_smoke",
  );
  const partial = validateW402ReleaseOwnerDowngradeReview({
    review: partialReview,
    reviewPath: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_release_owner_review");
  assert.equal(partial.canUpdateReleaseArtifacts, true);
  assert.equal(partial.canSatisfyReleaseGuardDowngradePath, false);
  assert.deepEqual(partial.missingTargetIds, ["cloudbase_live_smoke"]);
  assert.ok(partial.blockingReasons.includes("missing downgrade target: cloudbase_live_smoke"));

  const unknownTarget = makeAcceptedDowngradeReview(contract);
  unknownTarget.targetDowngrades.push({
    ...unknownTarget.targetDowngrades[0],
    targetId: "untracked_launch_item",
  });
  const unknown = validateW402ReleaseOwnerDowngradeReview({
    review: unknownTarget,
    reviewPath: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    contract,
  });

  assert.equal(unknown.status, "blocked_unsafe_downgrade_record");
  assert.equal(unknown.canUpdateReleaseArtifacts, false);
  assert.ok(unknown.blockingReasons.includes("unknown downgrade target: untracked_launch_item"));

  const templateOnly = makeAcceptedDowngradeReview(contract);
  templateOnly.status = "draft_template_not_evidence";
  templateOnly.templateOnly = true;
  const templateOnlyResult = validateW402ReleaseOwnerDowngradeReview({
    review: templateOnly,
    reviewPath: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    contract,
  });

  assert.equal(templateOnlyResult.status, "blocked_unsafe_downgrade_record");
  assert.equal(templateOnlyResult.canUpdateReleaseArtifacts, false);
  assert.equal(templateOnlyResult.canSatisfyReleaseGuardDowngradePath, false);
  assert.ok(
    templateOnlyResult.blockingReasons.includes(
      "review is a template skeleton, not release owner evidence",
    ),
  );

  const placeholderOnly = makeAcceptedDowngradeReview(contract);
  placeholderOnly.releaseOwner = "<redacted release owner>";
  placeholderOnly.targetDowngrades = placeholderOnly.targetDowngrades.map(
    (target) => ({
      ...target,
      rationale: "<redacted rationale, at least 24 characters>",
      compensatingControls: ["<redacted compensating control>"],
      rollbackPlan: "<redacted rollback plan, at least 24 characters>",
    }),
  );
  const placeholderOnlyResult = validateW402ReleaseOwnerDowngradeReview({
    review: placeholderOnly,
    reviewPath: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    contract,
  });

  assert.equal(placeholderOnlyResult.status, "blocked_unsafe_downgrade_record");
  assert.equal(placeholderOnlyResult.canUpdateReleaseArtifacts, false);
  assert.equal(placeholderOnlyResult.canSatisfyReleaseGuardDowngradePath, false);
  assert.ok(
    placeholderOnlyResult.blockingReasons.includes(
      "review contains unresolved template placeholders",
    ),
  );

  const expired = makeAcceptedDowngradeReview(contract);
  expired.targetDowngrades = expired.targetDowngrades.map((target) => ({
    ...target,
    expiryAt: "2026-05-20T13:59:59.000Z",
  }));
  const expiredResult = validateW402ReleaseOwnerDowngradeReview({
    review: expired,
    reviewPath: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    contract,
  });

  assert.equal(expiredResult.status, "accepted_partial_for_release_owner_review");
  assert.equal(expiredResult.canUpdateReleaseArtifacts, true);
  assert.equal(expiredResult.canSatisfyReleaseGuardDowngradePath, false);
  assert.equal(expiredResult.downgradeSummary.acceptedTargetIds.length, 0);
  assert.ok(
    expiredResult.blockingReasons.includes(
      "target cloudbase_live_smoke expiry is not after review time",
    ),
  );

  const unsafe = makeAcceptedDowngradeReview(contract);
  unsafe.targetDowngrades[0].notes =
    "raw screenshot at ops/playtest/m17-gray-rollout/evidence/private.png and phone 13812345678";
  const rejected = validateW402ReleaseOwnerDowngradeReview({
    review: unsafe,
    reviewPath: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    contract,
  });

  assert.equal(rejected.status, "blocked_unsafe_downgrade_record");
  assert.equal(rejected.canUpdateReleaseArtifacts, false);
  assert.equal(rejected.canSatisfyReleaseGuardDowngradePath, false);
  assert.ok(
    rejected.blockingReasons.includes(
      "review contains raw evidence, private identifiers, credentials, or banned compliance terms",
    ),
  );

  const weak = makeAcceptedDowngradeReview(contract);
  weak.targetDowngrades[0].decision = "needs_review";
  weak.targetDowngrades[0].compensatingControls = [];
  weak.targetDowngrades[0].userImpactAccepted = false;
  const weakResult = validateW402ReleaseOwnerDowngradeReview({
    review: weak,
    reviewPath: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    contract,
  });

  assert.equal(weakResult.status, "accepted_partial_for_release_owner_review");
  assert.equal(weakResult.canUpdateReleaseArtifacts, true);
  assert.equal(weakResult.canSatisfyReleaseGuardDowngradePath, false);
  assert.ok(
    weakResult.blockingReasons.includes(
      "target cloudbase_live_smoke decision is not downgrade_accepted",
    ),
  );
  assert.ok(
    weakResult.blockingReasons.includes(
      "target cloudbase_live_smoke compensating controls are missing",
    ),
  );
  assert.ok(
    weakResult.blockingReasons.includes(
      "target cloudbase_live_smoke user impact acceptance is missing",
    ),
  );

  console.log("W4-02 release owner downgrade intake passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
