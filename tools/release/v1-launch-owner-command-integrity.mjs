#!/usr/bin/env node

import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-owner-command-integrity.json";
const SOURCE_DIRECTORIES = [
  "ops/release",
  "ops/playtest/m17-gray-rollout",
];
const EXCLUDED_SOURCE_PATHS = new Set([OUTPUT_PATH]);
const COMMAND_FIELD_NAMES = new Set([
  "command",
  "commands",
  "primaryCommands",
  "downgradeCommands",
  "nextCommands",
  "nextCommand",
  "operatorCommands",
  "nextOperatorCommands",
  "ownerDispatchCommand",
  "validateCommand",
  "validateCommands",
  "verificationCommands",
  "firstCommand",
  "operatorSteps",
]);
const ALLOWED_PATH_PREFIXES = [
  "ops/release/",
  "ops/data-source/",
  "ops/playtest/m17-gray-rollout/",
];
const MANUAL_PREFIX = "manual:";
const RAW_OR_PRIVATE_PATH_PATTERN =
  /(?:^|["'\s])\/(?:Users|private|var|tmp)\/|file:\/\/|ops\/playtest\/[^"'\s]+\/evidence\//i;
const ALLOWED_LITERAL_ENV_ASSIGNMENTS = new Map([
  ["M05_STORE_MODE", new Set(["cloudbase"])],
  ["M06_LIVE_CLOUDBASE", new Set(["1"])],
]);

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

async function fileExists(repoRoot, relativePath) {
  try {
    await access(path.join(repoRoot, relativePath));
    return true;
  } catch (error) {
    if (error.code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

async function listJsonFiles(repoRoot, relativeDirectory) {
  try {
    const names = await readdir(path.join(repoRoot, relativeDirectory));
    return names
      .filter((name) => name.endsWith(".json"))
      .map((name) => `${relativeDirectory}/${name}`);
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function collectCommandsFromValue({
  value,
  sourcePath,
  location = "$",
  inCommandField = false,
  commandFieldName = "",
}) {
  if (typeof value === "string") {
    return inCommandField && value.length > 0
      ? [
          {
            sourcePath,
            location,
            commandFieldName,
            command: value,
          },
        ]
      : [];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      collectCommandsFromValue({
        value: item,
        sourcePath,
        location: `${location}[${index}]`,
        inCommandField,
        commandFieldName,
      }),
    );
  }

  if (!value || typeof value !== "object") {
    return [];
  }

  return Object.entries(value).flatMap(([key, child]) =>
    collectCommandsFromValue({
      value: child,
      sourcePath,
      location: `${location}.${key}`,
      inCommandField: COMMAND_FIELD_NAMES.has(key),
      commandFieldName: COMMAND_FIELD_NAMES.has(key) ? key : commandFieldName,
    }),
  );
}

async function collectCommandEntries(repoRoot) {
  const artifacts = [];
  const commands = [];
  const sourcePaths = (
    await Promise.all(
      SOURCE_DIRECTORIES.map((directory) => listJsonFiles(repoRoot, directory)),
    )
  )
    .flat()
    .filter((sourcePath) => !EXCLUDED_SOURCE_PATHS.has(sourcePath))
    .sort();

  for (const sourcePath of sourcePaths) {
    const source = await readJson(repoRoot, sourcePath);
    const sourceCommands = collectCommandsFromValue({ value: source, sourcePath });

    if (sourceCommands.length === 0) {
      continue;
    }

    artifacts.push({
      path: sourcePath,
      commandCount: sourceCommands.length,
      commandFields: unique(sourceCommands.map((entry) => entry.commandFieldName)).sort(),
    });
    commands.push(...sourceCommands);
  }

  return { artifacts, commands };
}

function tokenize(command) {
  return command.trim().split(/\s+/).filter(Boolean);
}

function pathIsAllowed(relativePath) {
  if (!relativePath || relativePath.startsWith("-")) {
    return false;
  }

  if (RAW_OR_PRIVATE_PATH_PATTERN.test(relativePath)) {
    return false;
  }

  if (path.isAbsolute(relativePath)) {
    return false;
  }

  return ALLOWED_PATH_PREFIXES.some((prefix) => relativePath.startsWith(prefix));
}

function pathsAfterFlag(tokens, flag) {
  const paths = [];

  for (let index = 0; index < tokens.length; index += 1) {
    if (tokens[index] === flag && tokens[index + 1]) {
      paths.push(tokens[index + 1]);
    }
  }

  return paths;
}

function envAssignmentsBeforeCommand(tokens, commandIndex) {
  return tokens
    .slice(0, commandIndex)
    .filter((token) => /^[A-Z0-9_]+=/.test(token));
}

function analyzeEnvAssignments(envAssignments) {
  return envAssignments.map((assignment) => {
    const [name, ...valueParts] = assignment.split("=");
    const value = valueParts.join("=");
    const isPlaceholder = /^<[^>]+>$/.test(value);
    const isAllowedLiteral =
      ALLOWED_LITERAL_ENV_ASSIGNMENTS.get(name)?.has(value) === true;

    return {
      name,
      value,
      isPlaceholder,
      isAllowedLiteral,
      status: isPlaceholder || isAllowedLiteral ? "pass" : "fail",
    };
  });
}

async function analyzeCommand(repoRoot, entry) {
  const command = entry.command.trim();

  if (entry.commandFieldName === "operatorSteps" || command.startsWith(MANUAL_PREFIX)) {
    return {
      ...entry,
      command,
      commandType: "manual",
      status: "pass",
      scriptPath: "",
      scriptExists: false,
      envAssignments: [],
      validatePaths: [],
      outputPaths: [],
      violations: [],
    };
  }

  const tokens = tokenize(command);
  const nodeIndex = tokens.indexOf("node");
  const npmIndex = tokens.indexOf("npm");
  const tsxIndex = tokens.indexOf("tsx");
  const npmExecTsx =
    npmIndex >= 0 &&
    tokens[npmIndex + 1] === "exec" &&
    tsxIndex > npmIndex + 1 &&
    Boolean(tokens[tsxIndex + 1]);
  const commandIndex = nodeIndex >= 0 ? nodeIndex : npmExecTsx ? npmIndex : -1;
  const commandType = nodeIndex >= 0 ? "node" : npmExecTsx ? "npm_exec_tsx" : "unsupported";
  const violations = [];

  if (commandType === "unsupported" || (nodeIndex >= 0 && !tokens[nodeIndex + 1])) {
    violations.push({
      type: "unsupported_command",
      sourcePath: entry.sourcePath,
      location: entry.location,
      command,
      message: "command must be a manual step, a node script invocation, or an approved npm exec tsx invocation",
    });
  }

  const scriptPath =
    nodeIndex >= 0
      ? tokens[nodeIndex + 1] || ""
      : npmExecTsx
        ? tokens[tsxIndex + 1] || ""
        : "";
  const scriptExists =
    scriptPath.length > 0 && !scriptPath.includes("<")
      ? await fileExists(repoRoot, scriptPath)
      : false;

  if (scriptPath && !scriptExists) {
    violations.push({
      type: "script_missing",
      sourcePath: entry.sourcePath,
      location: entry.location,
      command,
      scriptPath,
      message: "owner command references a local script that does not exist",
    });
  }

  const envAssignments = analyzeEnvAssignments(
    envAssignmentsBeforeCommand(tokens, commandIndex),
  );

  for (const assignment of envAssignments) {
    if (assignment.status !== "pass") {
      violations.push({
        type: "env_assignment_not_placeholder",
        sourcePath: entry.sourcePath,
        location: entry.location,
        command,
        envName: assignment.name,
        message: "owner command env assignments must use redacted placeholders",
      });
    }
  }

  const validatePaths = pathsAfterFlag(tokens, "--validate");
  const outputPaths = pathsAfterFlag(tokens, "--output");

  for (const validatePath of validatePaths) {
    if (!pathIsAllowed(validatePath)) {
      violations.push({
        type: "unsafe_validate_path",
        sourcePath: entry.sourcePath,
        location: entry.location,
        command,
        validatePath,
        message: "validate input paths must stay in redacted release/data-source/playtest locations",
      });
    }
  }

  for (const outputPath of outputPaths) {
    if (!pathIsAllowed(outputPath)) {
      violations.push({
        type: "unsafe_output_path",
        sourcePath: entry.sourcePath,
        location: entry.location,
        command,
        outputPath,
        message: "output paths must stay in redacted release/data-source/playtest locations",
      });
    }
  }

  return {
    ...entry,
    command,
    commandType,
    status: violations.length === 0 ? "pass" : "fail",
    scriptPath,
    scriptExists,
    envAssignments,
    validatePaths,
    outputPaths,
    violations,
  };
}

function countByViolationType(commands, type) {
  return commands.reduce(
    (count, command) =>
      count + command.violations.filter((violation) => violation.type === type).length,
    0,
  );
}

export async function buildV1LaunchOwnerCommandIntegrity({
  repoRoot = repoRootDefault,
} = {}) {
  const { artifacts, commands: collectedCommands } = await collectCommandEntries(
    repoRoot,
  );
  const commands = await Promise.all(
    collectedCommands.map((entry) => analyzeCommand(repoRoot, entry)),
  );
  const violations = commands.flatMap((command) => command.violations);
  const manualCommandCount = commands.filter(
    (command) => command.commandType === "manual",
  ).length;
  const executableCommandCount = commands.length - manualCommandCount;

  return {
    version: "v1-launch-owner-command-integrity-20260521",
    project: "夏日足球杯",
    releaseDate: "2026-06-11",
    generatedAt: "2026-05-21T17:20:00.000+08:00",
    status: violations.length === 0 ? "pass" : "fail",
    policy: {
      redactedCommandsOnly: true,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      stillNoGo: true,
      manualCommandsAreNotExecuted: true,
      sourceOfTruth: "ops/release/w4-02-owner-handoff.json",
      allowedOutputPathPrefixes: ALLOWED_PATH_PREFIXES,
    },
    generatedFrom: artifacts.map((artifact) => artifact.path),
    summary: {
      artifactCount: artifacts.length,
      commandCount: commands.length,
      executableCommandCount,
      manualCommandCount,
      scriptMissingCount: countByViolationType(commands, "script_missing"),
      unsupportedCommandCount: countByViolationType(commands, "unsupported_command"),
      unsafeCommandCount: violations.length,
      outputPathViolationCount: countByViolationType(
        commands,
        "unsafe_output_path",
      ),
      validatePathViolationCount: countByViolationType(
        commands,
        "unsafe_validate_path",
      ),
      envAssignmentViolationCount: countByViolationType(
        commands,
        "env_assignment_not_placeholder",
      ),
      stillNoGo: true,
    },
    artifacts,
    commands,
    violations,
    nextCommands: [
      "node tools/release/v1-launch-owner-command-integrity.mjs --print",
      "node tools/release/v1-launch-owner-command-integrity.test.mjs",
      "node tools/test/mvp-regression.mjs",
    ],
  };
}

export async function writeV1LaunchOwnerCommandIntegrity({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
} = {}) {
  const integrity = await buildV1LaunchOwnerCommandIntegrity({ repoRoot });
  const absolutePath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(integrity, null, 2)}\n`);

  return integrity;
}

async function main() {
  const shouldPrint = process.argv.includes("--print");
  const integrity = await writeV1LaunchOwnerCommandIntegrity();

  if (shouldPrint) {
    process.stdout.write(`${JSON.stringify(integrity, null, 2)}\n`);
  } else {
    process.stdout.write(`${integrity.status}\n`);
  }

  if (integrity.status !== "pass") {
    process.exitCode = 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
