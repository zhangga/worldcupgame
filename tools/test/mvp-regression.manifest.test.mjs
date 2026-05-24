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
  "W3-01:prediction-submit-guards",
  "T08",
  "T09",
  "T12",
  "W3-02:telemetry-coverage",
  "W3-02:runtime-hooks",
  "W3-02:settlement-telemetry",
  "W3-02:telemetry-live-evidence",
  "W3-02:telemetry-live-review-intake",
  "W3-03:settlement-partial-failure",
  "W3-03:data-source-delay",
  "W3-01:player-upgrade-guards",
  "M05:store-boundary",
  "M05:memory-smoke",
  "W0-01:index-manifest",
  "W0-01:live-preflight",
  "W0-01:live-suite",
  "W0-01:live-evidence-index",
  "W0-01:live-smoke-report-intake",
  "W0-01:live-review-intake",
  "M06",
  "M07",
  "W0-02:live-sample-helper",
  "W0-02:live-evidence-index",
  "W0-02:live-sample-report-intake",
  "W0-02:live-sample-review-intake",
  "W0:external-readiness-snapshot",
  "W0:external-readiness-env-probe",
  "W0:external-readiness-currentness",
  "W0:external-closure-readiness",
  "W0:external-review-draft-pack",
  "W0:external-submission-integrity",
  "M08",
  "M18:poster-runtime",
  "W2-01:poster-runtime-flow",
  "W3-03:poster-disaster",
  "M09",
  "W2-02:auth-session",
  "M18:group-context",
  "W2-02:group-context-runtime",
  "W2-02:group-rank-runtime-flow",
  "M10",
  "M18:pk-opponents",
  "W2-03:pk-opponent-flow",
  "W2-03:pk-gui-evidence",
  "W2-03:pk-gui-review-intake",
  "M11",
  "W2-04:leaderboard-cache",
  "W2-04:leaderboard-runtime-flow",
  "W3-01:leaderboard-guards",
  "W3-03:leaderboard-disaster",
  "M12",
  "W3-03:ad-disaster",
  "W3-04:loadtest-profile",
  "W3-04:staging-load-evidence",
  "W3-04:staging-load-review-intake",
  "W2-05:subscribe-placeholder",
  "W2-05:subscribe-view-model",
  "W2-05:subscribe-runtime-flow",
  "M13",
  "W0-03",
  "W0-04",
  "W1-01:core-ui-productization",
  "W1-01:runtime-fallback-copy",
  "W1-02:prediction-states",
  "W1-03:promotion-moment",
  "W1-GUI:core-flow-evidence",
  "W1-GUI:core-flow-review-intake",
  "W2-GUI:post-match-share-band-layout",
  "UX-GUI:game-feel-evidence",
  "UX-GUI:game-feel-review-intake",
  "M18:admin-compensation",
  "W4-01:build-matrix",
  "W4-02:rc-checklist",
  "W4-02:platform-evidence-index",
  "W4-02:platform-evidence-review-intake",
  "W4-02:v1-ops-closure-readiness",
  "W4-02:v1-ops-review-draft-pack",
  "W4-02:v1-ops-submission-integrity",
  "W4-02:v1-ops-decision-draft-pack",
  "W4-02:v1-ops-decision-submission-integrity",
  "W4-02:v1-submission-readiness-index",
  "W4-02:v1-closure-readiness-index",
  "W4-02:v1-release-safety-scan",
  "W4-02:release-owner-downgrade-intake",
  "W4-02:owner-review-template-pack",
  "W4-02:v1-blocker-crosswalk",
  "W4-02:v1-action-queue",
  "W4-02:v1-owner-next-actions",
  "W4-02:v1-local-ready-slice",
  "W4-02:v1-blocking-input-request-pack",
  "W4-02:v1-blocking-input-request-pack-freshness",
  "W4-02:v1-harness-blocker-sync",
  "W4-02:v1-no-writeback-chain",
  "W4-02:v1-owner-command-integrity",
  "W4-02:v1-gui-tooling-readiness",
  "W4-02:v1-gui-tooling-currentness",
  "W4-02:v1-gui-evidence-preflight",
  "W4-02:v1-gui-owner-checklist",
  "W4-02:v1-gui-review-draft-pack",
  "W4-02:v1-gui-submission-integrity",
  "W4-02:v1-gui-closure-readiness",
  "OPS-01:m17-ops-closure-readiness",
  "W4-02:v1-doc-sync",
  "W4-02:client-compliance-copy",
  "W4-02:remote-switch-closure",
  "W4-02:readiness-summary",
  "W4-02:owner-handoff",
  "W4-02:artifact-freshness",
  "W4-02:review-snapshot",
  "W4-02:v1-review-window-currentness",
  "W4-02:release-decision-guard",
  "W4-02:v1-completion-audit",
  "OPS-01:m17-mapping-review-intake",
  "OPS-02:m17-dryrun-readiness-guard",
];

const checkIds = REGRESSION_CHECKS.map((check) => check.id);

for (const requiredId of requiredIds) {
  assert.equal(
    checkIds.includes(requiredId),
    true,
    `M14 regression manifest should include ${requiredId}`,
  );
}

for (const check of REGRESSION_CHECKS) {
  assert.notEqual(
    check.command[0],
    "npm",
    `${check.id} should use a resolved local runner instead of npm exec`,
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
