#!/usr/bin/env node

import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-release-safety-scan.json";
const RELEASE_JSON_DIRS = ["ops/release", "ops/playtest/m17-gray-rollout"];
const DATA_SOURCE_JSON_DIRS = ["ops/data-source"];
const LAUNCH_SUPPORT_JSON_PATHS = [
  "client/build-matrix/w4-01-build-matrix.json",
  "cloudbase/database/m05-indexes.json",
  "cloudbase/functions/config/client-config-presets.json",
  "tools/poster-preview/poster-templates.json",
  "tools/seed/m07-source-fixtures.json",
  "tools/seed/mock-matches.json",
];
const SOURCE_CONFIG_JSON_PATHS = [
  "client/package.json",
  "client/tsconfig.json",
  "client/settings/v2/packages/builder.json",
  "client/settings/v2/packages/cocos-service.json",
  "client/settings/v2/packages/device.json",
  "client/settings/v2/packages/engine.json",
  "client/settings/v2/packages/information.json",
  "client/settings/v2/packages/program.json",
  "client/settings/v2/packages/project.json",
  "packages/shared/package.json",
  "packages/shared/tsconfig.json",
];
const COCOS_PROFILE_JSON_PATHS = [
  "client/.creator/default-meta.json",
  "client/profiles/v2/editor/packages.json",
  "client/profiles/v2/packages/builder.json",
  "client/profiles/v2/packages/device.json",
  "client/profiles/v2/packages/engine.json",
  "client/profiles/v2/packages/program.json",
  "client/profiles/v2/packages/project.json",
  "client/profiles/v2/packages/reference-image.json",
  "client/profiles/v2/packages/scene.json",
  "client/profiles/v2/packages/server.json",
];
const COCOS_ASSET_JSON_DIR = "client/assets";
const COCOS_ASSET_JSON_EXTENSIONS = [".meta", ".scene", ".prefab", ".fire"];
const CLIENT_RUNTIME_TYPESCRIPT_DIR = "client/assets/scripts";
const CLIENT_RUNTIME_TYPESCRIPT_EXTENSION = ".ts";
const CLOUDBASE_RUNTIME_JAVASCRIPT_DIR = "cloudbase/functions";
const CLOUDBASE_RUNTIME_JAVASCRIPT_EXTENSION = ".js";
const SHARED_PACKAGE_TYPESCRIPT_DIR = "packages/shared/src";
const SHARED_PACKAGE_TYPESCRIPT_EXTENSION = ".ts";
const TOOL_SUPPORT_RUNTIME_MJS_DIRS = [
  "tools/seed",
  "tools/poster-preview",
  "tools/loadtest",
];
const TOOL_SUPPORT_RUNTIME_MJS_PATHS = ["tools/test/mvp-regression.mjs"];
const TOOL_SUPPORT_RUNTIME_MJS_EXTENSION = ".mjs";
const POSTER_PREVIEW_HTML_DIR = "tools/poster-preview";
const POSTER_PREVIEW_HTML_EXTENSION = ".html";
const RELEASE_TOOLING_RUNTIME_MJS_DIR = "tools/release";
const RELEASE_TOOLING_RUNTIME_MJS_EXTENSION = ".mjs";
const RAW_EVIDENCE_FILE_ROOTS = ["ops/playtest"];
const PLAYTEST_MARKDOWN_DIRS = ["ops/playtest"];
const ROOT_RELEASE_MARKDOWN_PATHS = ["AGENTS.md", "README.md"];
const SUPPORT_MARKDOWN_DIRS = ["client", "cloudbase", "packages", "tools"];
const RELEASE_MARKDOWN_DIRS = [
  "docs",
  "ops/data-source",
  "ops/compliance",
  "ops/art",
  "ops/content-calendar",
];
const LONG_RUN_HARNESS_PATHS = ["task_list.json", "progress.md"];
const RAW_EVIDENCE_FILE_PATTERN =
  /\/evidence\/[^"'\s]+\.(?:png|jpe?g|gif|webp|mp4|mov|m4v|avi|zip)$/i;
const REQUIRED_ARTIFACT_PATHS = [
  "ops/release/w4-02-rc-checklist.json",
  "ops/release/v1-launch-completion-audit.json",
  "ops/release/v1-launch-local-ready-slice.json",
  "ops/release/v1-launch-blocking-input-request-pack.json",
  "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
  "ops/release/v1-launch-review-window-currentness.json",
  "ops/release/w0-external-readiness-currentness.json",
  "ops/release/v1-launch-gui-tooling-currentness.json",
  "ops/release/v1-launch-gui-submission-integrity.json",
  "ops/release/v1-launch-w0-external-submission-integrity.json",
  "ops/release/v1-launch-ops-submission-integrity.json",
  "ops/release/v1-launch-ops-decision-draft-pack.json",
  "ops/release/v1-launch-ops-decision-submission-integrity.json",
  "ops/release/v1-launch-submission-readiness-index.json",
  "ops/release/v1-launch-closure-readiness-index.json",
  "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
  "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
];
const SAFETY_RULES = [
  {
    type: "raw_evidence_path",
    pattern:
      /ops\/playtest\/[^"'\s]+\/evidence\/[^"'\s]+\.(?:png|jpe?g|gif|webp|mp4|mov|m4v|avi|zip)\b/gi,
  },
  {
    type: "raw_evidence_path",
    pattern:
      /(?:^|["'\s])\/(?:Users|private|var|tmp)\/[^"'\s]+\.(?:png|jpe?g|gif|webp|mp4|mov|m4v|avi|json|csv|xlsx|zip)\b/gi,
  },
  {
    type: "raw_evidence_path",
    pattern: /file:\/\/[^"'\s]+/gi,
  },
  {
    type: "credential_leak",
    pattern:
      /(?:API[_-]?FOOTBALL[_-]?KEY|FOOTBALL[_-]?DATA[_-]?TOKEN|TOKEN|SECRET|SESSION_KEY|TENCENTCLOUD_SECRET_ID|TENCENTCLOUD_SECRET_KEY)\s*=\s*(?!<)[A-Za-z0-9_./+=:-]{6,}/gi,
  },
  {
    type: "private_identity",
    pattern: /\b(?:openid|unionid|session_key)\s*[:=]\s*(?!<)[A-Za-z0-9_-]{8,}/gi,
  },
  {
    type: "private_identity",
    pattern: /\b1[3-9][0-9]{9}\b/g,
  },
  {
    type: "official_or_gambling_wording",
    pattern: /FIFA|World Cup|投注|下注|博彩/g,
  },
];
const PLAYTEST_MARKDOWN_SAFETY_RULES = SAFETY_RULES.filter(
  (rule) => rule.type !== "official_or_gambling_wording",
);
const RELEASE_MARKDOWN_DOC_SAFETY_RULES = PLAYTEST_MARKDOWN_SAFETY_RULES;
const LONG_RUN_HARNESS_SAFETY_RULES = PLAYTEST_MARKDOWN_SAFETY_RULES;
const DATA_SOURCE_REPORT_SAFETY_RULES = PLAYTEST_MARKDOWN_SAFETY_RULES;
const CLIENT_RUNTIME_TYPESCRIPT_SAFETY_RULES = [
  ...SAFETY_RULES.filter((rule) => rule.type !== "credential_leak"),
  {
    type: "credential_leak",
    pattern:
      /(?:API[_-]?FOOTBALL[_-]?KEY|FOOTBALL[_-]?DATA[_-]?TOKEN|SECRET|SESSION_KEY|TENCENTCLOUD_SECRET_ID|TENCENTCLOUD_SECRET_KEY)\s*=\s*(?!<)[A-Za-z0-9_./+=:-]{6,}/gi,
  },
];
const CLOUDBASE_RUNTIME_JAVASCRIPT_SAFETY_RULES =
  CLIENT_RUNTIME_TYPESCRIPT_SAFETY_RULES;
const SHARED_PACKAGE_TYPESCRIPT_SAFETY_RULES =
  CLIENT_RUNTIME_TYPESCRIPT_SAFETY_RULES;
const TOOL_SUPPORT_RUNTIME_MJS_SAFETY_RULES =
  CLIENT_RUNTIME_TYPESCRIPT_SAFETY_RULES;
const POSTER_PREVIEW_HTML_SAFETY_RULES =
  CLIENT_RUNTIME_TYPESCRIPT_SAFETY_RULES;
const RELEASE_TOOLING_RUNTIME_MJS_SAFETY_RULES =
  CLIENT_RUNTIME_TYPESCRIPT_SAFETY_RULES;

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

async function listJsonFiles(repoRoot, relativeDir) {
  return listFilesByExtension(repoRoot, relativeDir, ".json");
}

async function listMarkdownFiles(repoRoot, relativeDir) {
  return listFilesByExtension(repoRoot, relativeDir, ".md");
}

async function listFilesByExtension(repoRoot, relativeDir, extension) {
  const absoluteDir = path.join(repoRoot, relativeDir);
  let entries = [];

  try {
    entries = await readdir(absoluteDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
  const files = [];

  for (const entry of entries) {
    const relativePath = path.posix.join(relativeDir, entry.name);

    if (entry.isDirectory()) {
      files.push(...(await listFilesByExtension(repoRoot, relativePath, extension)));
    } else if (entry.isFile() && entry.name.endsWith(extension)) {
      files.push(relativePath);
    }
  }

  return files;
}

async function listFilesByExtensions(repoRoot, relativeDir, extensions) {
  const nestedFiles = (
    await Promise.all(
      extensions.map((extension) =>
        listFilesByExtension(repoRoot, relativeDir, extension),
      ),
    )
  ).flat();

  return [...new Set(nestedFiles)].sort();
}

async function listRawEvidenceFiles(repoRoot, relativeDir) {
  const absoluteDir = path.join(repoRoot, relativeDir);
  let entries = [];

  try {
    entries = await readdir(absoluteDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }

  const files = [];

  for (const entry of entries) {
    const relativePath = path.posix.join(relativeDir, entry.name);

    if (entry.isDirectory()) {
      files.push(...(await listRawEvidenceFiles(repoRoot, relativePath)));
    } else if (
      entry.isFile() &&
      RAW_EVIDENCE_FILE_PATTERN.test(`/${relativePath}`)
    ) {
      files.push({
        path: relativePath,
        status: "fail",
        type: "raw_evidence_file",
      });
    }
  }

  return files;
}

async function listReleaseJsonArtifacts(repoRoot) {
  const nestedFiles = (
    await Promise.all(
      RELEASE_JSON_DIRS.map((relativeDir) => listJsonFiles(repoRoot, relativeDir)),
    )
  ).flat();

  return [...new Set(nestedFiles)]
    .filter((relativePath) => relativePath !== OUTPUT_PATH)
    .sort();
}

async function listDataSourceJsonArtifacts(repoRoot) {
  const nestedFiles = (
    await Promise.all(
      DATA_SOURCE_JSON_DIRS.map((relativeDir) => listJsonFiles(repoRoot, relativeDir)),
    )
  ).flat();

  return [...new Set(nestedFiles)].sort();
}

async function listLaunchSupportJsonArtifacts(repoRoot) {
  return listExistingPaths(repoRoot, LAUNCH_SUPPORT_JSON_PATHS);
}

async function listSourceConfigJsonArtifacts(repoRoot) {
  return listExistingPaths(repoRoot, SOURCE_CONFIG_JSON_PATHS);
}

async function listCocosProfileJsonArtifacts(repoRoot) {
  return listExistingPaths(repoRoot, COCOS_PROFILE_JSON_PATHS);
}

async function listCocosAssetJsonArtifacts(repoRoot) {
  return listFilesByExtensions(
    repoRoot,
    COCOS_ASSET_JSON_DIR,
    COCOS_ASSET_JSON_EXTENSIONS,
  );
}

async function listClientRuntimeTypeScriptArtifacts(repoRoot) {
  return listFilesByExtension(
    repoRoot,
    CLIENT_RUNTIME_TYPESCRIPT_DIR,
    CLIENT_RUNTIME_TYPESCRIPT_EXTENSION,
  );
}

async function listCloudBaseRuntimeJavaScriptArtifacts(repoRoot) {
  return listFilesByExtension(
    repoRoot,
    CLOUDBASE_RUNTIME_JAVASCRIPT_DIR,
    CLOUDBASE_RUNTIME_JAVASCRIPT_EXTENSION,
  );
}

async function listSharedPackageTypeScriptArtifacts(repoRoot) {
  return listFilesByExtension(
    repoRoot,
    SHARED_PACKAGE_TYPESCRIPT_DIR,
    SHARED_PACKAGE_TYPESCRIPT_EXTENSION,
  );
}

async function listToolSupportRuntimeMjsArtifacts(repoRoot) {
  const nestedFiles = (
    await Promise.all(
      TOOL_SUPPORT_RUNTIME_MJS_DIRS.map((relativeDir) =>
        listFilesByExtension(
          repoRoot,
          relativeDir,
          TOOL_SUPPORT_RUNTIME_MJS_EXTENSION,
        ),
      ),
    )
  ).flat();
  const explicitFiles = await listExistingPaths(
    repoRoot,
    TOOL_SUPPORT_RUNTIME_MJS_PATHS,
  );

  return [...new Set([...nestedFiles, ...explicitFiles])]
    .filter((relativePath) => !relativePath.endsWith(".test.mjs"))
    .sort();
}

async function listPosterPreviewHtmlArtifacts(repoRoot) {
  return listFilesByExtension(
    repoRoot,
    POSTER_PREVIEW_HTML_DIR,
    POSTER_PREVIEW_HTML_EXTENSION,
  );
}

async function listReleaseToolingRuntimeMjsArtifacts(repoRoot) {
  const files = await listFilesByExtension(
    repoRoot,
    RELEASE_TOOLING_RUNTIME_MJS_DIR,
    RELEASE_TOOLING_RUNTIME_MJS_EXTENSION,
  );

  return files
    .filter((relativePath) => !relativePath.endsWith(".test.mjs"))
    .sort();
}

async function listRawEvidenceArtifacts(repoRoot) {
  const files = (
    await Promise.all(
      RAW_EVIDENCE_FILE_ROOTS.map((relativeDir) =>
        listRawEvidenceFiles(repoRoot, relativeDir),
      ),
    )
  ).flat();

  return files.sort((a, b) => a.path.localeCompare(b.path));
}

async function listPlaytestMarkdownArtifacts(repoRoot) {
  const nestedFiles = (
    await Promise.all(
      PLAYTEST_MARKDOWN_DIRS.map((relativeDir) =>
        listMarkdownFiles(repoRoot, relativeDir),
      ),
    )
  ).flat();

  return [...new Set(nestedFiles)].sort();
}

async function listExistingPaths(repoRoot, relativePaths) {
  const existingPaths = await Promise.all(
    relativePaths.map(async (relativePath) => {
      try {
        await access(path.join(repoRoot, relativePath));
        return relativePath;
      } catch (error) {
        if (error.code === "ENOENT") {
          return null;
        }

        throw error;
      }
    }),
  );

  return existingPaths.filter(Boolean);
}

async function listReleaseMarkdownArtifacts(repoRoot) {
  const releaseDocFiles = (
    await Promise.all(
      RELEASE_MARKDOWN_DIRS.map((relativeDir) =>
        listMarkdownFiles(repoRoot, relativeDir),
      ),
    )
  ).flat();
  const supportDocFiles = (
    await Promise.all(
      SUPPORT_MARKDOWN_DIRS.map((relativeDir) =>
        listMarkdownFiles(repoRoot, relativeDir),
      ),
    )
  ).flat();
  const rootFiles = await listExistingPaths(repoRoot, ROOT_RELEASE_MARKDOWN_PATHS);

  return [...new Set([...rootFiles, ...supportDocFiles, ...releaseDocFiles])]
    .filter((relativePath) => !relativePath.includes("/archive/"))
    .sort();
}

function snippetFor(text, index, length) {
  const start = Math.max(0, index - 40);
  const end = Math.min(text.length, index + length + 40);

  return text.slice(start, end).replace(/\s+/g, " ").trim();
}

export function findSafetyViolations({
  artifactPath,
  text,
  rules = SAFETY_RULES,
  ignoreViolation,
}) {
  const violations = [];

  for (const rule of rules) {
    for (const match of text.matchAll(rule.pattern)) {
      const violation = {
        type: rule.type,
        artifactPath,
        match: match[0].trim(),
        snippet: snippetFor(text, match.index || 0, match[0].length),
      };

      if (
        ignoreViolation?.({
          rule,
          match,
          violation,
          text,
          artifactPath,
        }) === true
      ) {
        continue;
      }

      violations.push(violation);
    }
  }

  return violations;
}

function statementContextForIndex(text, index) {
  const statementStart = text.lastIndexOf("const ", index);
  const statementEnd = text.indexOf(";", index);

  if (statementStart === -1 || statementEnd === -1) {
    return "";
  }

  return text.slice(statementStart, statementEnd + 1);
}

function lineContextForIndex(text, index) {
  const lineStart = text.lastIndexOf("\n", index) + 1;
  const nextLineBreak = text.indexOf("\n", index);
  const lineEnd = nextLineBreak === -1 ? text.length : nextLineBreak;

  return text.slice(lineStart, lineEnd);
}

function isIntentionalSafetyRegexLiteralViolation({ rule, match, text }) {
  if (rule.type !== "official_or_gambling_wording") {
    return false;
  }

  const line = lineContextForIndex(text, match.index || 0);

  return /\/[^/\n]*(?:FIFA|World Cup|投注|下注|博彩)[^/\n]*\/[a-z]*[,;]?/.test(
    line,
  );
}

function isIntentionalForbiddenPatternViolation({ rule, match, text }) {
  if (rule.type !== "official_or_gambling_wording") {
    return false;
  }

  const context = statementContextForIndex(text, match.index || 0);

  return (
    /const\s+FORBIDDEN_[A-Z_]*PATTERN\s*=/.test(context) &&
    /\/[^/]+\/[a-z]*;?$/.test(context.trim())
  );
}

function isSafeCloudBaseRuntimeSourceReference({ rule, match }) {
  const value = match[0];

  if (
    rule.type === "private_identity" &&
    /\b(?:resolveOpenId|codeSession|readContextUnionId)\b/.test(value)
  ) {
    return true;
  }

  if (rule.type === "credential_leak" && /\bprocess\.env\b/.test(value)) {
    return true;
  }

  return false;
}

function ignoreCloudBaseRuntimeJavaScriptViolation(context) {
  return (
    isIntentionalForbiddenPatternViolation(context) ||
    isSafeCloudBaseRuntimeSourceReference(context)
  );
}

function isSafeToolSupportRuntimeSourceReference({ rule, match }) {
  const value = match[0];

  if (
    rule.type === "raw_evidence_path" &&
    value.includes("file://${process.argv[1]}")
  ) {
    return true;
  }

  if (
    rule.type === "credential_leak" &&
    /\b(?:apiFootballKey|footballDataToken)\s*=\s*read[A-Za-z]+/.test(value)
  ) {
    return true;
  }

  return false;
}

function ignoreToolSupportRuntimeMjsViolation(context) {
  return (
    isIntentionalForbiddenPatternViolation(context) ||
    isIntentionalSafetyRegexLiteralViolation(context) ||
    isSafeToolSupportRuntimeSourceReference(context)
  );
}

function ignoreReleaseToolingRuntimeMjsViolation(context) {
  return (
    isIntentionalForbiddenPatternViolation(context) ||
    isIntentionalSafetyRegexLiteralViolation(context) ||
    isSafeToolSupportRuntimeSourceReference(context)
  );
}

function countByType(violations, type) {
  return violations.filter((violation) => violation.type === type).length;
}

async function scanArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanMarkdownArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: PLAYTEST_MARKDOWN_SAFETY_RULES,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanReleaseMarkdownArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: RELEASE_MARKDOWN_DOC_SAFETY_RULES,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanLongRunHarnessArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: LONG_RUN_HARNESS_SAFETY_RULES,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanDataSourceArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: DATA_SOURCE_REPORT_SAFETY_RULES,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanLaunchSupportJsonArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanSourceConfigJsonArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanCocosProfileJsonArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanCocosAssetJsonArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanClientRuntimeTypeScriptArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: CLIENT_RUNTIME_TYPESCRIPT_SAFETY_RULES,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanCloudBaseRuntimeJavaScriptArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: CLOUDBASE_RUNTIME_JAVASCRIPT_SAFETY_RULES,
    ignoreViolation: ignoreCloudBaseRuntimeJavaScriptViolation,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanSharedPackageTypeScriptArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: SHARED_PACKAGE_TYPESCRIPT_SAFETY_RULES,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanToolSupportRuntimeMjsArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: TOOL_SUPPORT_RUNTIME_MJS_SAFETY_RULES,
    ignoreViolation: ignoreToolSupportRuntimeMjsViolation,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanPosterPreviewHtmlArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: POSTER_PREVIEW_HTML_SAFETY_RULES,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

async function scanReleaseToolingRuntimeMjsArtifact(repoRoot, relativePath) {
  const text = await readFile(path.join(repoRoot, relativePath), "utf8");
  const violations = findSafetyViolations({
    artifactPath: relativePath,
    text,
    rules: RELEASE_TOOLING_RUNTIME_MJS_SAFETY_RULES,
    ignoreViolation: ignoreReleaseToolingRuntimeMjsViolation,
  });

  return {
    path: relativePath,
    status: violations.length === 0 ? "pass" : "fail",
    byteLength: Buffer.byteLength(text, "utf8"),
    violationCount: violations.length,
    violationTypes: [...new Set(violations.map((violation) => violation.type))].sort(),
    violations,
  };
}

export async function buildV1LaunchReleaseSafetyScan({
  repoRoot = repoRootDefault,
} = {}) {
  const artifactPaths = await listReleaseJsonArtifacts(repoRoot);
  const scannedArtifacts = await Promise.all(
    artifactPaths.map((artifactPath) => scanArtifact(repoRoot, artifactPath)),
  );
  const markdownArtifactPaths = await listPlaytestMarkdownArtifacts(repoRoot);
  const scannedMarkdownArtifacts = await Promise.all(
    markdownArtifactPaths.map((artifactPath) =>
      scanMarkdownArtifact(repoRoot, artifactPath),
    ),
  );
  const releaseMarkdownArtifactPaths = await listReleaseMarkdownArtifacts(repoRoot);
  const scannedReleaseMarkdownArtifacts = await Promise.all(
    releaseMarkdownArtifactPaths.map((artifactPath) =>
      scanReleaseMarkdownArtifact(repoRoot, artifactPath),
    ),
  );
  const scannedHarnessArtifacts = await Promise.all(
    LONG_RUN_HARNESS_PATHS.map((artifactPath) =>
      scanLongRunHarnessArtifact(repoRoot, artifactPath),
    ),
  );
  const dataSourceArtifactPaths = await listDataSourceJsonArtifacts(repoRoot);
  const scannedDataSourceArtifacts = await Promise.all(
    dataSourceArtifactPaths.map((artifactPath) =>
      scanDataSourceArtifact(repoRoot, artifactPath),
    ),
  );
  const launchSupportJsonArtifactPaths =
    await listLaunchSupportJsonArtifacts(repoRoot);
  const scannedLaunchSupportJsonArtifacts = await Promise.all(
    launchSupportJsonArtifactPaths.map((artifactPath) =>
      scanLaunchSupportJsonArtifact(repoRoot, artifactPath),
    ),
  );
  const sourceConfigJsonArtifactPaths =
    await listSourceConfigJsonArtifacts(repoRoot);
  const scannedSourceConfigJsonArtifacts = await Promise.all(
    sourceConfigJsonArtifactPaths.map((artifactPath) =>
      scanSourceConfigJsonArtifact(repoRoot, artifactPath),
    ),
  );
  const cocosProfileJsonArtifactPaths =
    await listCocosProfileJsonArtifacts(repoRoot);
  const scannedCocosProfileJsonArtifacts = await Promise.all(
    cocosProfileJsonArtifactPaths.map((artifactPath) =>
      scanCocosProfileJsonArtifact(repoRoot, artifactPath),
    ),
  );
  const cocosAssetJsonArtifactPaths = await listCocosAssetJsonArtifacts(repoRoot);
  const scannedCocosAssetJsonArtifacts = await Promise.all(
    cocosAssetJsonArtifactPaths.map((artifactPath) =>
      scanCocosAssetJsonArtifact(repoRoot, artifactPath),
    ),
  );
  const clientRuntimeTypeScriptArtifactPaths =
    await listClientRuntimeTypeScriptArtifacts(repoRoot);
  const scannedClientRuntimeTypeScriptArtifacts = await Promise.all(
    clientRuntimeTypeScriptArtifactPaths.map((artifactPath) =>
      scanClientRuntimeTypeScriptArtifact(repoRoot, artifactPath),
    ),
  );
  const cloudBaseRuntimeJavaScriptArtifactPaths =
    await listCloudBaseRuntimeJavaScriptArtifacts(repoRoot);
  const scannedCloudBaseRuntimeJavaScriptArtifacts = await Promise.all(
    cloudBaseRuntimeJavaScriptArtifactPaths.map((artifactPath) =>
      scanCloudBaseRuntimeJavaScriptArtifact(repoRoot, artifactPath),
    ),
  );
  const sharedPackageTypeScriptArtifactPaths =
    await listSharedPackageTypeScriptArtifacts(repoRoot);
  const scannedSharedPackageTypeScriptArtifacts = await Promise.all(
    sharedPackageTypeScriptArtifactPaths.map((artifactPath) =>
      scanSharedPackageTypeScriptArtifact(repoRoot, artifactPath),
    ),
  );
  const toolSupportRuntimeMjsArtifactPaths =
    await listToolSupportRuntimeMjsArtifacts(repoRoot);
  const scannedToolSupportRuntimeMjsArtifacts = await Promise.all(
    toolSupportRuntimeMjsArtifactPaths.map((artifactPath) =>
      scanToolSupportRuntimeMjsArtifact(repoRoot, artifactPath),
    ),
  );
  const posterPreviewHtmlArtifactPaths =
    await listPosterPreviewHtmlArtifacts(repoRoot);
  const scannedPosterPreviewHtmlArtifacts = await Promise.all(
    posterPreviewHtmlArtifactPaths.map((artifactPath) =>
      scanPosterPreviewHtmlArtifact(repoRoot, artifactPath),
    ),
  );
  const releaseToolingRuntimeMjsArtifactPaths =
    await listReleaseToolingRuntimeMjsArtifacts(repoRoot);
  const scannedReleaseToolingRuntimeMjsArtifacts = await Promise.all(
    releaseToolingRuntimeMjsArtifactPaths.map((artifactPath) =>
      scanReleaseToolingRuntimeMjsArtifact(repoRoot, artifactPath),
    ),
  );
  const rawEvidenceFiles = await listRawEvidenceArtifacts(repoRoot);
  const rawEvidenceFileViolations = rawEvidenceFiles.map((file) => ({
    type: "raw_evidence_file",
    artifactPath: file.path,
    match: file.path,
    snippet: "raw evidence file committed under ops/playtest/**/evidence/",
  }));
  const violations = [
    ...scannedArtifacts.flatMap((artifact) => artifact.violations),
    ...scannedMarkdownArtifacts.flatMap((artifact) => artifact.violations),
    ...scannedReleaseMarkdownArtifacts.flatMap((artifact) => artifact.violations),
    ...scannedHarnessArtifacts.flatMap((artifact) => artifact.violations),
    ...scannedDataSourceArtifacts.flatMap((artifact) => artifact.violations),
    ...scannedLaunchSupportJsonArtifacts.flatMap((artifact) => artifact.violations),
    ...scannedSourceConfigJsonArtifacts.flatMap((artifact) => artifact.violations),
    ...scannedCocosProfileJsonArtifacts.flatMap((artifact) => artifact.violations),
    ...scannedCocosAssetJsonArtifacts.flatMap((artifact) => artifact.violations),
    ...scannedClientRuntimeTypeScriptArtifacts.flatMap(
      (artifact) => artifact.violations,
    ),
    ...scannedCloudBaseRuntimeJavaScriptArtifacts.flatMap(
      (artifact) => artifact.violations,
    ),
    ...scannedSharedPackageTypeScriptArtifacts.flatMap(
      (artifact) => artifact.violations,
    ),
    ...scannedToolSupportRuntimeMjsArtifacts.flatMap(
      (artifact) => artifact.violations,
    ),
    ...scannedPosterPreviewHtmlArtifacts.flatMap(
      (artifact) => artifact.violations,
    ),
    ...scannedReleaseToolingRuntimeMjsArtifacts.flatMap(
      (artifact) => artifact.violations,
    ),
    ...rawEvidenceFileViolations,
  ];
  const markdownViolations = scannedMarkdownArtifacts.flatMap(
    (artifact) => artifact.violations,
  );
  const releaseMarkdownViolations = scannedReleaseMarkdownArtifacts.flatMap(
    (artifact) => artifact.violations,
  );
  const harnessViolations = scannedHarnessArtifacts.flatMap(
    (artifact) => artifact.violations,
  );
  const dataSourceViolations = scannedDataSourceArtifacts.flatMap(
    (artifact) => artifact.violations,
  );
  const launchSupportJsonViolations = scannedLaunchSupportJsonArtifacts.flatMap(
    (artifact) => artifact.violations,
  );
  const sourceConfigJsonViolations = scannedSourceConfigJsonArtifacts.flatMap(
    (artifact) => artifact.violations,
  );
  const cocosProfileJsonViolations = scannedCocosProfileJsonArtifacts.flatMap(
    (artifact) => artifact.violations,
  );
  const cocosAssetJsonViolations = scannedCocosAssetJsonArtifacts.flatMap(
    (artifact) => artifact.violations,
  );
  const clientRuntimeTypeScriptViolations =
    scannedClientRuntimeTypeScriptArtifacts.flatMap(
      (artifact) => artifact.violations,
    );
  const cloudBaseRuntimeJavaScriptViolations =
    scannedCloudBaseRuntimeJavaScriptArtifacts.flatMap(
      (artifact) => artifact.violations,
    );
  const sharedPackageTypeScriptViolations =
    scannedSharedPackageTypeScriptArtifacts.flatMap(
      (artifact) => artifact.violations,
    );
  const toolSupportRuntimeMjsViolations =
    scannedToolSupportRuntimeMjsArtifacts.flatMap(
      (artifact) => artifact.violations,
    );
  const posterPreviewHtmlViolations = scannedPosterPreviewHtmlArtifacts.flatMap(
    (artifact) => artifact.violations,
  );
  const releaseToolingRuntimeMjsViolations =
    scannedReleaseToolingRuntimeMjsArtifacts.flatMap(
      (artifact) => artifact.violations,
    );
  const missingRequiredArtifacts = REQUIRED_ARTIFACT_PATHS.filter(
    (requiredPath) => !artifactPaths.includes(requiredPath),
  );
  const releaseAudit = await readJson(
    repoRoot,
    "ops/release/v1-launch-completion-audit.json",
  );

  return {
    version: "v1-launch-release-safety-scan-20260520",
    project: "夏日足球杯",
    releaseDate: "2026-06-11",
    generatedAt: "2026-05-20T16:00:00.000+08:00",
    status:
      violations.length === 0 && missingRequiredArtifacts.length === 0
      ? "pass"
      : "fail",
    policy: {
      redactedAuditOnly: true,
      scansJsonArtifactsOnly: false,
      scansRawEvidenceFiles: true,
      scansPlaytestMarkdown: true,
      scansReleaseMarkdownDocs: true,
      scansLongRunHarness: true,
      scansDataSourceReports: true,
      scansLaunchSupportJson: true,
      scansSourceConfigJson: true,
      scansCocosProfileJson: true,
      scansCocosAssetJson: true,
      scansClientRuntimeTypeScript: true,
      scansCloudBaseRuntimeJavaScript: true,
      scansSharedPackageTypeScript: true,
      scansToolSupportRuntimeMjs: true,
      scansPosterPreviewHtml: true,
      scansReleaseToolingRuntimeMjs: true,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      rawEvidenceCommitted: rawEvidenceFiles.length > 0,
      sourceOfTruth: "ops/release/v1-launch-completion-audit.json",
    },
    generatedFrom: [
      "ops/release/v1-launch-completion-audit.json",
      "ops/release/*.json",
      "ops/playtest/m17-gray-rollout/*.json",
      "ops/playtest/**/evidence/*",
      "ops/playtest/**/*.md",
      "client/build-matrix/*.json",
      "cloudbase/database/*.json",
      "cloudbase/functions/config/*.json",
      "tools/poster-preview/*.json",
      "tools/seed/*.json",
      "client/package.json",
      "client/tsconfig.json",
      "client/settings/v2/packages/*.json",
      "packages/shared/package.json",
      "packages/shared/tsconfig.json",
      "client/.creator/*.json",
      "client/profiles/v2/**/*.json",
      "client/assets/**/*.meta",
      "client/assets/**/*.scene",
      "client/assets/**/*.prefab",
      "client/assets/**/*.fire",
      "client/assets/scripts/**/*.ts",
      "cloudbase/functions/**/*.js",
      "packages/shared/src/**/*.ts",
      "tools/seed/*.mjs",
      "tools/poster-preview/*.mjs",
      "tools/loadtest/*.mjs",
      "tools/test/mvp-regression.mjs",
      "tools/poster-preview/*.html",
      "tools/release/*.mjs",
      "AGENTS.md",
      "README.md",
      "client/**/*.md",
      "cloudbase/**/*.md",
      "packages/**/*.md",
      "tools/**/*.md",
      "docs/**/*.md",
      "ops/data-source/**/*.md",
      "ops/compliance/**/*.md",
      "ops/art/**/*.md",
      "ops/content-calendar/**/*.md",
      "task_list.json",
      "progress.md",
      "ops/data-source/**/*.json",
    ],
    sourceCompletionAudit: {
      version: releaseAudit.version,
      status: releaseAudit.status,
      canMarkGoalComplete: releaseAudit.canMarkGoalComplete,
      canEnterProductionRc: releaseAudit.canEnterProductionRc,
      canExpandFullGray: releaseAudit.canExpandFullGray,
      blockingRequirementIds: releaseAudit.blockingRequirementIds || [],
    },
    summary: {
      scannedArtifactCount: scannedArtifacts.length,
      requiredArtifactCount: REQUIRED_ARTIFACT_PATHS.length,
      missingRequiredArtifactCount: missingRequiredArtifacts.length,
      violationCount: violations.length,
      rawEvidencePathMatches: countByType(violations, "raw_evidence_path"),
      credentialLeakMatches: countByType(violations, "credential_leak"),
      privateIdentityMatches: countByType(violations, "private_identity"),
      officialOrGamblingMatches: countByType(
        violations,
        "official_or_gambling_wording",
      ),
      rawEvidenceFileCount: rawEvidenceFiles.length,
      scannedLaunchSupportJsonArtifactCount:
        scannedLaunchSupportJsonArtifacts.length,
      launchSupportJsonViolationCount: launchSupportJsonViolations.length,
      scannedSourceConfigJsonArtifactCount:
        scannedSourceConfigJsonArtifacts.length,
      sourceConfigJsonViolationCount: sourceConfigJsonViolations.length,
      scannedCocosProfileJsonArtifactCount:
        scannedCocosProfileJsonArtifacts.length,
      cocosProfileJsonViolationCount: cocosProfileJsonViolations.length,
      scannedCocosAssetJsonArtifactCount: scannedCocosAssetJsonArtifacts.length,
      cocosAssetJsonViolationCount: cocosAssetJsonViolations.length,
      scannedClientRuntimeTypeScriptArtifactCount:
        scannedClientRuntimeTypeScriptArtifacts.length,
      clientRuntimeTypeScriptViolationCount:
        clientRuntimeTypeScriptViolations.length,
      scannedCloudBaseRuntimeJavaScriptArtifactCount:
        scannedCloudBaseRuntimeJavaScriptArtifacts.length,
      cloudBaseRuntimeJavaScriptViolationCount:
        cloudBaseRuntimeJavaScriptViolations.length,
      scannedSharedPackageTypeScriptArtifactCount:
        scannedSharedPackageTypeScriptArtifacts.length,
      sharedPackageTypeScriptViolationCount:
        sharedPackageTypeScriptViolations.length,
      scannedToolSupportRuntimeMjsArtifactCount:
        scannedToolSupportRuntimeMjsArtifacts.length,
      toolSupportRuntimeMjsViolationCount:
        toolSupportRuntimeMjsViolations.length,
      scannedPosterPreviewHtmlArtifactCount:
        scannedPosterPreviewHtmlArtifacts.length,
      posterPreviewHtmlViolationCount: posterPreviewHtmlViolations.length,
      scannedReleaseToolingRuntimeMjsArtifactCount:
        scannedReleaseToolingRuntimeMjsArtifacts.length,
      releaseToolingRuntimeMjsViolationCount:
        releaseToolingRuntimeMjsViolations.length,
      scannedMarkdownArtifactCount: scannedMarkdownArtifacts.length,
      markdownViolationCount: markdownViolations.length,
      scannedReleaseMarkdownArtifactCount: scannedReleaseMarkdownArtifacts.length,
      docMarkdownViolationCount: releaseMarkdownViolations.length,
      scannedHarnessArtifactCount: scannedHarnessArtifacts.length,
      harnessViolationCount: harnessViolations.length,
      scannedDataSourceArtifactCount: scannedDataSourceArtifacts.length,
      dataSourceViolationCount: dataSourceViolations.length,
      stillNoGo: true,
    },
    requiredArtifactPaths: REQUIRED_ARTIFACT_PATHS,
    missingRequiredArtifacts,
    scannedArtifacts,
    scannedLaunchSupportJsonArtifacts,
    scannedSourceConfigJsonArtifacts,
    scannedCocosProfileJsonArtifacts,
    scannedCocosAssetJsonArtifacts,
    scannedClientRuntimeTypeScriptArtifacts,
    scannedCloudBaseRuntimeJavaScriptArtifacts,
    scannedSharedPackageTypeScriptArtifacts,
    scannedToolSupportRuntimeMjsArtifacts,
    scannedPosterPreviewHtmlArtifacts,
    scannedReleaseToolingRuntimeMjsArtifacts,
    scannedMarkdownArtifacts,
    scannedReleaseMarkdownArtifacts,
    scannedHarnessArtifacts,
    scannedDataSourceArtifacts,
    rawEvidenceFiles,
    violations,
    nextCommands: [
      "node tools/release/v1-launch-release-safety-scan.mjs --print",
      "node tools/release/v1-launch-release-safety-scan.test.mjs",
      "node tools/test/mvp-regression.mjs",
    ],
  };
}

export async function writeV1LaunchReleaseSafetyScan({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
} = {}) {
  const scan = await buildV1LaunchReleaseSafetyScan({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(scan, null, 2)}\n`);

  return scan;
}

async function main() {
  const shouldPrint = process.argv.includes("--print");
  const scan = await writeV1LaunchReleaseSafetyScan();

  if (shouldPrint) {
    process.stdout.write(`${JSON.stringify(scan, null, 2)}\n`);
  } else {
    process.stdout.write(`${scan.status}\n`);
  }

  if (scan.status !== "pass") {
    process.exitCode = 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
