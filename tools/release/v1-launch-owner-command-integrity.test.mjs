import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchOwnerCommandIntegrity,
  writeV1LaunchOwnerCommandIntegrity,
} from "./v1-launch-owner-command-integrity.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-owner-command-integrity.json",
);
const scriptPath = path.join(__dirname, "v1-launch-owner-command-integrity.mjs");
const execFileAsync = promisify(execFile);
const broadenedCommandSourcePaths = [
  "ops/release/w4-02-review-snapshot.json",
  "ops/release/v1-launch-blocker-crosswalk.json",
  "ops/release/v1-launch-submission-readiness-index.json",
  "ops/release/v1-launch-closure-readiness-index.json",
  "ops/release/v1-launch-gui-owner-checklist.json",
  "ops/release/v1-launch-gui-review-draft-pack.json",
  "ops/release/v1-launch-gui-submission-integrity.json",
  "ops/release/v1-launch-gui-closure-readiness.json",
  "ops/release/v1-launch-w0-external-review-draft-pack.json",
  "ops/release/v1-launch-w0-external-submission-integrity.json",
  "ops/release/w0-external-closure-readiness.json",
  "ops/release/v1-launch-ops-review-draft-pack.json",
  "ops/release/v1-launch-ops-submission-integrity.json",
  "ops/release/v1-launch-ops-closure-readiness.json",
  "ops/release/v1-launch-ops-decision-draft-pack.json",
  "ops/release/v1-launch-ops-decision-submission-integrity.json",
  "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
];

async function writeJson(root, relativePath, value) {
  const absolutePath = path.join(root, relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(value, null, 2)}\n`);
}

async function writeCommandSourceSet(root, overrides = {}) {
  const safeCommand =
    "node tools/release/safe-command.mjs --validate ops/release/input-report.json --output ops/release/input-result.json";
  const safeEnvCommand =
    "M05_STORE_MODE=cloudbase TCB_ENV=<dev-or-staging-env> node tools/release/safe-command.mjs --output ops/release/input-result.json";
  const safeTsxCommand =
    "npm exec --yes --package=tsx -- tsx tools/client-tests/safe-tsx-command.test.mjs";
  const manualCommand = "manual: capture redacted owner evidence ids only";
  const commandSources = {
    "ops/release/w4-02-owner-handoff.json": {
      owners: [
        {
          owner: "C",
          items: [
            {
              id: "cloudbase_live_smoke",
              commands: [safeCommand, safeEnvCommand, safeTsxCommand, manualCommand],
              primaryCommands: [safeCommand, safeEnvCommand],
              downgradeCommands: [],
            },
          ],
        },
      ],
    },
    "ops/release/v1-launch-action-queue.json": {
      actions: [
        {
          requirementId: "cloudbase_live_smoke",
          operatorCommands: [safeCommand],
          validateCommands: [safeCommand],
          verificationCommands: ["node tools/release/safe-command.test.mjs"],
        },
      ],
    },
    "ops/release/v1-launch-owner-next-actions.json": {
      ownerGroups: [
        {
          owner: "C",
          nextOperatorCommands: [safeCommand],
          validateCommands: [safeCommand],
        },
      ],
    },
    "ops/release/v1-launch-local-ready-slice.json": {
      executionPlan: [
        {
          owner: "C",
          steps: [
            {
              id: "cloudbase_live_smoke",
              operatorCommands: [safeCommand],
              validateCommands: [safeCommand],
            },
          ],
        },
      ],
    },
    "ops/release/v1-launch-blocking-input-request-pack.json": {
      requests: [
        {
          requestId: "cloudbase_live_smoke",
          ownerDispatchCommand: safeCommand,
        },
      ],
    },
    "ops/release/v1-launch-completion-audit.json": {
      requirements: [
        {
          id: "cloudbase_live_smoke",
          nextCommands: [safeCommand],
          downgradeCommands: [],
        },
      ],
    },
    ...overrides,
  };

  for (const [relativePath, value] of Object.entries(commandSources)) {
    await writeJson(root, relativePath, value);
  }

  await mkdir(path.join(root, "tools/release"), { recursive: true });
  await mkdir(path.join(root, "tools/client-tests"), { recursive: true });
  await writeFile(path.join(root, "tools/release/safe-command.mjs"), "");
  await writeFile(path.join(root, "tools/release/safe-command.test.mjs"), "");
  await writeFile(
    path.join(root, "tools/client-tests/safe-tsx-command.test.mjs"),
    "",
  );
}

async function main() {
  const integrity = await buildV1LaunchOwnerCommandIntegrity({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, integrity);
  assert.equal(integrity.version, "v1-launch-owner-command-integrity-20260521");
  assert.equal(integrity.project, "夏日足球杯");
  assert.equal(integrity.releaseDate, "2026-06-11");
  assert.equal(integrity.generatedAt, "2026-05-21T17:20:00.000+08:00");
  assert.equal(integrity.status, "pass");
  assert.equal(integrity.policy.generatedReportsAreNotEvidence, true);
  assert.equal(integrity.policy.doesNotCloseRequirements, true);
  assert.equal(integrity.policy.stillNoGo, true);
  assert.equal(
    integrity.summary.artifactCount > 20,
    true,
    "owner command integrity should cover all command-bearing release handoff artifacts",
  );
  assert.equal(integrity.summary.commandCount > 1100, true);
  assert.equal(integrity.summary.executableCommandCount > 700, true);
  assert.equal(integrity.summary.manualCommandCount > 10, true);
  assert.equal(integrity.summary.scriptMissingCount, 0);
  assert.equal(integrity.summary.unsafeCommandCount, 0);
  assert.equal(integrity.summary.outputPathViolationCount, 0);
  assert.equal(integrity.summary.validatePathViolationCount, 0);
  assert.equal(integrity.summary.envAssignmentViolationCount, 0);
  assert.equal(integrity.summary.stillNoGo, true);
  assert.deepEqual(integrity.violations, []);
  assert.equal(
    integrity.generatedFrom.includes("ops/release/w4-02-owner-handoff.json"),
    true,
  );
  assert.equal(
    integrity.generatedFrom.includes("ops/release/v1-launch-action-queue.json"),
    true,
  );
  assert.equal(
    integrity.generatedFrom.includes(
      "ops/release/v1-launch-owner-next-actions.json",
    ),
    true,
  );
  assert.equal(
    integrity.generatedFrom.includes(
      "ops/release/v1-launch-local-ready-slice.json",
    ),
    true,
  );
  assert.equal(
    integrity.generatedFrom.includes(
      "ops/release/v1-launch-blocking-input-request-pack.json",
    ),
    true,
  );
  assert.equal(
    integrity.generatedFrom.includes(
      "ops/release/v1-launch-completion-audit.json",
    ),
    true,
  );
  for (const sourcePath of broadenedCommandSourcePaths) {
    assert.equal(
      integrity.generatedFrom.includes(sourcePath),
      true,
      `${sourcePath} should be scanned by owner command integrity`,
    );
    assert.equal(
      integrity.artifacts.some(
        (artifact) => artifact.path === sourcePath && artifact.commandCount > 0,
      ),
      true,
      `${sourcePath} should contribute command entries`,
    );
  }
  assert.equal(
    integrity.generatedFrom.includes(
      "ops/release/v1-launch-owner-command-integrity.json",
    ),
    false,
    "owner command integrity should not recursively scan its own generated command list",
  );
  assert.equal(
    integrity.commands.some(
      (command) =>
        command.command.includes("w0-02-live-sample.mjs") &&
        command.scriptExists === true,
    ),
    true,
    "W0-02 owner command should point to an existing local script",
  );
  assert.equal(
    integrity.commands.some(
      (command) =>
        command.command.startsWith("npm exec --yes --package=tsx -- tsx ") &&
        command.commandType === "npm_exec_tsx" &&
        command.scriptExists === true,
    ),
    true,
    "approved npm exec tsx commands should be scanned as executable commands",
  );
  assert.equal(
    integrity.commands.some((command) =>
      command.envAssignments.some(
        (assignment) =>
          assignment.name === "M05_STORE_MODE" &&
          assignment.value === "cloudbase" &&
          assignment.status === "pass",
      ),
    ),
    true,
    "non-secret CloudBase mode env assignments should be allowed",
  );
  assert.equal(
    integrity.commands.every((command) =>
      command.commandType === "manual" ? command.scriptPath === "" : true,
    ),
    true,
    "manual commands should not be treated as executable scripts",
  );

  const unsafeRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-owner-command-integrity-"),
  );
  try {
    await writeCommandSourceSet(unsafeRepoRoot, {
      "ops/release/w4-02-owner-handoff.json": {
        owners: [
          {
            owner: "D",
            items: [
              {
                id: "unsafe",
                commands: [
                  "node tools/release/missing-command.mjs --output ops/release/result.json",
                  "API_FOOTBALL_KEY=real-secret node tools/release/safe-command.mjs --output /Users/example/Desktop/raw-provider.json",
                  "node tools/release/safe-command.mjs --validate ops/playtest/m17-gray-rollout/evidence/raw-report.json --output ops/release/result.json",
                ],
              },
            ],
          },
        ],
      },
    });

    const unsafeIntegrity = await buildV1LaunchOwnerCommandIntegrity({
      repoRoot: unsafeRepoRoot,
    });

    assert.equal(unsafeIntegrity.status, "fail");
    assert.equal(unsafeIntegrity.summary.scriptMissingCount, 1);
    assert.equal(unsafeIntegrity.summary.envAssignmentViolationCount, 1);
    assert.equal(unsafeIntegrity.summary.outputPathViolationCount, 1);
    assert.equal(unsafeIntegrity.summary.validatePathViolationCount, 1);
    assert.deepEqual(
      unsafeIntegrity.violations.map((violation) => violation.type).sort(),
      [
        "env_assignment_not_placeholder",
        "script_missing",
        "unsafe_output_path",
        "unsafe_validate_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeRepoRoot, { recursive: true, force: true });
  }

  const alternateOutputRoot = await mkdtemp(
    path.join(tmpdir(), "v1-owner-command-write-"),
  );
  try {
    await writeCommandSourceSet(alternateOutputRoot);
    const written = await writeV1LaunchOwnerCommandIntegrity({
      repoRoot: alternateOutputRoot,
    });
    const writtenJson = JSON.parse(
      await readFile(
        path.join(
          alternateOutputRoot,
          "ops/release/v1-launch-owner-command-integrity.json",
        ),
        "utf8",
      ),
    );
    assert.deepEqual(writtenJson, written);
  } finally {
    await rm(alternateOutputRoot, { recursive: true, force: true });
  }

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), integrity);

  console.log("V1 launch owner command integrity passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
