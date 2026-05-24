import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchGuiToolingReadiness,
} from "./v1-launch-gui-tooling-readiness.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-gui-tooling-readiness.json",
);
const scriptPath = path.join(__dirname, "v1-launch-gui-tooling-readiness.mjs");
const execFileAsync = promisify(execFile);
const checkedAt = "2026-05-23T11:35:00+08:00";
const generatedAt = "2026-05-23T11:35:00.000+08:00";

async function writeJson(root, relativePath, value) {
  const absolutePath = path.join(root, relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(value, null, 2)}\n`);
}

async function writeFixtureRepo({ withApps = true } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), "v1-gui-tooling-"));
  await writeJson(root, "client/settings/v2/packages/project.json", {
    general: {
      designResolution: {
        width: 720,
        height: 1280,
      },
    },
  });
  await writeJson(root, "client/settings/v2/packages/builder.json", {
    packages: {
      wechatgame: {
        orientation: "portrait",
      },
    },
  });
  await writeJson(root, "client/settings/v2/packages/information.json", {
    version: "1.0.1",
    customSplash: {
      enable: true,
      complete: false,
      form: "https://creator-api.cocos.com/form?sid=<redacted sid>",
    },
    removeSplash: {
      enable: true,
      complete: false,
      form: "https://creator-api.cocos.com/form?sid=<redacted sid>",
    },
  });
  await writeJson(root, "client/assets/scenes/Main.scene", [
    {
      __type__: "cc.SceneAsset",
    },
  ]);

  const appRoot = path.join(root, "Applications");
  if (withApps) {
    await mkdir(path.join(appRoot, "CocosDashboard.app"), { recursive: true });
    await mkdir(path.join(appRoot, "wechatwebdevtools.app"), { recursive: true });
  } else {
    await mkdir(appRoot, { recursive: true });
  }

  return {
    root,
    appRoots: [appRoot],
  };
}

async function main() {
  const readiness = await buildV1LaunchGuiToolingReadiness({
    repoRoot,
    checkedAt,
  });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, readiness);
  assert.equal(readiness.version, "v1-launch-gui-tooling-readiness-20260523");
  assert.equal(readiness.project, "夏日足球杯");
  assert.equal(readiness.releaseDate, "2026-06-11");
  assert.equal(readiness.generatedAt, generatedAt);
  assert.equal(readiness.checkedAt, checkedAt);
  assert.equal(readiness.owner, "E");
  assert.equal(readiness.policy.redactedLocalProbeOnly, true);
  assert.equal(readiness.policy.rawEvidenceCommitted, false);
  assert.equal(readiness.policy.doesNotCloseRequirements, true);
  assert.equal(readiness.policy.generatedReportsAreNotEvidence, true);
  assert.equal(readiness.policy.recordsApplicationNamesOnly, true);
  assert.equal(readiness.summary.projectConfigReady, true);
  assert.equal(readiness.summary.cocosAppAvailable, true);
  assert.equal(readiness.summary.wechatDevToolsAvailable, true);
  assert.equal(readiness.summary.readyForManualGuiCapture, true);
  assert.equal(readiness.summary.canCloseGuiEvidence, false);
  assert.equal(readiness.summary.stillNoGo, true);
  assert.deepEqual(readiness.guiEvidenceRequirements, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.deepEqual(readiness.requiredViewport, {
    orientation: "portrait",
    width: 720,
    height: 1280,
  });
  assert.equal(
    readiness.projectChecks.every((check) => check.status === "pass"),
    true,
  );
  assert.equal(
    readiness.toolingChecks.find((check) => check.id === "cocos_desktop_app")
      .status,
    "pass",
  );
  assert.equal(
    readiness.toolingChecks.find((check) => check.id === "wechat_devtools_app")
      .status,
    "pass",
  );
  assert.equal(
    readiness.toolingChecks.find((check) => check.id === "cocos_cli")
      .requiredForManualCapture,
    false,
  );
  assert.equal(
    readiness.toolingChecks.find((check) => check.id === "wechat_devtools_cli")
      .requiredForManualCapture,
    false,
  );
  assert.equal(
    readiness.nextCommands.includes(
      "node tools/release/v1-launch-gui-evidence-preflight.mjs --print",
    ),
    true,
  );

  const fixtureReady = await writeFixtureRepo({ withApps: true });
  try {
    const fixtureReadiness = await buildV1LaunchGuiToolingReadiness({
      repoRoot: fixtureReady.root,
      applicationRoots: fixtureReady.appRoots,
      pathEnv: "",
      checkedAt,
    });
    assert.equal(fixtureReadiness.status, "ready_for_manual_gui_capture");
    assert.equal(fixtureReadiness.summary.readyForManualGuiCapture, true);
    assert.equal(fixtureReadiness.generatedAt, generatedAt);
  } finally {
    await rm(fixtureReady.root, { recursive: true, force: true });
  }

  const fixtureBlocked = await writeFixtureRepo({ withApps: false });
  try {
    const blocked = await buildV1LaunchGuiToolingReadiness({
      repoRoot: fixtureBlocked.root,
      applicationRoots: fixtureBlocked.appRoots,
      pathEnv: "",
      checkedAt,
    });
    assert.equal(blocked.status, "blocked_missing_gui_tooling");
    assert.equal(blocked.summary.readyForManualGuiCapture, false);
    assert.deepEqual(blocked.summary.blockingToolIds, [
      "cocos_desktop_app",
      "wechat_devtools_app",
    ]);
  } finally {
    await rm(fixtureBlocked.root, { recursive: true, force: true });
  }

  const { stdout } = await execFileAsync(
    process.execPath,
    [scriptPath, "--checked-at", checkedAt, "--print"],
    {
      cwd: repoRoot,
      maxBuffer: 1024 * 1024 * 4,
    },
  );
  const printed = JSON.parse(stdout);
  assert.deepEqual(printed, readiness);

  const serialized = JSON.stringify(readiness);
  assert.equal(/\/Users\/|\/private\/|\/var\/|file:\/\//.test(serialized), false);
  assert.equal(/sid=/.test(serialized), false);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch GUI tooling readiness passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
