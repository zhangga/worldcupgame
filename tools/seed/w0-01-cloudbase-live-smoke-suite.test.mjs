import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const {
  buildCloudBaseLiveSmokeSuiteCommands,
  parseCloudBaseLiveSmokeSuiteCliOptions,
  redactLiveSmokeReportText,
  runCloudBaseLiveSmokeSuite,
  writeCloudBaseLiveSmokeSuiteEvidenceReport,
} = await import("./w0-01-cloudbase-live-smoke-suite.mjs");

const blocked = await runCloudBaseLiveSmokeSuite({
  env: {
    TCB_SECRET_KEY: "top-secret-key",
  },
  now: new Date("2026-05-18T10:00:00.000Z"),
  commandRunner: async () => {
    throw new Error("blocked suite should not run commands");
  },
});

assert.equal(blocked.ok, false);
assert.equal(blocked.status, "blocked_missing_environment");
assert.deepEqual(blocked.missingEnv, ["TCB_ENV"]);
assert.deepEqual(blocked.commandResults, []);
assert.equal(JSON.stringify(blocked).includes("top-secret-key"), false);

const commands = buildCloudBaseLiveSmokeSuiteCommands({
  env: {
    TCB_ENV: "summer-cup-staging",
  },
});
const commandIds = commands.map((command) => command.id);

assert.equal(commandIds[0], "W0-01:index-manifest");
assert.equal(commandIds.includes("W0-03:config-freeze"), true);
assert.equal(commandIds.includes("W0-04:admin-settlement-ops"), true);
assert.equal(commandIds.includes("W2-02:auth-session"), true);
assert.equal(commandIds.includes("W0-01:m05-live-smoke"), true);
assert.equal(commandIds.includes("W0-01:m06-live-idempotency"), true);
assert.equal(
  commandIds.indexOf("W0-01:m05-live-smoke") >
    commandIds.indexOf("W2-02:auth-session"),
  true,
);

const executedCommands = [];
const passed = await runCloudBaseLiveSmokeSuite({
  env: {
    TCB_ENV: "summer-cup-staging",
    TCB_SECRET_KEY: "live-secret-123",
    WECHAT_APP_SECRET: "wx-secret-456",
  },
  now: new Date("2026-05-18T10:05:00.000Z"),
  commandRunner: async (command) => {
    executedCommands.push(command.id);

    return {
      exitCode: 0,
      durationMs: 12,
      stdout: `passed ${command.id} live-secret-123`,
      stderr: "",
    };
  },
});

assert.equal(passed.ok, true);
assert.equal(passed.status, "passed");
assert.deepEqual(executedCommands, commandIds);
assert.equal(passed.commandResults.length, commandIds.length);
assert.equal(passed.failedCommands.length, 0);
assert.equal(passed.redactedEnv.TCB_ENV, "summer-cup-staging");
assert.equal(JSON.stringify(passed).includes("live-secret-123"), false);
assert.equal(JSON.stringify(passed).includes("wx-secret-456"), false);
assert.equal(passed.liveCoverageRequirements.length > 0, true);
assert.equal(
  passed.liveCoverageRequirements.some(
    (item) => item.id === "auth-session-and-group-context",
  ),
  true,
);

const failed = await runCloudBaseLiveSmokeSuite({
  env: {
    TCB_ENV: "summer-cup-staging",
    API_TOKEN: "api-token-789",
  },
  now: new Date("2026-05-18T10:10:00.000Z"),
  commandRunner: async (command) => ({
    exitCode: command.id === "W0-01:m05-live-smoke" ? 1 : 0,
    durationMs: 5,
    stdout: "",
    stderr:
      command.id === "W0-01:m05-live-smoke"
        ? "CloudBase failed with api-token-789"
        : "",
  }),
});

assert.equal(failed.ok, false);
assert.equal(failed.status, "failed");
assert.deepEqual(failed.failedCommands.map((item) => item.id), [
  "W0-01:m05-live-smoke",
]);
assert.equal(JSON.stringify(failed).includes("api-token-789"), false);
assert.equal(
  failed.commandResults.find((item) => item.id === "W0-01:m05-live-smoke")
    .stderrTail,
  "CloudBase failed with [REDACTED]",
);

assert.equal(
  redactLiveSmokeReportText("token abc and secret def", {
    SECRET_VALUE: "abc",
    TCB_ENV: "summer-cup-dev",
  }),
  "token [REDACTED] and secret def",
);

assert.equal(
  parseCloudBaseLiveSmokeSuiteCliOptions(["--output", "ops/release/report.json"], {})
    .outputPath,
  "ops/release/report.json",
);
assert.equal(
  parseCloudBaseLiveSmokeSuiteCliOptions(["--output=ops/release/report.json"], {})
    .outputPath,
  "ops/release/report.json",
);
assert.equal(
  parseCloudBaseLiveSmokeSuiteCliOptions([], {
    W0_01_OUTPUT_PATH: "ops/release/env-report.json",
  }).outputPath,
  "ops/release/env-report.json",
);

const reportRoot = mkdtempSync(path.join(os.tmpdir(), "w0-01-live-smoke-report-"));
try {
  const outputPath = path.join(reportRoot, "nested", "report.json");
  const writeResult = await writeCloudBaseLiveSmokeSuiteEvidenceReport({
    summary: passed,
    outputPath,
    env: {
      TCB_SECRET_KEY: "live-secret-123",
      WECHAT_APP_SECRET: "wx-secret-456",
    },
    generatedAt: "2026-05-18T10:06:00.000Z",
  });
  const writtenText = readFileSync(outputPath, "utf8");
  const writtenReport = JSON.parse(writtenText);

  assert.equal(writeResult.outputPath, outputPath);
  assert.equal(writeResult.report.status, "passed");
  assert.equal(writtenReport.version, "w0-01-cloudbase-live-smoke-report-20260518");
  assert.equal(writtenReport.status, "passed");
  assert.equal(writtenReport.verification.liveSmokeComplete, true);
  assert.equal(
    writtenReport.verification.requiredEnvironments.includes("TCB_ENV"),
    true,
  );
  assert.equal(writtenText.includes("live-secret-123"), false);
  assert.equal(writtenText.includes("wx-secret-456"), false);
} finally {
  rmSync(reportRoot, { force: true, recursive: true });
}

console.log("W0-01 CloudBase live smoke suite passed");
