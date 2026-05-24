#!/usr/bin/env node

import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { accessSync, constants } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-gui-tooling-readiness.json";
const PROJECT_SETTINGS_PATH = "client/settings/v2/packages/project.json";
const BUILDER_SETTINGS_PATH = "client/settings/v2/packages/builder.json";
const INFORMATION_SETTINGS_PATH = "client/settings/v2/packages/information.json";
const MAIN_SCENE_PATH = "client/assets/scenes/Main.scene";
const APPLICATION_ROOTS = ["/Applications"];
const DEFAULT_CHECKED_AT = "2026-05-23T11:35:00+08:00";

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

async function exists(absolutePath) {
  try {
    await access(absolutePath);
    return true;
  } catch {
    return false;
  }
}

async function listApplicationNames(applicationRoots) {
  const names = [];

  for (const root of applicationRoots) {
    try {
      const entries = await readdir(root, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          names.push(entry.name);
        }
      }
    } catch {
      // Missing application roots are reported through the missing tool checks.
    }
  }

  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

function findByPattern(names, patterns) {
  return names.filter((name) => patterns.some((pattern) => pattern.test(name)));
}

async function hasNestedExecutable(applicationRoots, relativeCandidates) {
  for (const root of applicationRoots) {
    for (const relativeCandidate of relativeCandidates) {
      if (await exists(path.join(root, relativeCandidate))) {
        return true;
      }
    }
  }

  return false;
}

function executableInPath(pathEnv, executableNames) {
  const pathEntries = String(pathEnv || "")
    .split(path.delimiter)
    .filter(Boolean);

  return pathEntries.some((entry) =>
    executableNames.some((name) => existsSyncPath(path.join(entry, name))),
  );
}

function existsSyncPath(candidatePath) {
  try {
    accessSync(candidatePath, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function formSummary(formUrl) {
  if (typeof formUrl !== "string" || formUrl.length === 0) {
    return {
      formHost: "",
      formSidRedacted: true,
    };
  }

  try {
    const parsed = new URL(formUrl);
    return {
      formHost: parsed.host,
      formSidRedacted: true,
    };
  } catch {
    return {
      formHost: "",
      formSidRedacted: true,
    };
  }
}

function datePart(value) {
  const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2})/);

  return match ? match[1] : "";
}

function compactDate(value) {
  return datePart(value).replaceAll("-", "");
}

function generatedAtFromCheckedAt(value) {
  const checkedAt = String(value || DEFAULT_CHECKED_AT);
  const match = checkedAt.match(
    /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d{3})?(Z|[+-]\d{2}:\d{2})$/,
  );

  if (!match) {
    throw new Error(`Invalid checkedAt timestamp: ${checkedAt}`);
  }

  return `${match[1]}.000${match[2]}`;
}

function nestedInformation(informationSettings, key) {
  const outer = informationSettings.information?.[key] || informationSettings[key] || {};
  const inner = outer[key] || outer;

  return {
    enable: outer.enable === true,
    complete: inner.complete === true,
    ...formSummary(inner.form),
  };
}

function projectChecks({ projectSettings, builderSettings, mainSceneExists }) {
  const width = projectSettings.general?.designResolution?.width;
  const height = projectSettings.general?.designResolution?.height;
  const orientation = builderSettings.packages?.wechatgame?.orientation;

  return [
    {
      id: "cocos_project_design_resolution",
      status: width === 720 && height === 1280 ? "pass" : "fail",
      expected: "720x1280",
      actual: `${width || "missing"}x${height || "missing"}`,
      requiredForManualCapture: true,
    },
    {
      id: "wechatgame_orientation",
      status: orientation === "portrait" ? "pass" : "fail",
      expected: "portrait",
      actual: orientation || "missing",
      requiredForManualCapture: true,
    },
    {
      id: "main_scene_present",
      status: mainSceneExists ? "pass" : "fail",
      expected: MAIN_SCENE_PATH,
      actual: mainSceneExists ? "present" : "missing",
      requiredForManualCapture: true,
    },
  ];
}

async function toolingChecks({ applicationRoots, pathEnv }) {
  const applicationNames = await listApplicationNames(applicationRoots);
  const cocosApplications = findByPattern(applicationNames, [
    /^CocosDashboard\.app$/i,
    /^Cocos$/i,
    /^CocosCreator/i,
  ]);
  const wechatApplications = findByPattern(applicationNames, [
    /^wechatwebdevtools\.app$/i,
    /^WeChat DevTools\.app$/i,
    /^微信开发者工具\.app$/i,
  ]);
  const wechatCliAvailable =
    executableInPath(pathEnv, ["wechatwebdevtools", "wechatdevtools"]) ||
    (await hasNestedExecutable(applicationRoots, [
      "wechatwebdevtools.app/Contents/MacOS/cli",
      "wechatwebdevtools.app/Contents/MacOS/wechatwebdevtools",
    ]));

  return [
    {
      id: "cocos_desktop_app",
      status: cocosApplications.length > 0 ? "pass" : "fail",
      requiredForManualCapture: true,
      detectedApplicationNames: cocosApplications,
    },
    {
      id: "wechat_devtools_app",
      status: wechatApplications.length > 0 ? "pass" : "fail",
      requiredForManualCapture: true,
      detectedApplicationNames: wechatApplications,
    },
    {
      id: "cocos_cli",
      status: executableInPath(pathEnv, ["cocos", "CocosCreator"]) ? "pass" : "optional_missing",
      requiredForManualCapture: false,
      detectedApplicationNames: [],
    },
    {
      id: "wechat_devtools_cli",
      status: wechatCliAvailable ? "pass" : "optional_missing",
      requiredForManualCapture: false,
      detectedApplicationNames: [],
    },
  ];
}

function summarize({ projectChecks, toolingChecks }) {
  const blockingProjectIds = projectChecks
    .filter((check) => check.requiredForManualCapture && check.status !== "pass")
    .map((check) => check.id);
  const blockingToolIds = toolingChecks
    .filter((check) => check.requiredForManualCapture && check.status !== "pass")
    .map((check) => check.id);
  const readyForManualGuiCapture =
    blockingProjectIds.length === 0 && blockingToolIds.length === 0;

  return {
    projectConfigReady: blockingProjectIds.length === 0,
    cocosAppAvailable:
      toolingChecks.find((check) => check.id === "cocos_desktop_app")?.status === "pass",
    wechatDevToolsAvailable:
      toolingChecks.find((check) => check.id === "wechat_devtools_app")?.status === "pass",
    optionalCliReady: toolingChecks
      .filter((check) => check.requiredForManualCapture === false)
      .every((check) => check.status === "pass"),
    readyForManualGuiCapture,
    blockingProjectIds,
    blockingToolIds,
    canCloseGuiEvidence: false,
    stillNoGo: true,
  };
}

export async function buildV1LaunchGuiToolingReadiness({
  repoRoot = repoRootDefault,
  applicationRoots = APPLICATION_ROOTS,
  pathEnv = process.env.PATH || "",
  checkedAt = DEFAULT_CHECKED_AT,
} = {}) {
  const [projectSettings, builderSettings, informationSettings, mainSceneExists] =
    await Promise.all([
      readJson(repoRoot, PROJECT_SETTINGS_PATH),
      readJson(repoRoot, BUILDER_SETTINGS_PATH),
      readJson(repoRoot, INFORMATION_SETTINGS_PATH),
      exists(path.join(repoRoot, MAIN_SCENE_PATH)),
    ]);
  const projectCheckList = projectChecks({
    projectSettings,
    builderSettings,
    mainSceneExists,
  });
  const toolingCheckList = await toolingChecks({ applicationRoots, pathEnv });
  const summary = summarize({
    projectChecks: projectCheckList,
    toolingChecks: toolingCheckList,
  });

  return {
    version: `v1-launch-gui-tooling-readiness-${compactDate(checkedAt)}`,
    project: "夏日足球杯",
    releaseDate: "2026-06-11",
    generatedAt: generatedAtFromCheckedAt(checkedAt),
    checkedAt,
    status: summary.readyForManualGuiCapture
      ? "ready_for_manual_gui_capture"
      : "blocked_missing_gui_tooling",
    owner: "E",
    policy: {
      redactedLocalProbeOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      recordsApplicationNamesOnly: true,
    },
    generatedFrom: [
      PROJECT_SETTINGS_PATH,
      BUILDER_SETTINGS_PATH,
      INFORMATION_SETTINGS_PATH,
      MAIN_SCENE_PATH,
      "local application name scan",
    ],
    guiEvidenceRequirements: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
    ],
    requiredViewport: {
      orientation: "portrait",
      width: 720,
      height: 1280,
    },
    summary,
    projectChecks: projectCheckList,
    toolingChecks: toolingCheckList,
    cocosInformation: {
      profileVersion:
        informationSettings.__version__ || informationSettings.version || "",
      customSplash: nestedInformation(informationSettings, "customSplash"),
      removeSplash: nestedInformation(informationSettings, "removeSplash"),
      releaseRisk:
        nestedInformation(informationSettings, "customSplash").complete === true &&
        nestedInformation(informationSettings, "removeSplash").complete === true
          ? "owner_confirmation_still_required"
          : "needs_release_owner_confirmation",
    },
    nextCommands: [
      `node tools/release/v1-launch-gui-tooling-readiness.mjs --checked-at ${checkedAt} --print`,
      "node tools/release/v1-launch-gui-evidence-preflight.mjs --print",
      "manual: open Cocos Creator or Cocos Dashboard and capture 720x1280 Cocos Preview evidence ids",
      "manual: open WeChat DevTools and capture 720x1280 WDT evidence ids",
    ],
    stillNoGo: true,
  };
}

function parseArgs(argv) {
  const args = {
    output: OUTPUT_PATH,
    print: false,
    checkedAt: DEFAULT_CHECKED_AT,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];

    if (value === "--output") {
      args.output = argv[index + 1];
      index += 1;
    } else if (value === "--print") {
      args.print = true;
    } else if (value === "--checked-at") {
      args.checkedAt = argv[index + 1];
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${value}`);
    }
  }

  return args;
}

async function writeReadiness({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
  checkedAt = DEFAULT_CHECKED_AT,
} = {}) {
  const readiness = await buildV1LaunchGuiToolingReadiness({
    repoRoot,
    checkedAt,
  });
  const absolutePath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(readiness, null, 2)}\n`);

  return readiness;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const readiness = await writeReadiness({
    outputPath: args.output,
    checkedAt: args.checkedAt,
  });

  if (args.print) {
    console.log(JSON.stringify(readiness, null, 2));
  } else {
    console.log(readiness.status);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
