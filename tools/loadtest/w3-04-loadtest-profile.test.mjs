import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const output = execFileSync(
  process.execPath,
  [
    "tools/loadtest/m16-settlement-loadtest.mjs",
    "--profile=hot-match-100k",
    "--dry-run",
  ],
  {
    cwd: process.cwd(),
    encoding: "utf8",
  },
);

const summary = JSON.parse(output);

assert.equal(summary.ok, true);
assert.equal(summary.mode, "dry_run");
assert.equal(summary.profile, "hot-match-100k");
assert.equal(summary.predictions, 100_000);
assert.equal(summary.failures, 370);
assert.equal(summary.claimSample, 256);
assert.equal(summary.acceptanceTarget, "hot_match_100k_predictions");
assert.equal(summary.liveRequired, true);
assert.deepEqual(summary.mustVerify, [
  "settlements.idempotencyKey unique index",
  "settlements.predictionId unique index",
  "rewards.sourceType/sourceId/userId unique index",
  "CloudBase transaction and retry behavior",
  "duplicate settlement trigger creates 0 extra rewards",
]);
assert.equal(JSON.stringify(summary).includes("TCB_SECRET"), false);

console.log("W3-04 loadtest profile passed");
