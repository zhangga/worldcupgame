import assert from "node:assert/strict";

const {
  REGRESSION_CHECKS,
  REQUIRED_M14_COVERAGE,
  formatSummary,
  summarizeResults,
} = await import("./mvp-regression.mjs");

const requiredIds = [
  "typecheck:shared",
  "typecheck:client",
  "T04",
  "T06A",
  "T08",
  "T09",
  "T12",
  "M05:store-boundary",
  "M05:memory-smoke",
  "M06",
  "M07",
  "M08",
  "M18:poster-runtime",
  "M09",
  "M18:group-context",
  "M10",
  "M18:pk-opponents",
  "M11",
  "M12",
  "M13",
  "W0-04",
  "M18:admin-compensation",
];

const checkIds = REGRESSION_CHECKS.map((check) => check.id);

for (const requiredId of requiredIds) {
  assert.equal(
    checkIds.includes(requiredId),
    true,
    `M14 regression manifest should include ${requiredId}`,
  );
}

const coverageTags = new Set(
  REGRESSION_CHECKS.flatMap((check) => check.coverage || []),
);

for (const requiredCoverage of REQUIRED_M14_COVERAGE) {
  assert.equal(
    coverageTags.has(requiredCoverage),
    true,
    `M14 regression manifest should cover ${requiredCoverage}`,
  );
}

const summary = summarizeResults([
  {
    id: "M12",
    task: "M12",
    name: "rewarded video double reward",
    commandText: "tsx cloudbase/functions/ad/m12-rewarded-video.test.mjs",
    status: "failed",
    durationMs: 1200,
    exitCode: 1,
    stdout: "",
    stderr: "AssertionError: expected ad grant idempotency",
  },
  {
    id: "M13",
    task: "M13",
    name: "feature flags",
    commandText: "tsx cloudbase/functions/config/m13-feature-flags.test.mjs",
    status: "passed",
    durationMs: 100,
    exitCode: 0,
    stdout: "M13 feature flags passed",
    stderr: "",
  },
]);

assert.equal(summary.total, 2);
assert.equal(summary.failed, 1);
assert.deepEqual(summary.failedModules, ["M12"]);

const rendered = formatSummary(summary);

assert.equal(rendered.includes("MVP Regression Summary"), true);
assert.equal(rendered.includes("FAILED"), true);
assert.equal(rendered.includes("M12"), true);
assert.equal(
  rendered.includes("tsx cloudbase/functions/ad/m12-rewarded-video.test.mjs"),
  true,
);

console.log("M14 regression manifest contract passed");
