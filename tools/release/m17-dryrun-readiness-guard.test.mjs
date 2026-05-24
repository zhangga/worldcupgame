import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildM17DryRunReadinessGuard } from "./m17-dryrun-readiness-guard.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");
const resultPath =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json";
const mappingReviewCommand =
  "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json";
const acceptedReviewVersion = "m17-mapping-review-report-20260519";
const acceptedResultVersion = "m17-mapping-review-intake-result-20260519";

const guard = buildM17DryRunReadinessGuard({ repoRoot });
async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

const persisted = await readJson(
  "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
);

assert.deepEqual(persisted, guard);
assert.equal(guard.version, "m17-dryrun-readiness-guard-20260519");
assert.equal(guard.project, "夏日足球杯");
assert.equal(guard.taskId, "OPS-02");
assert.equal(guard.status, "blocked_awaiting_ops01_review");
assert.equal(guard.canInviteDryRun, false);
assert.equal(guard.canExpand100Plus, false);
assert.equal(guard.policy.redactedGuardOnly, true);
assert.equal(guard.policy.rawContactCommitted, false);
assert.equal(guard.policy.rawEvidenceCommitted, false);
assert.equal(guard.policy.noFullGrayFromMappingIntake, true);

assert.equal(guard.mappingReview.resultPath, resultPath);
assert.equal(guard.mappingReview.resultPresent, false);
assert.equal(guard.mappingReview.status, "missing");
assert.equal(guard.mappingReview.canCloseMappingBlocker, false);
assert.equal(guard.mappingReview.requiredAnonymousCount, 20);
assert.equal(guard.mappingReview.acceptedReviewVersion, acceptedReviewVersion);
assert.equal(
  guard.blockingReasons.includes(
    "OPS-01 mapping review intake result is missing; do not invite Dry Run users",
  ),
  true,
);
assert.equal(
  guard.nextCommands.includes(mappingReviewCommand),
  true,
  "guard should expose the exact OPS-01 review intake command",
);

assert.deepEqual(guard.dryRunMetrics, {
  invited: 0,
  entered: 0,
  firstPrediction: 0,
  settlementClaimUpgradeClosedLoop: 0,
  shareActions: 0,
  pkActions: 0,
  adActions: 0,
  unresolvedProductP0: 0,
  executionBlockerP0: 1,
});
assert.deepEqual(guard.fullGrayMetrics, {
  entered: 0,
  firstPrediction: 0,
  settlementClaimUpgradeClosedLoop: 0,
  shareActions: 0,
  pkActions: 0,
  adActions: 0,
});
assert.deepEqual(guard.fullGrayThresholds, {
  entered: 100,
  firstPrediction: 50,
  settlementClaimUpgradeClosedLoop: 30,
  shareActions: 20,
  pkActions: 20,
  adActions: 20,
});
assert.deepEqual(guard.openBlockerIds, [
  "m17_mapping_review_result",
  "m17_dryrun_not_executed",
  "m17_100_plus_metrics_not_met",
]);

const tempDir = await mkdtemp(path.join(tmpdir(), "m17-dryrun-guard-"));
const acceptedResultPath = path.join(tempDir, "m17-mapping-review-intake-result.json");
function makeAcceptedResult(overrides = {}) {
  return {
    version: acceptedResultVersion,
    taskId: "OPS-01",
    sourceTaskId: "M17-DryRun",
    reviewPath: "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    reviewVersion: acceptedReviewVersion,
    status: "accepted_for_dryrun_review",
    canUpdateDryRunReports: true,
    canCloseMappingBlocker: true,
    mappingSummary: {
      totalRows: 20,
      mappedRows: 20,
      missingAnonymousIds: [],
      duplicateAnonymousIds: [],
    },
    evidenceSummary: {
      readyFlowIds: [
        "feishu_private_mapping",
        "ops_record_smoke",
        "evidence_directory_privacy",
        "dryrun_invite_decision",
      ],
    },
    blockingReasons: [],
    releaseGateRefs: {
      rawContactCommitted: false,
      rawEvidenceCommitted: false,
      redactedReviewOnly: true,
    },
    ...overrides,
  };
}

await writeFile(
  acceptedResultPath,
  `${JSON.stringify(makeAcceptedResult(), null, 2)}\n`,
);
const acceptedGuard = buildM17DryRunReadinessGuard({
  repoRoot,
  mappingResultPath: acceptedResultPath,
});

assert.equal(acceptedGuard.mappingReview.resultPresent, true);
assert.equal(acceptedGuard.mappingReview.status, "accepted_for_dryrun_review");
assert.equal(acceptedGuard.canInviteDryRun, true);
assert.equal(acceptedGuard.canExpand100Plus, false);
assert.equal(acceptedGuard.status, "ready_for_10_20_dryrun_review");
assert.equal(
  acceptedGuard.blockingReasons.includes(
    "10-20 person Dry Run has not produced entry, first-prediction, closed-loop, and entry-operation evidence",
  ),
  true,
);
assert.equal(
  acceptedGuard.blockingReasons.includes(
    "100+ gray expansion metrics are still below M17 thresholds",
  ),
  true,
);

const staleResultPath = path.join(tempDir, "m17-mapping-review-intake-result.stale.json");
await writeFile(
  staleResultPath,
  `${JSON.stringify(
    makeAcceptedResult({
      version: "m17-mapping-review-intake-result-20260518",
    }),
    null,
    2,
  )}\n`,
);
const staleGuard = buildM17DryRunReadinessGuard({
  repoRoot,
  mappingResultPath: staleResultPath,
});

assert.equal(staleGuard.mappingReview.resultPresent, true);
assert.equal(staleGuard.mappingReview.canCloseMappingBlocker, false);
assert.equal(staleGuard.canInviteDryRun, false);
assert.equal(staleGuard.status, "blocked_awaiting_ops01_review");
assert.ok(
  staleGuard.mappingReview.resultValidationReasons.includes(
    "unexpected OPS-01 result version: m17-mapping-review-intake-result-20260518",
  ),
);

const placeholderResultPath = path.join(
  tempDir,
  "m17-mapping-review-intake-result.placeholder.json",
);
await writeFile(
  placeholderResultPath,
  `${JSON.stringify(
    makeAcceptedResult({
      evidenceSummary: {
        readyFlowIds: [
          "feishu_private_mapping",
          "ops_record_smoke",
          "evidence_directory_privacy",
          "dryrun_invite_decision",
        ],
        evidenceKeys: ["<redacted M17 evidence id>"],
      },
    }),
    null,
    2,
  )}\n`,
);
const placeholderGuard = buildM17DryRunReadinessGuard({
  repoRoot,
  mappingResultPath: placeholderResultPath,
});

assert.equal(placeholderGuard.mappingReview.canCloseMappingBlocker, false);
assert.equal(placeholderGuard.canInviteDryRun, false);
assert.ok(
  placeholderGuard.mappingReview.resultValidationReasons.includes(
    "OPS-01 mapping review result contains unresolved template placeholders",
  ),
);

const serialized = JSON.stringify(guard);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
assert.equal(/feishu\.cn|larksuite|微信号|手机号|真实姓名|原始截图|原始录屏/i.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

console.log("M17 Dry Run readiness guard passed");
