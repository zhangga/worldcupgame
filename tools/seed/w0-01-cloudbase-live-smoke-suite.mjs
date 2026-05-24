#!/usr/bin/env node

import { spawn } from "node:child_process";
import * as fs from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import {
  buildCloudBaseLiveSmokePreflight,
} from "./w0-01-cloudbase-live-smoke-preflight.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const OUTPUT_TAIL_LENGTH = 2400;
const SECRET_ENV_KEY_PATTERN = /SECRET|TOKEN|KEY|PASSWORD|PRIVATE|CREDENTIAL/i;
const EVIDENCE_REPORT_VERSION = "w0-01-cloudbase-live-smoke-report-20260518";

export function buildCloudBaseLiveSmokeSuiteCommands({
  env = process.env,
} = {}) {
  const preflight = buildCloudBaseLiveSmokePreflight({ env });
  const indexManifestCommand = preflight.commands.find((command) =>
    command.includes("w0-01-index-manifest.test.mjs"),
  );
  const m05Command = preflight.commands.find((command) =>
    command.includes("m05-cloudbase-smoke.test.mjs"),
  );
  const m06Command = preflight.commands.find((command) =>
    command.includes("m06-cloudbase-idempotency.test.mjs"),
  );

  return [
    {
      id: "W0-01:index-manifest",
      category: "static_gate",
      name: "CloudBase index manifest static gate",
      commandText: indexManifestCommand,
      covers: ["cloudbase/database/m05-indexes.json"],
    },
    ...preflight.requiredLocalGates.map((gate) => ({
      id: gate.id,
      category: "local_gate",
      name: gate.id,
      commandText: gate.command,
      covers: gate.covers,
    })),
    {
      id: "W0-01:m05-live-smoke",
      category: "live_smoke",
      name: "M05 CloudBase live smoke",
      commandText: m05Command,
      covers: ["prediction", "settlement", "claim", "upgrade"],
    },
    {
      id: "W0-01:m06-live-idempotency",
      category: "live_smoke",
      name: "M06 CloudBase live idempotency",
      commandText: m06Command,
      covers: ["duplicate submit", "duplicate settlement", "duplicate claim"],
    },
  ].filter((command) => typeof command.commandText === "string");
}

export async function runCloudBaseLiveSmokeSuite({
  env = process.env,
  now = new Date(),
  commandRunner = runShellCommand,
} = {}) {
  const requestedAt = now.toISOString();
  const preflight = buildCloudBaseLiveSmokePreflight({ env });
  const baseReport = {
    requestedAt,
    redactedEnv: preflight.redactedEnv,
    missingEnv: preflight.missingEnv,
    indexManifest: preflight.indexManifest,
    uniqueIndexChecks: preflight.uniqueIndexChecks,
    liveCoverageRequirements: preflight.liveCoverageRequirements,
  };

  if (!preflight.ok) {
    return {
      ok: false,
      status: preflight.status,
      ...baseReport,
      commandPlan: buildCloudBaseLiveSmokeSuiteCommands({ env }).map((command) =>
        sanitizeCommand(command, env),
      ),
      commandResults: [],
      failedCommands: [],
    };
  }

  const commandResults = [];

  for (const command of buildCloudBaseLiveSmokeSuiteCommands({ env })) {
    const rawResult = await commandRunner(command);
    commandResults.push(
      sanitizeCommandResult({
        command,
        result: rawResult,
        env,
      }),
    );
  }

  const failedCommands = commandResults
    .filter((result) => result.exitCode !== 0)
    .map((result) => ({
      id: result.id,
      category: result.category,
      name: result.name,
      exitCode: result.exitCode,
      stderrTail: result.stderrTail,
    }));

  return {
    ok: failedCommands.length === 0,
    status: failedCommands.length === 0 ? "passed" : "failed",
    ...baseReport,
    commandPlan: buildCloudBaseLiveSmokeSuiteCommands({ env }).map((command) =>
      sanitizeCommand(command, env),
    ),
    commandResults,
    failedCommands,
  };
}

export function buildCloudBaseLiveSmokeSuiteEvidenceReport({
  summary,
  env = process.env,
  generatedAt = new Date().toISOString(),
} = {}) {
  if (!summary || typeof summary !== "object") {
    throw new Error("summary is required to build W0-01 evidence report");
  }

  const commandPlan = Array.isArray(summary.commandPlan) ? summary.commandPlan : [];
  const commandResults = Array.isArray(summary.commandResults)
    ? summary.commandResults
    : [];
  const failedCommands = Array.isArray(summary.failedCommands)
    ? summary.failedCommands
    : [];
  const missingEnv = Array.isArray(summary.missingEnv) ? summary.missingEnv : [];
  const verification = {
    requiredEnvironments: ["TCB_ENV"],
    commandIds: commandPlan.map((command) => command.id).filter(Boolean),
    liveCommandIds: commandPlan
      .filter((command) => command.category === "live_smoke")
      .map((command) => command.id)
      .filter(Boolean),
    failedCommandIds: failedCommands.map((command) => command.id).filter(Boolean),
    liveSmokeComplete:
      summary.ok === true &&
      missingEnv.length === 0 &&
      commandResults.length > 0 &&
      failedCommands.length === 0 &&
      commandResults.some((command) => command.category === "live_smoke"),
  };
  const report = {
    version: EVIDENCE_REPORT_VERSION,
    generatedAt,
    requestedAt: summary.requestedAt,
    ok: summary.ok === true,
    status: summary.status || (summary.ok ? "passed" : "failed"),
    redactedEnv: summary.redactedEnv || {},
    missingEnv,
    indexManifest: summary.indexManifest,
    uniqueIndexChecks: summary.uniqueIndexChecks || [],
    liveCoverageRequirements: summary.liveCoverageRequirements || [],
    commandPlan,
    commandResults,
    failedCommands,
    verification,
  };

  return JSON.parse(redactLiveSmokeReportText(JSON.stringify(report), env));
}

export async function writeCloudBaseLiveSmokeSuiteEvidenceReport({
  summary,
  outputPath,
  env = process.env,
  generatedAt = new Date().toISOString(),
} = {}) {
  if (!outputPath) {
    throw new Error("outputPath is required to write W0-01 evidence report");
  }

  const report = buildCloudBaseLiveSmokeSuiteEvidenceReport({
    summary,
    env,
    generatedAt,
  });
  const reportText = `${redactLiveSmokeReportText(
    JSON.stringify(report, null, 2),
    env,
  )}\n`;

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, reportText, "utf8");

  return {
    outputPath,
    report: JSON.parse(reportText),
  };
}

export function redactLiveSmokeReportText(value, env = process.env) {
  let output = String(value ?? "");

  for (const [key, rawValue] of Object.entries(env || {})) {
    const secretValue = String(rawValue || "");

    if (
      SECRET_ENV_KEY_PATTERN.test(key) &&
      secretValue.length >= 3
    ) {
      output = output.replaceAll(secretValue, "[REDACTED]");
    }
  }

  return output
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, "$1[REDACTED]")
    .replace(/([?&](?:token|key|secret|authorization)=)[^&\s]+/gi, "$1[REDACTED]");
}

function sanitizeCommand(command, env) {
  return {
    id: command.id,
    category: command.category,
    name: command.name,
    commandText: redactLiveSmokeReportText(command.commandText, env),
    covers: command.covers,
  };
}

function sanitizeCommandResult({ command, result, env }) {
  return {
    ...sanitizeCommand(command, env),
    exitCode: normalizeExitCode(result.exitCode),
    durationMs: Number.isFinite(result.durationMs) ? result.durationMs : 0,
    stdoutTail: tail(redactLiveSmokeReportText(result.stdout || "", env)),
    stderrTail: tail(redactLiveSmokeReportText(result.stderr || "", env)),
  };
}

function normalizeExitCode(exitCode) {
  return Number.isInteger(exitCode) ? exitCode : 1;
}

function tail(value) {
  const text = String(value || "");
  return text.length > OUTPUT_TAIL_LENGTH
    ? text.slice(text.length - OUTPUT_TAIL_LENGTH)
    : text;
}

async function runShellCommand(command) {
  const startedAt = Date.now();

  return await new Promise((resolve) => {
    const child = spawn(command.commandText, {
      cwd: REPO_ROOT,
      shell: true,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("close", (exitCode) => {
      resolve({
        exitCode,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr,
      });
    });
    child.on("error", (error) => {
      resolve({
        exitCode: 1,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr: error.message,
      });
    });
  });
}

async function main() {
  const cliOptions = parseCloudBaseLiveSmokeSuiteCliOptions(
    process.argv.slice(2),
    process.env,
  );
  const report = await runCloudBaseLiveSmokeSuite();
  if (cliOptions.outputPath) {
    await writeCloudBaseLiveSmokeSuiteEvidenceReport({
      summary: report,
      outputPath: cliOptions.outputPath,
    });
  }

  console.log(
    JSON.stringify(
      {
        ...report,
        evidenceReportPath: cliOptions.outputPath || undefined,
      },
      null,
      2,
    ),
  );
  process.exitCode = report.ok ? 0 : report.status === "blocked_missing_environment" ? 2 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}

export function parseCloudBaseLiveSmokeSuiteCliOptions(argv = [], env = process.env) {
  let outputPath = env.W0_01_OUTPUT_PATH || "";

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--output") {
      outputPath = argv[index + 1] || "";
      index += 1;
      continue;
    }

    if (arg.startsWith("--output=")) {
      outputPath = arg.slice("--output=".length);
    }
  }

  return {
    outputPath,
  };
}
