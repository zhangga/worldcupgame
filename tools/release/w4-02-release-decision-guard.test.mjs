import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildReleaseDecisionGuard } from "./w4-02-release-decision-guard.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function writeJson(root, relativePath, value) {
  const absolutePath = path.join(root, relativePath);

  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, `${JSON.stringify(value, null, 2)}\n`);
}

function writeFreshness(root, value = readJson("ops/release/v1-launch-blocking-input-request-pack-freshness.json")) {
  writeJson(
    root,
    "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
    value,
  );
}

function writeOwnerCommandIntegrity(root, value = readJson("ops/release/v1-launch-owner-command-integrity.json")) {
  writeJson(
    root,
    "ops/release/v1-launch-owner-command-integrity.json",
    value,
  );
}

function makeAcceptedDowngradeResult(contract) {
  return {
    version: "w4-02-release-owner-downgrade-intake-result-20260520",
    taskId: "W4-02",
    reviewPath: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    reviewVersion: "w4-02-release-owner-downgrade-report-20260520",
    status: "accepted_for_release_owner_review",
    canUpdateReleaseArtifacts: true,
    canSatisfyReleaseGuardDowngradePath: true,
    downgradeSummary: {
      targetCount: contract.requiredTargetIds.length,
      reviewedTargetCount: contract.requiredTargetIds.length,
      acceptedTargetIds: [...contract.requiredTargetIds],
      missingTargetIds: [],
      earliestExpiryAt: "2026-06-11T23:59:59+08:00",
    },
    missingTargetIds: [],
    blockingReasons: [],
    downgradeUpdates: contract.downgradeTargets.map((target) => ({
      targetId: target.targetId,
      targetType: target.targetType,
      requiredForProduction: true,
      status: "candidate_downgrade_accepted",
      sourceRef: target.sourceRef,
      expiryAt: "2026-06-11T23:59:59+08:00",
      candidateEvidenceRef: {
        id: "w4-02-release-owner-downgrade-intake-report",
        sourceType: "release_owner_signoff",
        ref: "ops/release/w4-02-release-owner-downgrade-intake-report.json",
        result: "redacted release owner downgrade review accepted for owner review",
      },
      recordOnly: [
        "target id",
        "target type",
        "release owner decision",
        "rationale",
        "compensating controls",
        "rollback plan",
        "expiry",
        "user impact acceptance",
      ],
    })),
    ownerReviewChecklist: [
      "target id",
      "target type",
      "release owner decision",
      "rationale",
      "compensating controls",
      "rollback plan",
      "expiry",
      "user impact acceptance",
    ],
    releaseGateRefs: {
      releaseDecisionGuardPath: "ops/release/w4-02-release-decision-guard.json",
      reviewSnapshotPath: "ops/release/w4-02-review-snapshot.json",
      readinessSummaryPath: "ops/release/w4-02-readiness-summary.json",
      rawEvidenceCommitted: false,
      redactedReviewOnly: true,
    },
  };
}

const guard = buildReleaseDecisionGuard({ repoRoot });
const persisted = readJson("ops/release/w4-02-release-decision-guard.json");
const ownerCommandIntegrity = readJson(
  "ops/release/v1-launch-owner-command-integrity.json",
);

assert.deepEqual(persisted, guard);
assert.equal(guard.version, "w4-02-release-decision-guard-20260520");
assert.equal(guard.project, "夏日足球杯");
assert.equal(guard.releaseDate, "2026-06-11");
assert.equal(guard.reviewedAt, "2026-05-20T09:00:00+08:00");
assert.equal(guard.policy.redactedDecisionGuardOnly, true);
assert.equal(guard.policy.rawEvidenceCommitted, false);
assert.equal(
  guard.policy.sourceOfTruth,
  "ops/release/w4-02-review-snapshot.json",
);

assert.equal(guard.recordedDecision.status, "no_go_to_production");
assert.equal(guard.computedDecision.status, "no_go_to_production");
assert.equal(guard.statusMatchesComputed, true);
assert.equal(guard.canChangeToGo, false);
assert.equal(guard.canEnterProductionRc, false);
assert.deepEqual(guard.releaseSafetyScanGuard, {
  status: "pass",
  sourcePath: "ops/release/v1-launch-release-safety-scan.json",
  violationCount: 0,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
});
assert.deepEqual(guard.blockingInputRequestFreshnessGuard, {
  status: "pass",
  sourcePath: "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
  requestCount: 9,
  blockingReasonCount: 0,
  noCredentialPrivateInputPolicyMatches: true,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
});
assert.deepEqual(guard.ownerCommandIntegrityGuard, {
  status: "pass",
  sourcePath: "ops/release/v1-launch-owner-command-integrity.json",
  commandCount: ownerCommandIntegrity.summary.commandCount,
  scriptMissingCount: 0,
  unsafeCommandCount: 0,
  outputPathViolationCount: 0,
  validatePathViolationCount: 0,
  envAssignmentViolationCount: 0,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
});
assert.deepEqual(guard.releaseOwnerDowngradeGuard, {
  status: "not_recorded",
  resultPresent: false,
  resultValidationReasons: [
    "release-owner downgrade intake result is missing",
  ],
  canSatisfyReleaseGuardDowngradePath: false,
  canSatisfyCurrentProductionBlockers: false,
  acceptedProductionItemIds: [],
  acceptedProductionEvidenceIndexPaths: [],
  missingCurrentProductionItemIds: guard.requiredOpenItemIds,
  missingCurrentProductionEvidenceIndexPaths: guard.evidenceIndexGuard.openIndexPaths,
  sourceRef: "ops/release/w4-02-release-owner-downgrade-intake-result.json",
});
assert.equal(guard.requiredOpenItemCount, 10);
assert.deepEqual(guard.evidenceIndexGuard, {
  status: "fail",
  openIndexCount: 7,
  openItemCount: 41,
  openIndexPaths: [
    "ops/release/w0-01-cloudbase-live-evidence-index.json",
    "ops/release/w0-02-data-source-live-evidence-index.json",
    "ops/release/w1-core-flow-gui-evidence-index.json",
    "ops/release/ux-game-feel-evidence-index.json",
    "ops/release/w3-02-telemetry-live-evidence-index.json",
    "ops/release/w3-04-staging-load-evidence-index.json",
    "ops/release/w4-02-platform-evidence-index.json",
  ],
});
assert.equal(guard.grayExpansionGuard.status, "no_go_to_full_gray");
assert.deepEqual(guard.grayExpansionGuard.openItemIds, [
  "m17_mapping_review",
  "m17_mapping_review_result",
  "m17_dryrun_not_executed",
  "m17_100_plus_metrics_not_met",
]);
assert.equal(
  guard.grayExpansionGuard.blockingReasons.some((reason) =>
    reason.includes("OPS-01 mapping review intake"),
  ),
  true,
);
assert.equal(
  guard.grayExpansionGuard.blockingReasons.some((reason) =>
    reason.includes("OPS-02 Dry Run readiness guard"),
  ),
  true,
);
assert.equal(guard.grayExpansionGuard.canInviteDryRun, false);
assert.equal(guard.grayExpansionGuard.canExpand100Plus, false);
assert.deepEqual(guard.requiredOpenStatusCounts, {
  blocked: 5,
  needs_review: 3,
  pass_local: 2,
});
assert.deepEqual(
  guard.requiredOpenItemIds,
  [
    "cloudbase_live_smoke",
    "data_source_live_sample",
    "cocos_wdt_manual",
    "ux_game_feel_review",
    "telemetry_live",
    "staging_load_test",
    "poster_share",
    "cocos_wdt_rc_flow",
    "poster_save_share",
    "group_code2session_decrypt",
  ],
);

assert.equal(
  guard.invariants.some(
    (invariant) =>
      invariant.id === "required_items_closed_before_go" &&
      invariant.status === "fail" &&
      invariant.openItemCount === 10,
  ),
  true,
);
assert.equal(
  guard.invariants.some(
    (invariant) =>
      invariant.id === "production_evidence_indexes_closed_before_go" &&
      invariant.status === "fail" &&
      invariant.openIndexCount === 7 &&
      invariant.openItemCount === 41,
  ),
  true,
);
assert.equal(
  guard.invariants.some(
    (invariant) =>
      invariant.id === "recorded_decision_matches_computed_no_go" &&
      invariant.status === "pass",
  ),
  true,
);
assert.equal(
  guard.invariants.some(
    (invariant) =>
      invariant.id === "release_artifact_safety_scan_pass_before_go" &&
      invariant.status === "pass" &&
      invariant.violationCount === 0,
  ),
  true,
);
assert.equal(
  guard.invariants.some(
    (invariant) =>
      invariant.id === "blocking_input_request_freshness_pass_before_go" &&
      invariant.status === "pass" &&
      invariant.blockingReasonCount === 0,
  ),
  true,
);
assert.equal(
  guard.invariants.some(
    (invariant) =>
      invariant.id === "owner_command_integrity_pass_before_go" &&
      invariant.status === "pass" &&
      invariant.commandCount === ownerCommandIntegrity.summary.commandCount &&
      invariant.scriptMissingCount === 0 &&
      invariant.unsafeCommandCount === 0 &&
      invariant.outputPathViolationCount === 0 &&
      invariant.validatePathViolationCount === 0 &&
      invariant.envAssignmentViolationCount === 0,
  ),
  true,
);
assert.equal(
  guard.blockingReasons.some(
    (reason) =>
      reason.includes("cloudbase_live_smoke") &&
      reason.includes("ops/release/w0-01-cloudbase-live-evidence-index.json"),
  ),
  true,
);
assert.equal(
  guard.blockingReasons.some(
    (reason) =>
      reason.includes("data_source_live_sample") &&
      reason.includes("ops/release/w0-02-data-source-live-evidence-index.json"),
  ),
  true,
);
assert.equal(
  guard.blockingReasons.some(
    (reason) =>
      reason.includes("group_code2session_decrypt") &&
      reason.includes("groupShare.enabled"),
  ),
  true,
);
for (const platformFlowId of [
  "cocos_wdt_rc_flow",
  "poster_save_share",
  "group_code2session_decrypt",
]) {
  const platformReason = guard.blockingReasons.find((reason) =>
    reason.includes(platformFlowId),
  );

  assert.equal(
    platformReason?.includes("ops/release/w4-02-platform-evidence-index.json"),
    true,
    `${platformFlowId} should direct owners to the platform evidence index`,
  );
  assert.equal(
    platformReason?.includes(
      "ops/release/w4-02-platform-evidence-review-intake-contract.json",
    ),
    false,
    `${platformFlowId} should not direct owners to edit the review intake contract`,
  );
}

assert.deepEqual(guard.goDecisionRequirements, [
  "All mustCloseBeforeProduction items are pass with accepted evidence or have release-owner written downgrade.",
  "Production evidence indexes have zero blocking open items before go.",
  "Release artifact safety scan passes with violationCount=0 before go.",
  "Blocking input request pack freshness passes before go so release owner dispatch checkpoints cannot drift.",
  "Owner command integrity passes with zero missing scripts, unsafe commands, invalid output paths, invalid validate paths, and unsafe env assignments before go.",
  "Release-owner downgrade, when used, must be accepted and unexpired in ops/release/w4-02-release-owner-downgrade-intake-result.json and still requires the recorded release decision to match the computed decision.",
  "Unresolved P0 remains zero.",
  "Optional gray-only switches stay disabled unless their platform evidence is accepted.",
  "M17 Dry Run and 100+ gray expansion stay blocked until OPS-01 mapping review intake and OPS-02 readiness guard are accepted.",
  "Release decision is changed only after the guard recomputes canChangeToGo=true.",
]);

assert.equal(
  guard.generatedFrom.includes("ops/release/w4-02-readiness-summary.json"),
  true,
);
assert.equal(
  guard.generatedFrom.includes(
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
  ),
  true,
);
assert.equal(
  guard.generatedFrom.includes("ops/release/v1-launch-release-safety-scan.json"),
  true,
);
assert.equal(
  guard.generatedFrom.includes(
    "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
  ),
  true,
);
assert.equal(
  guard.generatedFrom.includes("ops/release/v1-launch-owner-command-integrity.json"),
  true,
);

const serialized = JSON.stringify(guard);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

const syntheticRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-release-guard-"),
);

try {
  const syntheticSnapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const syntheticChecklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const syntheticSummary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const syntheticDryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );

  syntheticSnapshot.mustCloseBeforeProduction =
    syntheticSnapshot.mustCloseBeforeProduction.map((item) => ({
      ...item,
      status: "pass",
    }));
  syntheticSnapshot.releaseDecision = {
    ...syntheticSnapshot.releaseDecision,
    status: "no_go_to_production",
    reason: "synthetic no-go should remain because evidence indexes are still open",
  };
  syntheticChecklist.riskLedger = {
    ...syntheticChecklist.riskLedger,
    unresolvedP0: [],
  };

  writeJson(
    syntheticRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    syntheticSnapshot,
  );
  writeJson(
    syntheticRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    syntheticChecklist,
  );
  writeJson(
    syntheticRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    syntheticSummary,
  );
  writeJson(
    syntheticRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    syntheticDryRunGuard,
  );
  writeFreshness(syntheticRepoRoot);
  writeOwnerCommandIntegrity(syntheticRepoRoot);

  const syntheticGuard = buildReleaseDecisionGuard({
    repoRoot: syntheticRepoRoot,
  });

  assert.equal(
    syntheticGuard.requiredOpenItemCount,
    0,
    "synthetic fixture closes snapshot-required items to prove evidence indexes are an independent guard",
  );
  assert.equal(syntheticGuard.evidenceIndexGuard.status, "fail");
  assert.equal(syntheticGuard.canChangeToGo, false);
  assert.equal(syntheticGuard.canEnterProductionRc, false);
  assert.equal(syntheticGuard.computedDecision.status, "no_go_to_production");
  assert.equal(
    syntheticGuard.blockingReasons.some((reason) =>
      reason.includes("production evidence index"),
    ),
    true,
  );
} finally {
  rmSync(syntheticRepoRoot, { recursive: true, force: true });
}

const staleDecisionRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-stale-decision-"),
);

try {
  const syntheticSnapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const syntheticChecklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const syntheticSummary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const syntheticDryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );

  syntheticSnapshot.mustCloseBeforeProduction =
    syntheticSnapshot.mustCloseBeforeProduction.map((item) => ({
      ...item,
      status: "pass",
    }));
  syntheticSnapshot.releaseDecision = {
    ...syntheticSnapshot.releaseDecision,
    status: "no_go_to_production",
    reason: "synthetic stale no-go should require release owner decision update",
  };
  syntheticChecklist.riskLedger = {
    ...syntheticChecklist.riskLedger,
    unresolvedP0: [],
  };
  syntheticSummary.evidenceIndexes = syntheticSummary.evidenceIndexes.map((index) => ({
    ...index,
    status: "pass",
    productionStatus: "pass",
    blocksProduction: false,
    openItemCount: 0,
    openItems: [],
  }));

  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    syntheticSnapshot,
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    syntheticChecklist,
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    syntheticSummary,
  );
  writeJson(
    staleDecisionRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    syntheticDryRunGuard,
  );
  writeFreshness(staleDecisionRepoRoot);
  writeOwnerCommandIntegrity(staleDecisionRepoRoot);

  const staleDecisionGuard = buildReleaseDecisionGuard({
    repoRoot: staleDecisionRepoRoot,
  });

  assert.equal(staleDecisionGuard.requiredOpenItemCount, 0);
  assert.equal(staleDecisionGuard.evidenceIndexGuard.status, "pass");
  assert.equal(staleDecisionGuard.canChangeToGo, true);
  assert.equal(staleDecisionGuard.computedDecision.status, "ready_for_release_owner_go_review");
  assert.equal(staleDecisionGuard.statusMatchesComputed, false);
  assert.equal(staleDecisionGuard.canEnterProductionRc, false);
  assert.equal(
    staleDecisionGuard.blockingReasons.some((reason) =>
      reason.includes("recorded release decision remains no_go_to_production"),
    ),
    true,
  );
} finally {
  rmSync(staleDecisionRepoRoot, { recursive: true, force: true });
}

const safetyScanFailureRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-safety-scan-failure-"),
);

try {
  const syntheticSnapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const syntheticChecklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const syntheticSummary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const syntheticDryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );

  syntheticSnapshot.mustCloseBeforeProduction =
    syntheticSnapshot.mustCloseBeforeProduction.map((item) => ({
      ...item,
      status: "pass",
    }));
  syntheticSnapshot.releaseDecision = {
    ...syntheticSnapshot.releaseDecision,
    status: "no_go_to_production",
    reason: "synthetic no-go should remain because release artifact safety scan failed",
  };
  syntheticSnapshot.releaseSafetyScan = {
    ...syntheticSnapshot.releaseSafetyScan,
    status: "fail",
    summary: {
      ...syntheticSnapshot.releaseSafetyScan.summary,
      violationCount: 1,
      credentialLeakMatches: 1,
      stillNoGo: true,
    },
  };
  syntheticChecklist.riskLedger = {
    ...syntheticChecklist.riskLedger,
    unresolvedP0: [],
  };
  syntheticSummary.evidenceIndexes = syntheticSummary.evidenceIndexes.map((index) => ({
    ...index,
    status: "pass",
    productionStatus: "pass",
    blocksProduction: false,
    openItemCount: 0,
    openItems: [],
  }));

  writeJson(
    safetyScanFailureRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    syntheticSnapshot,
  );
  writeJson(
    safetyScanFailureRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    syntheticChecklist,
  );
  writeJson(
    safetyScanFailureRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    syntheticSummary,
  );
  writeJson(
    safetyScanFailureRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    syntheticDryRunGuard,
  );
  writeFreshness(safetyScanFailureRepoRoot);
  writeOwnerCommandIntegrity(safetyScanFailureRepoRoot);

  const safetyFailureGuard = buildReleaseDecisionGuard({
    repoRoot: safetyScanFailureRepoRoot,
  });

  assert.equal(safetyFailureGuard.requiredOpenItemCount, 0);
  assert.equal(safetyFailureGuard.evidenceIndexGuard.status, "pass");
  assert.deepEqual(safetyFailureGuard.releaseSafetyScanGuard, {
    status: "fail",
    sourcePath: "ops/release/v1-launch-release-safety-scan.json",
    violationCount: 1,
    stillNoGo: true,
    canSatisfyReleaseGuard: false,
    blockingReasons: [
      "release artifact safety scan remains fail with violationCount=1; run node tools/release/v1-launch-release-safety-scan.mjs --print before go",
    ],
  });
  assert.equal(safetyFailureGuard.canChangeToGo, false);
  assert.equal(safetyFailureGuard.canEnterProductionRc, false);
  assert.equal(safetyFailureGuard.computedDecision.status, "no_go_to_production");
  assert.equal(
    safetyFailureGuard.invariants.some(
      (invariant) =>
        invariant.id === "release_artifact_safety_scan_pass_before_go" &&
        invariant.status === "fail" &&
        invariant.violationCount === 1,
    ),
    true,
  );
  assert.equal(
    safetyFailureGuard.blockingReasons.some((reason) =>
      reason.includes("release artifact safety scan remains fail"),
    ),
    true,
  );
} finally {
  rmSync(safetyScanFailureRepoRoot, { recursive: true, force: true });
}

const freshnessFailureRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-blocking-input-freshness-failure-"),
);

try {
  const syntheticSnapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const syntheticChecklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const syntheticSummary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const syntheticDryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );
  const failingFreshness = cloneJson(
    readJson("ops/release/v1-launch-blocking-input-request-pack-freshness.json"),
  );

  syntheticSnapshot.mustCloseBeforeProduction =
    syntheticSnapshot.mustCloseBeforeProduction.map((item) => ({
      ...item,
      status: "pass",
    }));
  syntheticSnapshot.releaseDecision = {
    ...syntheticSnapshot.releaseDecision,
    status: "no_go_to_production",
    reason:
      "synthetic no-go should remain because blocking input request freshness failed",
  };
  syntheticChecklist.riskLedger = {
    ...syntheticChecklist.riskLedger,
    unresolvedP0: [],
  };
  syntheticSummary.evidenceIndexes = syntheticSummary.evidenceIndexes.map((index) => ({
    ...index,
    status: "pass",
    productionStatus: "pass",
    blocksProduction: false,
    openItemCount: 0,
    openItems: [],
  }));
  failingFreshness.status = "fail";
  failingFreshness.summary.blockingReasonCount = 1;
  failingFreshness.summary.noCredentialPrivateInputPolicyMatches = false;
  failingFreshness.blockingReasons = [
    "blocking input request checkpoints lost no-credential/private-input policy alignment",
  ];

  writeJson(
    freshnessFailureRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    syntheticSnapshot,
  );
  writeJson(
    freshnessFailureRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    syntheticChecklist,
  );
  writeJson(
    freshnessFailureRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    syntheticSummary,
  );
  writeJson(
    freshnessFailureRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    syntheticDryRunGuard,
  );
  writeFreshness(freshnessFailureRepoRoot, failingFreshness);
  writeOwnerCommandIntegrity(freshnessFailureRepoRoot);

  const freshnessFailureGuard = buildReleaseDecisionGuard({
    repoRoot: freshnessFailureRepoRoot,
  });

  assert.equal(freshnessFailureGuard.requiredOpenItemCount, 0);
  assert.equal(freshnessFailureGuard.evidenceIndexGuard.status, "pass");
  assert.deepEqual(freshnessFailureGuard.blockingInputRequestFreshnessGuard, {
    status: "fail",
    sourcePath: "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
    requestCount: 9,
    blockingReasonCount: 1,
    noCredentialPrivateInputPolicyMatches: false,
    stillNoGo: true,
    canSatisfyReleaseGuard: false,
    blockingReasons: [
      "blocking input request checkpoints lost no-credential/private-input policy alignment",
    ],
  });
  assert.equal(freshnessFailureGuard.canChangeToGo, false);
  assert.equal(freshnessFailureGuard.canEnterProductionRc, false);
  assert.equal(freshnessFailureGuard.computedDecision.status, "no_go_to_production");
  assert.equal(
    freshnessFailureGuard.invariants.some(
      (invariant) =>
        invariant.id === "blocking_input_request_freshness_pass_before_go" &&
        invariant.status === "fail" &&
        invariant.blockingReasonCount === 1,
    ),
    true,
  );
  assert.equal(
    freshnessFailureGuard.blockingReasons.some((reason) =>
      reason.includes("blocking input request freshness remains fail"),
    ),
    true,
  );
} finally {
  rmSync(freshnessFailureRepoRoot, { recursive: true, force: true });
}

const ownerCommandFailureRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-owner-command-failure-"),
);

try {
  const syntheticSnapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const syntheticChecklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const syntheticSummary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const syntheticDryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );
  const failingOwnerCommandIntegrity = cloneJson(ownerCommandIntegrity);

  syntheticSnapshot.mustCloseBeforeProduction =
    syntheticSnapshot.mustCloseBeforeProduction.map((item) => ({
      ...item,
      status: "pass",
    }));
  syntheticSnapshot.releaseDecision = {
    ...syntheticSnapshot.releaseDecision,
    status: "no_go_to_production",
    reason:
      "synthetic no-go should remain because owner command integrity failed",
  };
  syntheticChecklist.riskLedger = {
    ...syntheticChecklist.riskLedger,
    unresolvedP0: [],
  };
  syntheticSummary.evidenceIndexes = syntheticSummary.evidenceIndexes.map((index) => ({
    ...index,
    status: "pass",
    productionStatus: "pass",
    blocksProduction: false,
    openItemCount: 0,
    openItems: [],
  }));
  failingOwnerCommandIntegrity.status = "fail";
  failingOwnerCommandIntegrity.summary = {
    ...failingOwnerCommandIntegrity.summary,
    commandCount: 12,
    scriptMissingCount: 1,
    unsafeCommandCount: 1,
    outputPathViolationCount: 1,
    validatePathViolationCount: 1,
    envAssignmentViolationCount: 1,
    stillNoGo: true,
  };
  failingOwnerCommandIntegrity.violations = [
    {
      sourcePath: "ops/release/v1-launch-owner-next-actions.json",
      location: "$.owners[0].items[0].nextOperatorCommands[0]",
      message: "owner command references a local script that does not exist",
    },
  ];

  writeJson(
    ownerCommandFailureRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    syntheticSnapshot,
  );
  writeJson(
    ownerCommandFailureRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    syntheticChecklist,
  );
  writeJson(
    ownerCommandFailureRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    syntheticSummary,
  );
  writeJson(
    ownerCommandFailureRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    syntheticDryRunGuard,
  );
  writeFreshness(ownerCommandFailureRepoRoot);
  writeOwnerCommandIntegrity(
    ownerCommandFailureRepoRoot,
    failingOwnerCommandIntegrity,
  );

  const ownerCommandFailureGuard = buildReleaseDecisionGuard({
    repoRoot: ownerCommandFailureRepoRoot,
  });

  assert.equal(ownerCommandFailureGuard.requiredOpenItemCount, 0);
  assert.equal(ownerCommandFailureGuard.evidenceIndexGuard.status, "pass");
  assert.deepEqual(ownerCommandFailureGuard.ownerCommandIntegrityGuard, {
    status: "fail",
    sourcePath: "ops/release/v1-launch-owner-command-integrity.json",
    commandCount: 12,
    scriptMissingCount: 1,
    unsafeCommandCount: 1,
    outputPathViolationCount: 1,
    validatePathViolationCount: 1,
    envAssignmentViolationCount: 1,
    stillNoGo: true,
    canSatisfyReleaseGuard: false,
    blockingReasons: [
      "owner command integrity status=fail with commandCount=12, scriptMissingCount=1, unsafeCommandCount=1, outputPathViolationCount=1, validatePathViolationCount=1, envAssignmentViolationCount=1; run node tools/release/v1-launch-owner-command-integrity.mjs --print before go",
      "owner command integrity: owner command references a local script that does not exist",
    ],
  });
  assert.equal(ownerCommandFailureGuard.canChangeToGo, false);
  assert.equal(ownerCommandFailureGuard.canEnterProductionRc, false);
  assert.equal(ownerCommandFailureGuard.computedDecision.status, "no_go_to_production");
  assert.equal(
    ownerCommandFailureGuard.invariants.some(
      (invariant) =>
        invariant.id === "owner_command_integrity_pass_before_go" &&
        invariant.status === "fail" &&
        invariant.scriptMissingCount === 1 &&
        invariant.unsafeCommandCount === 1 &&
        invariant.outputPathViolationCount === 1 &&
        invariant.validatePathViolationCount === 1 &&
        invariant.envAssignmentViolationCount === 1,
    ),
    true,
  );
  assert.equal(
    ownerCommandFailureGuard.blockingReasons.some((reason) =>
      reason.includes("owner command integrity status=fail"),
    ),
    true,
  );
} finally {
  rmSync(ownerCommandFailureRepoRoot, { recursive: true, force: true });
}

const downgradeRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-downgrade-guard-"),
);

try {
  const snapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const checklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const summary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const dryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );
  const downgradeContract = cloneJson(
    readJson("ops/release/w4-02-release-owner-downgrade-intake-contract.json"),
  );

  snapshot.releaseDecision = {
    ...snapshot.releaseDecision,
    status: "no_go_to_production",
    reason:
      "synthetic no-go should still require the recorded release decision to change after downgrade review",
  };
  checklist.riskLedger = {
    ...checklist.riskLedger,
    unresolvedP0: [],
  };

  writeJson(
    downgradeRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    snapshot,
  );
  writeJson(
    downgradeRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    checklist,
  );
  writeJson(
    downgradeRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    summary,
  );
  writeJson(
    downgradeRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    dryRunGuard,
  );
  writeFreshness(downgradeRepoRoot);
  writeOwnerCommandIntegrity(downgradeRepoRoot);
  writeJson(
    downgradeRepoRoot,
    "ops/release/w4-02-release-owner-downgrade-intake-result.json",
    makeAcceptedDowngradeResult(downgradeContract),
  );

  const downgradeGuard = buildReleaseDecisionGuard({
    repoRoot: downgradeRepoRoot,
  });

  assert.equal(downgradeGuard.requiredOpenItemCount, 0);
  assert.equal(downgradeGuard.evidenceIndexGuard.status, "pass");
  assert.equal(downgradeGuard.evidenceIndexGuard.openIndexCount, 0);
  assert.equal(downgradeGuard.evidenceIndexGuard.openItemCount, 0);
  assert.equal(downgradeGuard.canChangeToGo, true);
  assert.equal(downgradeGuard.computedDecision.status, "ready_for_release_owner_go_review");
  assert.equal(downgradeGuard.statusMatchesComputed, false);
  assert.equal(downgradeGuard.canEnterProductionRc, false);
  assert.equal(
    downgradeGuard.releaseOwnerDowngradeGuard.status,
    "accepted_for_release_owner_review",
  );
  assert.equal(downgradeGuard.releaseOwnerDowngradeGuard.resultPresent, true);
  assert.equal(
    downgradeGuard.releaseOwnerDowngradeGuard.canSatisfyCurrentProductionBlockers,
    true,
  );
  assert.deepEqual(
    downgradeGuard.releaseOwnerDowngradeGuard.acceptedProductionItemIds,
    guard.requiredOpenItemIds,
  );
  assert.deepEqual(
    downgradeGuard.releaseOwnerDowngradeGuard.acceptedProductionEvidenceIndexPaths,
    guard.evidenceIndexGuard.openIndexPaths,
  );
  assert.deepEqual(
    downgradeGuard.releaseOwnerDowngradeGuard.missingCurrentProductionItemIds,
    [],
  );
  assert.deepEqual(
    downgradeGuard.releaseOwnerDowngradeGuard.missingCurrentProductionEvidenceIndexPaths,
    [],
  );
  assert.equal(
    downgradeGuard.blockingReasons.some((reason) =>
      reason.includes("recorded release decision remains no_go_to_production"),
    ),
    true,
  );
} finally {
  rmSync(downgradeRepoRoot, { recursive: true, force: true });
}

const staleDowngradeRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-stale-downgrade-guard-"),
);

try {
  const snapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const checklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const summary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const dryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );
  const downgradeContract = cloneJson(
    readJson("ops/release/w4-02-release-owner-downgrade-intake-contract.json"),
  );
  const staleDowngradeResult = makeAcceptedDowngradeResult(downgradeContract);

  staleDowngradeResult.downgradeUpdates =
    staleDowngradeResult.downgradeUpdates.filter(
      (update) => update.targetId !== "cloudbase_live_smoke",
    );
  staleDowngradeResult.downgradeSummary.acceptedTargetIds =
    staleDowngradeResult.downgradeSummary.acceptedTargetIds.filter(
      (targetId) => targetId !== "cloudbase_live_smoke",
    );

  writeJson(
    staleDowngradeRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    snapshot,
  );
  writeJson(
    staleDowngradeRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    checklist,
  );
  writeJson(
    staleDowngradeRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    summary,
  );
  writeJson(
    staleDowngradeRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    dryRunGuard,
  );
  writeFreshness(staleDowngradeRepoRoot);
  writeOwnerCommandIntegrity(staleDowngradeRepoRoot);
  writeJson(
    staleDowngradeRepoRoot,
    "ops/release/w4-02-release-owner-downgrade-intake-result.json",
    staleDowngradeResult,
  );

  const staleDowngradeGuard = buildReleaseDecisionGuard({
    repoRoot: staleDowngradeRepoRoot,
  });

  assert.equal(
    staleDowngradeGuard.releaseOwnerDowngradeGuard.status,
    "accepted_partial_current_target_coverage",
  );
  assert.equal(
    staleDowngradeGuard.releaseOwnerDowngradeGuard.canSatisfyReleaseGuardDowngradePath,
    true,
  );
  assert.equal(
    staleDowngradeGuard.releaseOwnerDowngradeGuard.canSatisfyCurrentProductionBlockers,
    false,
  );
  assert.deepEqual(
    staleDowngradeGuard.releaseOwnerDowngradeGuard.missingCurrentProductionItemIds,
    ["cloudbase_live_smoke"],
  );
  assert.equal(staleDowngradeGuard.requiredOpenItemCount, 1);
  assert.equal(staleDowngradeGuard.canChangeToGo, false);
  assert.equal(staleDowngradeGuard.canEnterProductionRc, false);
} finally {
  rmSync(staleDowngradeRepoRoot, { recursive: true, force: true });
}

const staleVersionDowngradeRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-stale-version-downgrade-"),
);

try {
  const snapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const checklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const summary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const dryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );
  const downgradeContract = cloneJson(
    readJson("ops/release/w4-02-release-owner-downgrade-intake-contract.json"),
  );
  const staleVersionResult = makeAcceptedDowngradeResult(downgradeContract);

  staleVersionResult.version =
    "w4-02-release-owner-downgrade-intake-result-20260519";
  staleVersionResult.reviewVersion =
    "w4-02-release-owner-downgrade-report-20260519";

  writeJson(
    staleVersionDowngradeRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    snapshot,
  );
  writeJson(
    staleVersionDowngradeRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    checklist,
  );
  writeJson(
    staleVersionDowngradeRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    summary,
  );
  writeJson(
    staleVersionDowngradeRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    dryRunGuard,
  );
  writeFreshness(staleVersionDowngradeRepoRoot);
  writeOwnerCommandIntegrity(staleVersionDowngradeRepoRoot);
  writeJson(
    staleVersionDowngradeRepoRoot,
    "ops/release/w4-02-release-owner-downgrade-intake-result.json",
    staleVersionResult,
  );

  const staleVersionGuard = buildReleaseDecisionGuard({
    repoRoot: staleVersionDowngradeRepoRoot,
  });

  assert.equal(
    staleVersionGuard.releaseOwnerDowngradeGuard.status,
    "stale_or_rejected",
  );
  assert.equal(
    staleVersionGuard.releaseOwnerDowngradeGuard.canSatisfyReleaseGuardDowngradePath,
    false,
  );
  assert.equal(
    staleVersionGuard.releaseOwnerDowngradeGuard.canSatisfyCurrentProductionBlockers,
    false,
  );
  assert.deepEqual(
    staleVersionGuard.releaseOwnerDowngradeGuard.acceptedProductionItemIds,
    [],
  );
  assert.deepEqual(
    staleVersionGuard.releaseOwnerDowngradeGuard.missingCurrentProductionItemIds,
    guard.requiredOpenItemIds,
  );
  assert.equal(staleVersionGuard.requiredOpenItemCount, 10);
  assert.equal(staleVersionGuard.canChangeToGo, false);
  assert.equal(staleVersionGuard.canEnterProductionRc, false);
} finally {
  rmSync(staleVersionDowngradeRepoRoot, { recursive: true, force: true });
}

const placeholderDowngradeRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-placeholder-downgrade-"),
);

try {
  const snapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const checklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const summary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const dryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );
  const downgradeContract = cloneJson(
    readJson("ops/release/w4-02-release-owner-downgrade-intake-contract.json"),
  );
  const placeholderResult = makeAcceptedDowngradeResult(downgradeContract);

  placeholderResult.downgradeUpdates[0].candidateEvidenceRef.id =
    "<redacted release owner evidence id>";

  writeJson(
    placeholderDowngradeRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    snapshot,
  );
  writeJson(
    placeholderDowngradeRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    checklist,
  );
  writeJson(
    placeholderDowngradeRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    summary,
  );
  writeJson(
    placeholderDowngradeRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    dryRunGuard,
  );
  writeFreshness(placeholderDowngradeRepoRoot);
  writeOwnerCommandIntegrity(placeholderDowngradeRepoRoot);
  writeJson(
    placeholderDowngradeRepoRoot,
    "ops/release/w4-02-release-owner-downgrade-intake-result.json",
    placeholderResult,
  );

  const placeholderGuard = buildReleaseDecisionGuard({
    repoRoot: placeholderDowngradeRepoRoot,
  });

  assert.equal(
    placeholderGuard.releaseOwnerDowngradeGuard.status,
    "stale_or_rejected",
  );
  assert.equal(
    placeholderGuard.releaseOwnerDowngradeGuard.canSatisfyReleaseGuardDowngradePath,
    false,
  );
  assert.deepEqual(
    placeholderGuard.releaseOwnerDowngradeGuard.acceptedProductionItemIds,
    [],
  );
  assert.equal(placeholderGuard.requiredOpenItemCount, 10);
  assert.equal(placeholderGuard.canChangeToGo, false);
  assert.equal(placeholderGuard.canEnterProductionRc, false);
  assert.ok(
    placeholderGuard.releaseOwnerDowngradeGuard.resultValidationReasons.includes(
      "release-owner downgrade result contains unresolved template placeholders",
    ),
  );
} finally {
  rmSync(placeholderDowngradeRepoRoot, { recursive: true, force: true });
}

const expiredDowngradeRepoRoot = mkdtempSync(
  path.join(os.tmpdir(), "w4-02-expired-downgrade-"),
);

try {
  const snapshot = cloneJson(
    readJson("ops/release/w4-02-review-snapshot.json"),
  );
  const checklist = cloneJson(
    readJson("ops/release/w4-02-rc-checklist.json"),
  );
  const summary = cloneJson(
    readJson("ops/release/w4-02-readiness-summary.json"),
  );
  const dryRunGuard = cloneJson(
    readJson("ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json"),
  );
  const downgradeContract = cloneJson(
    readJson("ops/release/w4-02-release-owner-downgrade-intake-contract.json"),
  );
  const expiredResult = makeAcceptedDowngradeResult(downgradeContract);

  expiredResult.downgradeSummary.earliestExpiryAt = "2026-05-20T08:59:59+08:00";
  expiredResult.downgradeUpdates = expiredResult.downgradeUpdates.map((update) => ({
    ...update,
    expiryAt: "2026-05-20T08:59:59+08:00",
  }));

  writeJson(
    expiredDowngradeRepoRoot,
    "ops/release/w4-02-review-snapshot.json",
    snapshot,
  );
  writeJson(
    expiredDowngradeRepoRoot,
    "ops/release/w4-02-rc-checklist.json",
    checklist,
  );
  writeJson(
    expiredDowngradeRepoRoot,
    "ops/release/w4-02-readiness-summary.json",
    summary,
  );
  writeJson(
    expiredDowngradeRepoRoot,
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    dryRunGuard,
  );
  writeFreshness(expiredDowngradeRepoRoot);
  writeOwnerCommandIntegrity(expiredDowngradeRepoRoot);
  writeJson(
    expiredDowngradeRepoRoot,
    "ops/release/w4-02-release-owner-downgrade-intake-result.json",
    expiredResult,
  );

  const expiredGuard = buildReleaseDecisionGuard({
    repoRoot: expiredDowngradeRepoRoot,
  });

  assert.equal(
    expiredGuard.releaseOwnerDowngradeGuard.status,
    "expired_or_rejected",
  );
  assert.equal(
    expiredGuard.releaseOwnerDowngradeGuard.canSatisfyReleaseGuardDowngradePath,
    false,
  );
  assert.equal(
    expiredGuard.releaseOwnerDowngradeGuard.canSatisfyCurrentProductionBlockers,
    false,
  );
  assert.deepEqual(
    expiredGuard.releaseOwnerDowngradeGuard.acceptedProductionItemIds,
    [],
  );
  assert.deepEqual(
    expiredGuard.releaseOwnerDowngradeGuard.missingCurrentProductionItemIds,
    guard.requiredOpenItemIds,
  );
  assert.equal(expiredGuard.requiredOpenItemCount, 10);
  assert.equal(expiredGuard.canChangeToGo, false);
  assert.equal(expiredGuard.canEnterProductionRc, false);
} finally {
  rmSync(expiredDowngradeRepoRoot, { recursive: true, force: true });
}

console.log("W4-02 release decision guard passed");
