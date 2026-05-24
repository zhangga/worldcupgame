import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildReadinessSummary } from "./w4-02-readiness-summary.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

const summary = buildReadinessSummary({ repoRoot });
const persisted = readJson("ops/release/w4-02-readiness-summary.json");

assert.deepEqual(persisted, summary);
assert.equal(summary.version, "w4-02-readiness-summary-20260520");
assert.equal(summary.project, "夏日足球杯");
assert.equal(summary.releaseDate, "2026-06-11");
assert.equal(summary.updatedAt, "2026-05-20T09:00:00+08:00");
assert.equal(summary.releaseDecision.status, "no_go_to_production");
assert.equal(
  summary.releaseDecision.lastScheduledReviewAt,
  "2026-05-19T18:00:00+08:00",
);
assert.equal(summary.releaseDecision.nextReviewAt, "2026-05-20T18:00:00+08:00");
assert.equal(summary.releaseDecision.rolloverStatus, "overdue_no_go_review");
assert.equal(summary.releaseDecision.source, "ops/release/w4-02-rc-checklist.json");
assert.equal(summary.policy.redactedSummaryOnly, true);
assert.equal(summary.policy.rawEvidenceCommitted, false);

assert.equal(summary.gateCounts.total, 13);
assert.equal(summary.gateCounts.pass, 3);
assert.equal(summary.gateCounts.pass_local, 3);
assert.equal(summary.gateCounts.blocked, 4);
assert.equal(summary.gateCounts.needs_review, 3);

const productionBlockerIds = summary.productionBlockers.map((blocker) => blocker.id);
assert.deepEqual(productionBlockerIds, [
  "cloudbase_live_smoke",
  "data_source_live_sample",
  "cocos_wdt_manual",
  "ux_game_feel_review",
  "telemetry_live",
  "staging_load_test",
  "poster_share",
]);
assert.equal(
  summary.productionBlockers.every((blocker) => blocker.requiredForProduction === true),
  true,
);
assert.equal(
  summary.productionBlockers.every((blocker) =>
    ["blocked", "needs_review", "pass_local"].includes(blocker.status),
  ),
  true,
);
assert.equal(
  summary.productionBlockers.some((blocker) =>
    blocker.evidenceIndexes.includes("ops/release/w0-01-cloudbase-live-evidence-index.json"),
  ),
  true,
);
assert.equal(
  summary.productionBlockers.some(
    (blocker) =>
      blocker.id === "cloudbase_live_smoke" &&
      blocker.evidenceIndexes.includes("ops/release/w0-external-readiness-snapshot.json"),
  ),
  true,
  "CloudBase production blocker should carry the W0 external readiness snapshot source",
);
assert.equal(
  summary.productionBlockers.some(
    (blocker) =>
      blocker.id === "data_source_live_sample" &&
      blocker.evidenceIndexes.includes("ops/release/w0-external-readiness-snapshot.json"),
  ),
  true,
  "data-source production blocker should carry the W0 external readiness snapshot source",
);

assert.deepEqual(
  summary.requiredPlatformFlowBlockers.map((flow) => flow.id),
  [
    "cocos_wdt_rc_flow",
    "poster_save_share",
    "group_code2session_decrypt",
  ],
);
assert.equal(
  summary.requiredPlatformFlowBlockers.every(
    (flow) => flow.requiredForProduction === true && flow.status !== "pass",
  ),
  true,
);
assert.equal(
  summary.requiredPlatformFlowBlockers.some(
    (flow) =>
      flow.id === "group_code2session_decrypt" &&
      flow.remoteSwitch === "groupShare.enabled" &&
      flow.status === "blocked",
  ),
  true,
);

const grayOnlySwitches = summary.grayOnlySwitches.map((item) => item.remoteSwitch);
assert.deepEqual(grayOnlySwitches, [
  "pk.enabled",
  "ad.enabled",
  "leaderboard.enabled",
]);
assert.equal(
  summary.grayOnlySwitches.every((item) => item.requiredForProduction === false),
  true,
);

assert.equal(summary.evidenceIndexes.length, 8);
assert.equal(
  summary.evidenceIndexes.some(
    (index) =>
      index.path === "ops/release/w0-01-cloudbase-live-evidence-index.json" &&
      index.productionStatus === "blocked" &&
      index.blocksProduction === true &&
      index.openItemCount > 0,
  ),
  true,
);
assert.equal(
  summary.evidenceIndexes.some(
    (index) =>
      index.path === "ops/release/w2-03-pk-gui-evidence-index.json" &&
      index.productionStatus === "needs_review" &&
      index.blocksProduction === false &&
      index.remoteSwitch === "pk.enabled",
  ),
  true,
);
assert.equal(
  summary.evidenceIndexes.some(
    (index) =>
      index.path === "ops/release/w4-02-platform-evidence-index.json" &&
      index.openItemCount >= 5,
  ),
  true,
);

assert.equal(summary.openP1.length, 10);
assert.deepEqual(
  summary.openP1.map((risk) => risk.id),
  [
    "RC-P1-001",
    "RC-P1-002",
    "RC-P1-003",
    "RC-P1-004",
    "RC-P1-005",
    "RC-P1-006",
    "RC-P1-007",
    "RC-P1-008",
    "RC-P1-009",
    "RC-P1-010",
  ],
);
assert.equal(
  summary.nextReviewQueue[0].id,
  "cloudbase_live_smoke",
  "required production blockers should lead the next review queue",
);
assert.equal(
  summary.nextReviewQueue.some(
    (item) =>
      item.id === "group_code2session_decrypt" &&
      item.requiredForProduction === true &&
      item.remoteSwitch === "groupShare.enabled",
  ),
  true,
  "required platform flow blockers should appear in the next review queue",
);
assert.equal(
  summary.nextReviewQueue.findIndex((item) => item.id === "group_code2session_decrypt") <
    summary.nextReviewQueue.findIndex((item) => item.id === "pk_opponent_gui"),
  true,
  "required platform flow blockers should appear before optional gray-only gates",
);
assert.equal(
  summary.nextReviewQueue.at(-1).id,
  "leaderboard_recalculate",
  "optional gray-only gates should stay after required blockers",
);

assert.deepEqual(
  summary.parallelOpsReviewQueue.map((item) => item.id),
  ["m17_mapping_review"],
);
const m17MappingReview = summary.parallelOpsReviewQueue.find(
  (item) => item.id === "m17_mapping_review",
);
assert.equal(m17MappingReview.sourceRiskId, "RC-P1-005");
assert.equal(m17MappingReview.owner, "A");
assert.equal(m17MappingReview.requiredForProduction, false);
assert.equal(
  m17MappingReview.action,
  "close_before_dryrun_or_keep_gray_blocked",
);
assert.equal(
  m17MappingReview.sourceRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
  ),
  true,
  "M17 mapping review should cite the OPS-01 intake contract",
);
assert.equal(
  m17MappingReview.sourceRefs.includes(
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
  ),
  true,
  "M17 mapping review should cite the OPS-02 Dry Run readiness guard",
);

const serialized = JSON.stringify(summary);
assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

console.log("W4-02 readiness summary passed");
