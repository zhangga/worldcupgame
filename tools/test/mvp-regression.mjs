#!/usr/bin/env node

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const OUTPUT_TAIL_LENGTH = 2400;

export const REQUIRED_M14_COVERAGE = [
  "new_user",
  "prediction",
  "admin_result",
  "admin_compensation",
  "settlement",
  "claim",
  "upgrade",
  "idempotency",
  "ad_double_reward",
  "feature_flags",
  "poster_runtime",
  "group_context",
  "pk_opponents",
];

const tsx = (scriptPath, extraArgs = []) => [
  "npm",
  "exec",
  "--yes",
  "--package=tsx",
  "--",
  "tsx",
  scriptPath,
  ...extraArgs,
];

const typecheck = (typescriptPackage, tsconfigPath) => [
  "npm",
  "exec",
  "--yes",
  `--package=${typescriptPackage}`,
  "--",
  "tsc",
  "-p",
  tsconfigPath,
  "--noEmit",
];

const node = (scriptPath, extraArgs = []) => [
  "node",
  scriptPath,
  ...extraArgs,
];

export const REGRESSION_CHECKS = [
  check({
    id: "typecheck:shared",
    task: "shared",
    name: "shared TypeScript typecheck",
    command: typecheck("typescript", "packages/shared/tsconfig.json"),
    coverage: ["shared_contracts"],
  }),
  check({
    id: "typecheck:client",
    task: "client",
    name: "client TypeScript typecheck",
    command: typecheck("typescript@5.4.5", "client/tsconfig.json"),
    coverage: ["client_contracts"],
  }),
  check({
    id: "M14:manifest",
    task: "M14",
    name: "MVP regression manifest contract",
    command: node("tools/test/mvp-regression.manifest.test.mjs"),
    coverage: ["regression_summary"],
  }),
  check({
    id: "T04",
    task: "T04",
    name: "today matches and L1 POC",
    command: tsx("tools/seed/t04-poc.test.mjs"),
    coverage: ["prediction", "idempotency"],
  }),
  check({
    id: "T06A",
    task: "T06A",
    name: "L1/L2/L3/SUPER prediction contract",
    command: tsx("tools/seed/t06a-prediction-contract.test.mjs"),
    coverage: ["prediction", "idempotency"],
  }),
  check({
    id: "T08",
    task: "T08",
    name: "admin result entry and settlement trigger",
    command: tsx("tools/seed/t08-admin-settlement.test.mjs"),
    coverage: ["admin_result", "settlement", "idempotency"],
  }),
  check({
    id: "T09",
    task: "T09",
    name: "settlement reward and claim",
    command: tsx("tools/seed/t09-settlement-reward.test.mjs"),
    coverage: ["settlement", "claim", "idempotency"],
  }),
  check({
    id: "T10",
    task: "T10",
    name: "player upgrade and rank change",
    command: tsx("cloudbase/functions/player/player-upgrade.test.mjs"),
    coverage: ["upgrade"],
  }),
  check({
    id: "T12:client",
    task: "T12",
    name: "client telemetry whitelist and privacy filter",
    command: tsx("tools/client-tests/services/telemetry/TelemetryService.test.mjs"),
    coverage: ["telemetry"],
  }),
  check({
    id: "T12",
    task: "T12",
    name: "telemetry log cloud function",
    command: tsx("cloudbase/functions/telemetry/telemetry-log.test.mjs"),
    coverage: ["telemetry"],
  }),
  check({
    id: "M01:telemetry-hooks",
    task: "M01",
    name: "client telemetry hook payloads",
    command: tsx("tools/client-tests/features/prediction/TelemetryHookPayload.test.mjs"),
    coverage: ["telemetry", "prediction"],
  }),
  check({
    id: "M02:prediction-ui",
    task: "M02",
    name: "client prediction controller",
    command: tsx("tools/client-tests/features/prediction/PredictionController.test.mjs"),
    coverage: ["prediction"],
  }),
  check({
    id: "M03:reward-ui",
    task: "M03",
    name: "settlement claim view model and mock new user flow",
    command: tsx("tools/client-tests/features/settlement/SettlementClaimViewModel.test.mjs"),
    coverage: ["new_user", "claim"],
  }),
  check({
    id: "M04:inventory-ui",
    task: "M04",
    name: "player inventory view model",
    command: tsx("tools/client-tests/features/player/PlayerInventoryViewModel.test.mjs"),
    coverage: ["new_user", "upgrade"],
  }),
  check({
    id: "M05:store-boundary",
    task: "M05",
    name: "memory store boundary",
    command: tsx("cloudbase/functions/m05-store-boundary.test.mjs"),
    coverage: ["prediction", "admin_result", "settlement", "claim", "upgrade"],
  }),
  check({
    id: "M05:memory-smoke",
    task: "M05",
    name: "repeatable memory smoke",
    command: tsx("cloudbase/functions/m05-cloudbase-smoke.test.mjs"),
    coverage: ["prediction", "admin_result", "settlement", "claim", "upgrade", "idempotency"],
  }),
  check({
    id: "M06",
    task: "M06",
    name: "fake CloudBase idempotency and transactions",
    command: tsx("tools/seed/m06-cloudbase-idempotency.test.mjs"),
    coverage: ["prediction", "settlement", "claim", "upgrade", "idempotency"],
  }),
  check({
    id: "M07",
    task: "M07",
    name: "fixture sync replay",
    command: tsx("tools/seed/m07-fixture-replay.test.mjs"),
    coverage: ["admin_result", "settlement"],
  }),
  check({
    id: "M08",
    task: "M08",
    name: "poster templates and preview",
    command: tsx("tools/poster-preview/poster-preview.test.mjs"),
    coverage: ["social_poster"],
  }),
  check({
    id: "M18:poster-runtime",
    task: "M18",
    name: "poster runtime render and metadata save",
    command: tsx("cloudbase/functions/poster/m18-poster-runtime.test.mjs"),
    coverage: ["social_poster", "poster_runtime"],
  }),
  check({
    id: "M09",
    task: "M09",
    name: "group prediction share and rank",
    command: tsx("cloudbase/functions/social/m09-social.test.mjs"),
    coverage: ["prediction", "group_share"],
  }),
  check({
    id: "M18:group-context",
    task: "M18",
    name: "wechat group context resolution and fallback",
    command: tsx("cloudbase/functions/social/m18-group-context.test.mjs"),
    coverage: ["group_share", "group_context"],
  }),
  check({
    id: "M10",
    task: "M10",
    name: "friend PK simulation",
    command: tsx("cloudbase/functions/pk/m10-pk-simulate.test.mjs"),
    coverage: ["friend_pk", "social_poster"],
  }),
  check({
    id: "M18:pk-opponents",
    task: "M18",
    name: "friend PK opponent candidates",
    command: tsx("cloudbase/functions/pk/m18-pk-opponents.test.mjs"),
    coverage: ["friend_pk", "pk_opponents"],
  }),
  check({
    id: "M11",
    task: "M11",
    name: "leaderboard MVP",
    command: tsx("cloudbase/functions/leaderboard/m11-leaderboard.test.mjs"),
    coverage: ["leaderboard"],
  }),
  check({
    id: "M12",
    task: "M12",
    name: "rewarded video double reward",
    command: tsx("cloudbase/functions/ad/m12-rewarded-video.test.mjs"),
    coverage: ["ad_double_reward", "idempotency"],
  }),
  check({
    id: "M13",
    task: "M13",
    name: "feature flags and compliance gates",
    command: tsx("cloudbase/functions/config/m13-feature-flags.test.mjs"),
    coverage: ["feature_flags"],
  }),
  check({
    id: "W0-04",
    task: "W0-04",
    name: "admin settlement ops audit, retry, and compensation records",
    command: tsx("cloudbase/functions/admin/w0-04-admin-settlement-ops.test.mjs"),
    coverage: ["admin_result", "admin_compensation", "settlement", "idempotency"],
  }),
  check({
    id: "M18:admin-compensation",
    task: "M18",
    name: "admin compensation audit trail",
    command: tsx("cloudbase/functions/admin/m18-compensation-audit.test.mjs"),
    coverage: ["admin_result", "admin_compensation"],
  }),
  check({
    id: "client:cocos-boundary",
    task: "client",
    name: "Cocos asset boundary import guard",
    command: tsx("tools/client-tests/cocos-assets-boundary.test.mjs"),
    coverage: ["client_contracts"],
  }),
  check({
    id: "M15:gui-entrypoints",
    task: "M15",
    name: "Cocos GUI entrypoints and client feature gates",
    command: tsx("tools/client-tests/features/app/M15GuiEntrypoints.test.mjs"),
    coverage: [
      "new_user",
      "claim",
      "upgrade",
      "social_poster",
      "group_share",
      "ad_double_reward",
      "feature_flags",
    ],
  }),
];

export async function runRegression({ checks = REGRESSION_CHECKS, verbose = false } = {}) {
  const results = [];

  for (const currentCheck of checks) {
    const startedAt = Date.now();

    console.log(`> ${currentCheck.id.padEnd(19)} ${currentCheck.name}`);

    const result = await runCommand(currentCheck, { verbose });
    const durationMs = Date.now() - startedAt;
    const statusLabel = result.exitCode === 0 ? "PASS" : "FAIL";

    results.push({
      ...currentCheck,
      ...result,
      durationMs,
      status: result.exitCode === 0 ? "passed" : "failed",
    });

    console.log(
      `[${statusLabel}] ${currentCheck.id} (${formatDuration(durationMs)})`,
    );
  }

  return summarizeResults(results);
}

export function summarizeResults(results) {
  const failedResults = results.filter((result) => result.status !== "passed");

  return {
    total: results.length,
    passed: results.length - failedResults.length,
    failed: failedResults.length,
    failedModules: [...new Set(failedResults.map((result) => result.task))],
    coverage: summarizeCoverage(results),
    results,
  };
}

export function formatSummary(summary) {
  const lines = [
    "",
    "MVP Regression Summary",
    "======================",
    `Total: ${summary.total}  Passed: ${summary.passed}  Failed: ${summary.failed}`,
    "",
    "Coverage:",
  ];

  for (const coverageName of REQUIRED_M14_COVERAGE) {
    const status = summary.coverage[coverageName] ? "covered" : "missing";
    lines.push(`- ${coverageName}: ${status}`);
  }

  lines.push("", "Checks:");

  for (const result of summary.results) {
    const status = result.status === "passed" ? "PASS" : "FAILED";
    lines.push(
      `- [${status}] ${result.id} ${result.name} (${formatDuration(result.durationMs)})`,
    );
  }

  if (summary.failed > 0) {
    lines.push("", `Failed modules: ${summary.failedModules.join(", ")}`);

    for (const result of summary.results.filter(
      (item) => item.status !== "passed",
    )) {
      lines.push("", `Failure detail: ${result.id} ${result.name}`);
      lines.push(`Task module: ${result.task}`);
      lines.push(`Command: ${result.commandText}`);
      lines.push(`Exit code: ${result.exitCode}`);

      const outputTail = tailOutput(result.stderr || result.stdout);
      if (outputTail) {
        lines.push("Output tail:");
        lines.push(indent(outputTail));
      }
    }
  }

  return lines.join("\n");
}

function check({ id, task, name, command, coverage }) {
  return {
    id,
    task,
    name,
    command,
    commandText: quoteCommand(command),
    coverage,
  };
}

function runCommand(currentCheck, { verbose }) {
  return new Promise((resolve) => {
    const [command, ...args] = currentCheck.command;
    const child = spawn(command, args, {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        FORCE_COLOR: "0",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;

      if (verbose) {
        process.stdout.write(text);
      }
    });

    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;

      if (verbose) {
        process.stderr.write(text);
      }
    });

    child.on("error", (error) => {
      resolve({
        exitCode: 1,
        stdout,
        stderr: `${stderr}${stderr ? "\n" : ""}${error.stack || error.message}`,
      });
    });

    child.on("close", (exitCode) => {
      resolve({
        exitCode: exitCode ?? 1,
        stdout,
        stderr,
      });
    });
  });
}

function summarizeCoverage(results) {
  const passedCoverage = new Set(
    results
      .filter((result) => result.status === "passed")
      .flatMap((result) => result.coverage || []),
  );

  return Object.fromEntries(
    REQUIRED_M14_COVERAGE.map((coverageName) => [
      coverageName,
      passedCoverage.has(coverageName),
    ]),
  );
}

function quoteCommand(command) {
  return command.map((part) => quoteArg(part)).join(" ");
}

function quoteArg(value) {
  if (/^[A-Za-z0-9_./:@=-]+$/.test(value)) {
    return value;
  }

  return `'${value.replaceAll("'", "'\\''")}'`;
}

function tailOutput(output) {
  const trimmed = output.trim();

  if (trimmed.length <= OUTPUT_TAIL_LENGTH) {
    return trimmed;
  }

  return trimmed.slice(-OUTPUT_TAIL_LENGTH);
}

function indent(text) {
  return text
    .split("\n")
    .map((line) => `  ${line}`)
    .join("\n");
}

function formatDuration(durationMs) {
  if (!Number.isFinite(durationMs)) {
    return "0.0s";
  }

  return `${(durationMs / 1000).toFixed(1)}s`;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const summary = await runRegression({
    verbose: args.has("--verbose"),
  });

  console.log(formatSummary(summary));
  process.exitCode = summary.failed === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
