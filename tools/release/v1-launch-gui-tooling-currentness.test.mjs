import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchGuiToolingCurrentness,
  writeV1LaunchGuiToolingCurrentness,
} from "./v1-launch-gui-tooling-currentness.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-gui-tooling-currentness.json",
);
const scriptPath = path.join(__dirname, "v1-launch-gui-tooling-currentness.mjs");
const execFileAsync = promisify(execFile);

async function writeJson(root, relativePath, value) {
  const absolutePath = path.join(root, relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(value, null, 2)}\n`);
}

async function writeFixtureRepo({
  toolingGeneratedAt,
  readyForManualGuiCapture,
  completionAuditStatus = "not_complete",
}) {
  const root = await mkdtemp(path.join(os.tmpdir(), "v1-gui-tooling-current-"));

  await writeJson(root, "ops/release/v1-launch-gui-tooling-readiness.json", {
    version: "v1-launch-gui-tooling-readiness-test",
    generatedAt: toolingGeneratedAt,
    status: readyForManualGuiCapture
      ? "ready_for_manual_gui_capture"
      : "blocked_missing_gui_tooling",
    owner: "E",
    summary: {
      projectConfigReady: readyForManualGuiCapture,
      cocosAppAvailable: readyForManualGuiCapture,
      wechatDevToolsAvailable: readyForManualGuiCapture,
      readyForManualGuiCapture,
      blockingProjectIds: readyForManualGuiCapture
        ? []
        : ["cocos_project_design_resolution"],
      blockingToolIds: readyForManualGuiCapture ? [] : ["wechat_devtools_app"],
      canCloseGuiEvidence: false,
      stillNoGo: true,
    },
  });
  await writeJson(root, "ops/release/v1-launch-completion-audit.json", {
    version: "v1-launch-completion-audit-test",
    status: completionAuditStatus,
    canMarkGoalComplete: false,
    canEnterProductionRc: false,
    canExpandFullGray: false,
    blockingRequirementIds: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
    ],
  });

  return root;
}

async function main() {
  const currentness = await writeV1LaunchGuiToolingCurrentness({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, currentness);
  assert.equal(currentness.version, "v1-launch-gui-tooling-currentness-20260523");
  assert.equal(currentness.project, "夏日足球杯");
  assert.equal(currentness.releaseDate, "2026-06-11");
  assert.equal(currentness.generatedAt, "2026-05-23T20:05:00.000+08:00");
  assert.equal(currentness.checkedAt, "2026-05-23T20:05:00+08:00");
  assert.equal(currentness.owner, "E");
  assert.equal(currentness.status, "gui_tooling_current_ready_for_manual_capture");
  assert.equal(currentness.policy.redactedLocalProbeOnly, true);
  assert.equal(currentness.policy.rawEvidenceCommitted, false);
  assert.equal(currentness.policy.generatedReportsAreNotEvidence, true);
  assert.equal(currentness.policy.doesNotCloseRequirements, true);
  assert.equal(
    currentness.policy.sourceOfTruth,
    "ops/release/v1-launch-gui-tooling-readiness.json",
  );
  assert.equal(currentness.summary.persistedToolingGeneratedAt, "2026-05-23T11:35:00.000+08:00");
  assert.equal(currentness.summary.persistedToolingReviewDate, "2026-05-23");
  assert.equal(currentness.summary.currentReviewDate, "2026-05-23");
  assert.equal(currentness.summary.toolingProbeStaleForCurrentReviewDate, false);
  assert.equal(currentness.summary.readyForManualGuiCapture, true);
  assert.equal(currentness.summary.mustRerunToolingProbeBeforeManualCapture, false);
  assert.equal(currentness.summary.canCloseGuiEvidence, false);
  assert.equal(currentness.summary.stillNoGo, true);
  assert.deepEqual(currentness.blockedRequirementIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.equal(
    currentness.nextCommands[0],
    "node tools/release/v1-launch-gui-tooling-readiness.mjs --checked-at 2026-05-23T11:35:00+08:00 --print",
  );
  assert.equal(
    currentness.nextCommands.includes(
      "manual: capture Cocos Preview and WDT 720x1280 evidence only after the current tooling probe is rerun",
    ),
    true,
  );

  const currentReadyRoot = await writeFixtureRepo({
    toolingGeneratedAt: "2026-05-23T08:00:00.000+08:00",
    readyForManualGuiCapture: true,
  });
  try {
    const currentReady = await buildV1LaunchGuiToolingCurrentness({
      repoRoot: currentReadyRoot,
      checkedAt: "2026-05-23T09:00:00+08:00",
    });
    assert.equal(currentReady.status, "gui_tooling_current_ready_for_manual_capture");
    assert.equal(currentReady.summary.toolingProbeStaleForCurrentReviewDate, false);
    assert.equal(currentReady.summary.mustRerunToolingProbeBeforeManualCapture, false);
    assert.equal(currentReady.summary.readyForManualGuiCapture, true);
  } finally {
    await rm(currentReadyRoot, { recursive: true, force: true });
  }

  const staleRoot = await writeFixtureRepo({
    toolingGeneratedAt: "2026-05-21T18:00:00.000+08:00",
    readyForManualGuiCapture: true,
  });
  try {
    const stale = await buildV1LaunchGuiToolingCurrentness({
      repoRoot: staleRoot,
      checkedAt: "2026-05-23T09:00:00+08:00",
    });
    assert.equal(stale.status, "gui_tooling_recheck_required");
    assert.equal(stale.summary.toolingProbeStaleForCurrentReviewDate, true);
    assert.equal(stale.summary.mustRerunToolingProbeBeforeManualCapture, true);
  } finally {
    await rm(staleRoot, { recursive: true, force: true });
  }

  const currentBlockedRoot = await writeFixtureRepo({
    toolingGeneratedAt: "2026-05-23T08:00:00.000+08:00",
    readyForManualGuiCapture: false,
  });
  try {
    const currentBlocked = await buildV1LaunchGuiToolingCurrentness({
      repoRoot: currentBlockedRoot,
      checkedAt: "2026-05-23T09:00:00+08:00",
    });
    assert.equal(currentBlocked.status, "gui_tooling_current_but_blocked");
    assert.equal(currentBlocked.summary.toolingProbeStaleForCurrentReviewDate, false);
    assert.deepEqual(currentBlocked.summary.blockingToolIds, ["wechat_devtools_app"]);
  } finally {
    await rm(currentBlockedRoot, { recursive: true, force: true });
  }

  const { stdout } = await execFileAsync(process.execPath, [
    scriptPath,
    "--print",
  ]);
  const printed = JSON.parse(stdout);
  assert.equal(printed.status, currentness.status);
  assert.equal(
    printed.summary.mustRerunToolingProbeBeforeManualCapture,
    currentness.summary.mustRerunToolingProbeBeforeManualCapture,
  );

  const serialized = JSON.stringify(currentness);
  assert.equal(/\/Users\/|\/private\/|\/var\/|file:\/\//.test(serialized), false);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);

  console.log("V1 launch GUI tooling currentness passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
