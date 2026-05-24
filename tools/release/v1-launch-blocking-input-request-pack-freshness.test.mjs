import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildV1LaunchBlockingInputRequestPackFreshness } from "./v1-launch-blocking-input-request-pack-freshness.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const freshnessPath = path.join(
  repoRoot,
  "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
);

async function main() {
  const freshness = await buildV1LaunchBlockingInputRequestPackFreshness({
    repoRoot,
  });
  const persisted = JSON.parse(await readFile(freshnessPath, "utf8"));

  assert.deepEqual(persisted, freshness);
  assert.equal(
    freshness.version,
    "v1-launch-blocking-input-request-pack-freshness-20260523",
  );
  assert.equal(freshness.project, "夏日足球杯");
  assert.equal(freshness.releaseDate, "2026-06-11");
  assert.equal(freshness.generatedAt, "2026-05-23T18:45:00.000+08:00");
  assert.equal(freshness.status, "pass");
  assert.equal(freshness.policy.redactedFreshnessOnly, true);
  assert.equal(freshness.policy.rawEvidenceCommitted, false);
  assert.equal(freshness.policy.generatedReportsAreNotEvidence, true);
  assert.equal(freshness.policy.doesNotCloseRequirements, true);
  assert.equal(freshness.policy.stillNoGo, true);
  assert.deepEqual(freshness.generatedFrom, [
    "ops/release/v1-launch-blocking-input-request-pack.json",
    "ops/release/v1-launch-completion-audit.json",
    "ops/release/w4-02-owner-handoff.json",
    "ops/release/w4-02-review-snapshot.json",
  ]);

  assert.deepEqual(
    freshness.summary.requestPackRequestIds,
    freshness.summary.completionAuditBlockingRequirementIds,
  );
  assert.deepEqual(freshness.summary.requestPackRequestIds, [
    "cloudbase_live_smoke",
    "data_source_live_sample",
    "wave1_gui_evidence",
    "ux_game_feel_review",
    "required_platform_flows",
    "telemetry_live",
    "staging_load_test",
    "ops_m17_mapping_review",
    "release_decision_guard",
  ]);
  assert.equal(freshness.summary.requestCount, 9);
  assert.equal(freshness.summary.requestIdsMatchCompletionAudit, true);
  assert.equal(freshness.summary.sourceCompletionAuditMatchesCurrent, true);
  assert.equal(freshness.summary.ownerHandoffMatchesPack, true);
  assert.equal(freshness.summary.reviewSnapshotMatchesPack, true);
  assert.equal(freshness.summary.completionAuditCheckpointMatchesPack, true);
  assert.equal(
    freshness.summary.releaseDecisionReviewWindowCurrentnessMatches,
    true,
  );
  assert.equal(
    freshness.summary.blockingInputCheckpointReviewWindowCurrentnessMatches,
    true,
  );
  assert.equal(
    freshness.summary.releaseOwnerDowngradeGuardMatches,
    true,
  );
  assert.equal(
    freshness.summary.releaseOwnerDowngradeStatus,
    "not_recorded",
  );
  assert.equal(
    freshness.summary.releaseOwnerDowngradeResultPresent,
    false,
  );
  assert.equal(
    freshness.summary.releaseDecisionRecommendedNextReviewAt,
    "2026-05-24T18:00:00+08:00",
  );
  assert.equal(freshness.summary.allEntryPointsUseSameSourcePath, true);
  assert.equal(freshness.summary.allEntryPointsPreserveNoClosePolicy, true);
  assert.equal(freshness.summary.noCredentialPrivateInputPolicyMatches, true);
  assert.equal(freshness.summary.blockingReasonCount, 0);
  assert.deepEqual(freshness.blockingReasons, []);
  assert.equal(freshness.stillNoGo, true);
  assert.equal(freshness.doesNotCloseRequirements, true);

  console.log("V1 launch blocking input request pack freshness passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
