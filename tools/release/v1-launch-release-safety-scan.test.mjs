import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchReleaseSafetyScan,
  findSafetyViolations,
} from "./v1-launch-release-safety-scan.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const scanPath = path.join(
  repoRoot,
  "ops/release/v1-launch-release-safety-scan.json",
);
const scriptPath = path.join(__dirname, "v1-launch-release-safety-scan.mjs");
const execFileAsync = promisify(execFile);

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
const REQUIRED_LAUNCH_SUPPORT_JSON_PATHS = [
  "client/build-matrix/w4-01-build-matrix.json",
  "cloudbase/database/m05-indexes.json",
  "cloudbase/functions/config/client-config-presets.json",
  "tools/poster-preview/poster-templates.json",
  "tools/seed/m07-source-fixtures.json",
  "tools/seed/mock-matches.json",
];
const REQUIRED_SOURCE_CONFIG_JSON_PATHS = [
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
const REQUIRED_COCOS_PROFILE_JSON_PATHS = [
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
const REQUIRED_COCOS_ASSET_JSON_PATHS = [
  "client/assets/scenes.meta",
  "client/assets/scenes/Main.scene",
  "client/assets/scenes/Main.scene.meta",
  "client/assets/scripts.meta",
  "client/assets/scripts/app/AppBootstrap.ts.meta",
  "client/assets/scripts/features/social/PosterRuntimeFlow.ts.meta",
  "client/assets/scripts/features/subscribe.meta",
  "client/assets/scripts/ui/GameUiState.ts.meta",
];
const REQUIRED_CLIENT_RUNTIME_TS_PATHS = [
  "client/assets/scripts/app/AppBootstrap.ts",
  "client/assets/scripts/features/onboarding/OnboardingPresenter.ts",
  "client/assets/scripts/features/settlement/SettlementClaimViewModel.ts",
  "client/assets/scripts/features/social/PosterRuntimeFlow.ts",
  "client/assets/scripts/features/subscribe/SettlementReminderSubscribeFlow.ts",
  "client/assets/scripts/ui/GameUiTheme.ts",
];
const REQUIRED_CLOUDBASE_RUNTIME_JS_PATHS = [
  "cloudbase/functions/_shared/store.js",
  "cloudbase/functions/ad/index.js",
  "cloudbase/functions/admin/index.js",
  "cloudbase/functions/auth/index.js",
  "cloudbase/functions/leaderboard/index.js",
  "cloudbase/functions/match/mock-store.js",
  "cloudbase/functions/poster/index.js",
  "cloudbase/functions/settlement/index.js",
  "cloudbase/functions/telemetry/index.js",
];
const REQUIRED_SHARED_PACKAGE_TS_PATHS = [
  "packages/shared/src/index.ts",
  "packages/shared/src/constants/errors.ts",
  "packages/shared/src/rules/prediction-settlement.ts",
  "packages/shared/src/rules/rewards.ts",
  "packages/shared/src/schemas/submit-prediction.ts",
  "packages/shared/src/types/match.ts",
  "packages/shared/src/types/player.ts",
  "packages/shared/src/types/settlement.ts",
];
const REQUIRED_TOOL_SUPPORT_RUNTIME_MJS_PATHS = [
  "tools/loadtest/m16-settlement-loadtest.mjs",
  "tools/poster-preview/poster-preview.mjs",
  "tools/seed/w0-01-cloudbase-live-smoke-preflight.mjs",
  "tools/seed/w0-01-cloudbase-live-smoke-suite.mjs",
  "tools/seed/w0-02-live-sample.mjs",
  "tools/test/mvp-regression.mjs",
];
const REQUIRED_POSTER_PREVIEW_HTML_PATHS = [
  "tools/poster-preview/poster-preview.html",
];
const REQUIRED_RELEASE_TOOLING_RUNTIME_MJS_PATHS = [
  "tools/release/v1-launch-release-safety-scan.mjs",
  "tools/release/v1-launch-completion-audit.mjs",
  "tools/release/w4-02-owner-handoff.mjs",
  "tools/release/w4-02-review-snapshot.mjs",
  "tools/release/w0-01-live-smoke-report-intake.mjs",
  "tools/release/w0-02-live-sample-report-intake.mjs",
  "tools/release/w4-02-release-decision-guard.mjs",
  "tools/release/v1-launch-owner-command-integrity.mjs",
];
const REQUIRED_RELEASE_MARKDOWN_DOC_PATHS = [
  "AGENTS.md",
  "README.md",
  "client/README.md",
  "cloudbase/README.md",
  "cloudbase/database/collections.md",
  "cloudbase/functions/README.md",
  "cloudbase/functions/admin/README.md",
  "cloudbase/functions/auth/README.md",
  "cloudbase/functions/match/README.md",
  "cloudbase/functions/player/README.md",
  "cloudbase/functions/prediction/README.md",
  "cloudbase/functions/settlement/README.md",
  "docs/2026-football-mini-game-dual-track-plan.md",
  "docs/api/README.md",
  "docs/api/admin-tools.md",
  "docs/api/cloud-functions.md",
  "docs/architecture/README.md",
  "docs/architecture/client-app.md",
  "docs/architecture/database.md",
  "docs/architecture/domain-model.md",
  "docs/architecture/settlement.md",
  "docs/architecture/telemetry.md",
  "docs/decisions/0001-project-structure.md",
  "docs/decisions/0002-cloud-function-routing.md",
  "docs/decisions/0003-prediction-duplicate-submit.md",
  "docs/decisions/0004-client-route-integration.md",
  "docs/decisions/0005-payment-pass-disabled-by-default.md",
  "docs/decisions/0006-official-project-name.md",
  "docs/decisions/0007-data-source-and-settlement-policy.md",
  "docs/plans/mvp-completion-plan.md",
  "docs/plans/mvp-test-plan.md",
  "docs/plans/stage-1-acceptance.md",
  "docs/plans/v1-launch-product-plan.md",
  "docs/product/README.md",
  "docs/product/art-scope.md",
  "docs/product/onboarding-flow.md",
  "docs/product/player-growth.md",
  "docs/product/prediction-flow.md",
  "docs/product/prediction-rules.md",
  "docs/product/social-v1.md",
  "docs/project-progress-board.md",
  "docs/subagent-dispatch-quickstart.md",
  "ops/art/asset-list-v1.md",
  "ops/art/outsourcing-quote-sheet.md",
  "ops/art/style-brief.md",
  "ops/compliance/README.md",
  "ops/content-calendar/2026-05-02-to-2026-05-13.md",
  "ops/content-calendar/2026-05-14-to-2026-05-31-m17-gray.md",
  "ops/data-source/README.md",
  "packages/shared/README.md",
  "tools/loadtest/README.md",
  "tools/seed/README.md",
];
const EXPECTED_RELEASE_MARKDOWN_DOC_COUNT = 52;
const EXPECTED_LAUNCH_SUPPORT_JSON_COUNT = 6;
const EXPECTED_SOURCE_CONFIG_JSON_COUNT = 11;
const EXPECTED_COCOS_PROFILE_JSON_COUNT = 10;
const EXPECTED_COCOS_ASSET_JSON_COUNT = 81;
const EXPECTED_CLIENT_RUNTIME_TS_COUNT = 62;
const EXPECTED_CLOUDBASE_RUNTIME_JS_COUNT = 18;
const EXPECTED_SHARED_PACKAGE_TS_COUNT = 29;
const EXPECTED_TOOL_SUPPORT_RUNTIME_MJS_COUNT = 6;
const EXPECTED_POSTER_PREVIEW_HTML_COUNT = 1;
const EXPECTED_RELEASE_TOOLING_RUNTIME_MJS_COUNT = 48;

async function writeJson(root, relativePath, value) {
  const absolutePath = path.join(root, relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(value, null, 2)}\n`);
}

async function writeRequiredArtifactSet(root) {
  for (const requiredPath of REQUIRED_ARTIFACT_PATHS) {
    await writeJson(
      root,
      requiredPath,
      requiredPath === "ops/release/v1-launch-completion-audit.json"
        ? {
            version: "v1-launch-completion-audit-test",
            status: "not_complete",
            canMarkGoalComplete: false,
            canEnterProductionRc: false,
            canExpandFullGray: false,
            blockingRequirementIds: [],
          }
        : { version: "test-artifact" },
    );
  }
  await writeJson(root, "task_list.json", {
    goal: "test",
    tasks: [],
  });
  await writeFile(path.join(root, "progress.md"), "# Progress\n");
}

async function main() {
  const scan = await buildV1LaunchReleaseSafetyScan({ repoRoot });
  const persisted = JSON.parse(await readFile(scanPath, "utf8"));

  assert.deepEqual(persisted, scan);
  assert.equal(scan.version, "v1-launch-release-safety-scan-20260520");
  assert.equal(scan.project, "夏日足球杯");
  assert.equal(scan.releaseDate, "2026-06-11");
  assert.equal(scan.generatedAt, "2026-05-20T16:00:00.000+08:00");
  assert.equal(scan.status, "pass");
  assert.equal(scan.policy.redactedAuditOnly, true);
  assert.equal(scan.policy.generatedReportsAreNotEvidence, true);
  assert.equal(scan.policy.doesNotCloseRequirements, true);
  assert.equal(scan.policy.rawEvidenceCommitted, false);
  assert.equal(scan.policy.scansJsonArtifactsOnly, false);
  assert.equal(scan.policy.scansRawEvidenceFiles, true);
  assert.equal(scan.policy.scansPlaytestMarkdown, true);
  assert.equal(scan.policy.scansReleaseMarkdownDocs, true);
  assert.equal(scan.policy.scansLongRunHarness, true);
  assert.equal(scan.policy.scansDataSourceReports, true);
  assert.equal(scan.policy.scansSourceConfigJson, true);
  assert.equal(scan.policy.scansCocosProfileJson, true);
  assert.equal(scan.policy.scansCocosAssetJson, true);
  assert.equal(scan.policy.scansClientRuntimeTypeScript, true);
  assert.equal(scan.policy.scansCloudBaseRuntimeJavaScript, true);
  assert.equal(scan.policy.scansSharedPackageTypeScript, true);
  assert.equal(scan.policy.scansToolSupportRuntimeMjs, true);
  assert.equal(scan.policy.scansPosterPreviewHtml, true);
  assert.equal(scan.policy.scansReleaseToolingRuntimeMjs, true);
  assert.equal(
    scan.requiredArtifactPaths.includes(
      "ops/release/v1-launch-blocking-input-request-pack.json",
    ),
    true,
  );
  assert.equal(
    scan.requiredArtifactPaths.includes(
      "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
    ),
    true,
  );
  assert.equal(
    scan.requiredArtifactPaths.includes(
      "ops/release/v1-launch-review-window-currentness.json",
    ),
    true,
  );
  assert.equal(
    scan.requiredArtifactPaths.includes(
      "ops/release/w0-external-readiness-currentness.json",
    ),
    true,
  );
  assert.equal(
    scan.requiredArtifactPaths.includes(
      "ops/release/v1-launch-gui-tooling-currentness.json",
    ),
    true,
  );
  assert.equal(scan.summary.violationCount, 0);
  assert.equal(scan.summary.rawEvidencePathMatches, 0);
  assert.equal(scan.summary.credentialLeakMatches, 0);
  assert.equal(scan.summary.privateIdentityMatches, 0);
  assert.equal(scan.summary.officialOrGamblingMatches, 0);
  assert.equal(scan.summary.rawEvidenceFileCount, 0);
  assert.equal(scan.summary.launchSupportJsonViolationCount, 0);
  assert.equal(
    scan.summary.scannedLaunchSupportJsonArtifactCount,
    EXPECTED_LAUNCH_SUPPORT_JSON_COUNT,
    "release safety scan should expose the launch-support JSON sweep count",
  );
  assert.equal(
    REQUIRED_LAUNCH_SUPPORT_JSON_PATHS.length,
    EXPECTED_LAUNCH_SUPPORT_JSON_COUNT,
    "required launch-support JSON fixture list should match the expected scan count",
  );
  assert.equal(scan.summary.sourceConfigJsonViolationCount, 0);
  assert.equal(
    scan.summary.scannedSourceConfigJsonArtifactCount,
    EXPECTED_SOURCE_CONFIG_JSON_COUNT,
    "release safety scan should expose the source config JSON sweep count",
  );
  assert.equal(
    REQUIRED_SOURCE_CONFIG_JSON_PATHS.length,
    EXPECTED_SOURCE_CONFIG_JSON_COUNT,
    "required source config JSON fixture list should match the expected scan count",
  );
  assert.equal(scan.summary.cocosProfileJsonViolationCount, 0);
  assert.equal(
    scan.summary.scannedCocosProfileJsonArtifactCount,
    EXPECTED_COCOS_PROFILE_JSON_COUNT,
    "release safety scan should expose the Cocos profile JSON sweep count",
  );
  assert.equal(
    REQUIRED_COCOS_PROFILE_JSON_PATHS.length,
    EXPECTED_COCOS_PROFILE_JSON_COUNT,
    "required Cocos profile JSON fixture list should match the expected scan count",
  );
  assert.equal(scan.summary.cocosAssetJsonViolationCount, 0);
  assert.equal(
    scan.summary.scannedCocosAssetJsonArtifactCount,
    EXPECTED_COCOS_ASSET_JSON_COUNT,
    "release safety scan should expose the Cocos asset JSON sweep count",
  );
  assert.equal(scan.summary.clientRuntimeTypeScriptViolationCount, 0);
  assert.equal(
    scan.summary.scannedClientRuntimeTypeScriptArtifactCount,
    EXPECTED_CLIENT_RUNTIME_TS_COUNT,
    "release safety scan should expose the client runtime TypeScript sweep count",
  );
  assert.equal(scan.summary.cloudBaseRuntimeJavaScriptViolationCount, 0);
  assert.equal(
    scan.summary.scannedCloudBaseRuntimeJavaScriptArtifactCount,
    EXPECTED_CLOUDBASE_RUNTIME_JS_COUNT,
    "release safety scan should expose the CloudBase runtime JavaScript sweep count",
  );
  assert.equal(scan.summary.sharedPackageTypeScriptViolationCount, 0);
  assert.equal(
    scan.summary.scannedSharedPackageTypeScriptArtifactCount,
    EXPECTED_SHARED_PACKAGE_TS_COUNT,
    "release safety scan should expose the shared package TypeScript sweep count",
  );
  assert.equal(scan.summary.toolSupportRuntimeMjsViolationCount, 0);
  assert.equal(
    scan.summary.scannedToolSupportRuntimeMjsArtifactCount,
    EXPECTED_TOOL_SUPPORT_RUNTIME_MJS_COUNT,
    "release safety scan should expose the tool-support runtime MJS sweep count",
  );
  assert.equal(scan.summary.posterPreviewHtmlViolationCount, 0);
  assert.equal(
    scan.summary.scannedPosterPreviewHtmlArtifactCount,
    EXPECTED_POSTER_PREVIEW_HTML_COUNT,
    "release safety scan should expose the poster preview HTML sweep count",
  );
  assert.equal(scan.summary.releaseToolingRuntimeMjsViolationCount, 0);
  assert.equal(
    scan.summary.scannedReleaseToolingRuntimeMjsArtifactCount,
    EXPECTED_RELEASE_TOOLING_RUNTIME_MJS_COUNT,
    "release safety scan should expose the release tooling runtime MJS sweep count",
  );
  assert.equal(scan.summary.markdownViolationCount, 0);
  assert.equal(scan.summary.scannedMarkdownArtifactCount >= 1, true);
  assert.equal(scan.summary.docMarkdownViolationCount, 0);
  assert.equal(
    scan.summary.scannedReleaseMarkdownArtifactCount,
    EXPECTED_RELEASE_MARKDOWN_DOC_COUNT,
    "release safety scan should expose the complete support-doc Markdown sweep count",
  );
  assert.equal(
    REQUIRED_RELEASE_MARKDOWN_DOC_PATHS.length,
    EXPECTED_RELEASE_MARKDOWN_DOC_COUNT,
    "required release Markdown doc fixture list should match the expected scan count",
  );
  assert.equal(
    scan.summary.scannedReleaseMarkdownArtifactCount >=
      REQUIRED_RELEASE_MARKDOWN_DOC_PATHS.length,
    true,
  );
  assert.equal(scan.summary.harnessViolationCount, 0);
  assert.equal(scan.summary.scannedHarnessArtifactCount, 2);
  assert.equal(scan.summary.dataSourceViolationCount, 0);
  assert.equal(scan.summary.scannedDataSourceArtifactCount, 0);
  assert.equal(scan.summary.stillNoGo, true);
  assert.deepEqual(scan.rawEvidenceFiles, []);
  assert.equal(
    scan.scannedLaunchSupportJsonArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current launch-support JSON artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedSourceConfigJsonArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current source config JSON artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedCocosProfileJsonArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current Cocos profile JSON artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedCocosAssetJsonArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current Cocos asset JSON artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedClientRuntimeTypeScriptArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current client runtime TypeScript artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedCloudBaseRuntimeJavaScriptArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current CloudBase runtime JavaScript artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedSharedPackageTypeScriptArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current shared package TypeScript artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedToolSupportRuntimeMjsArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current tool-support runtime MJS artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedPosterPreviewHtmlArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current poster preview HTML artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedReleaseToolingRuntimeMjsArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current release tooling runtime MJS artifacts should have no sensitive evidence leaks",
  );
  assert.equal(
    scan.scannedReleaseToolingRuntimeMjsArtifacts.every(
      (artifact) => !artifact.path.endsWith(".test.mjs"),
    ),
    true,
    "release tooling runtime MJS scan should exclude test fixtures",
  );
  assert.deepEqual(scan.scannedDataSourceArtifacts, []);
  assert.deepEqual(
    scan.scannedHarnessArtifacts.map((artifact) => artifact.path).sort(),
    ["progress.md", "task_list.json"],
  );
  assert.equal(
    scan.scannedHarnessArtifacts.every((artifact) => artifact.status === "pass"),
    true,
  );
  assert.equal(
    scan.scannedMarkdownArtifacts.every((artifact) => artifact.path.endsWith(".md")),
    true,
  );
  assert.equal(scan.scannedArtifacts.length >= REQUIRED_ARTIFACT_PATHS.length, true);
  assert.equal(
    scan.generatedFrom.includes("ops/playtest/**/evidence/*"),
    true,
    "release safety scan should declare the raw evidence file sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("ops/playtest/**/*.md"),
    true,
    "release safety scan should declare the playtest Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/build-matrix/*.json"),
    true,
    "release safety scan should declare the build matrix support JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("cloudbase/database/*.json"),
    true,
    "release safety scan should declare the CloudBase index support JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("cloudbase/functions/config/*.json"),
    true,
    "release safety scan should declare the CloudBase config support JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("tools/poster-preview/*.json"),
    true,
    "release safety scan should declare the poster template support JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("tools/seed/*.json"),
    true,
    "release safety scan should declare the seed fixture support JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/package.json"),
    true,
    "release safety scan should declare the client package config JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/tsconfig.json"),
    true,
    "release safety scan should declare the client tsconfig JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/settings/v2/packages/*.json"),
    true,
    "release safety scan should declare the Cocos source settings JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("packages/shared/package.json"),
    true,
    "release safety scan should declare the shared package config JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("packages/shared/tsconfig.json"),
    true,
    "release safety scan should declare the shared tsconfig JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/.creator/*.json"),
    true,
    "release safety scan should declare the committed Cocos creator JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/profiles/v2/**/*.json"),
    true,
    "release safety scan should declare the committed Cocos profile JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/assets/**/*.meta"),
    true,
    "release safety scan should declare the committed Cocos asset meta JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/assets/**/*.scene"),
    true,
    "release safety scan should declare the committed Cocos scene JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/assets/**/*.prefab"),
    true,
    "release safety scan should declare the committed Cocos prefab JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/assets/**/*.fire"),
    true,
    "release safety scan should declare the committed Cocos fire JSON sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/assets/scripts/**/*.ts"),
    true,
    "release safety scan should declare the client runtime TypeScript sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("cloudbase/functions/**/*.js"),
    true,
    "release safety scan should declare the CloudBase runtime JavaScript sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("packages/shared/src/**/*.ts"),
    true,
    "release safety scan should declare the shared package TypeScript sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("tools/seed/*.mjs"),
    true,
    "release safety scan should declare the seed tool runtime MJS sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("tools/poster-preview/*.mjs"),
    true,
    "release safety scan should declare the poster-preview tool runtime MJS sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("tools/loadtest/*.mjs"),
    true,
    "release safety scan should declare the loadtest tool runtime MJS sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("tools/test/mvp-regression.mjs"),
    true,
    "release safety scan should declare the MVP regression runtime MJS sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("tools/poster-preview/*.html"),
    true,
    "release safety scan should declare the poster preview HTML sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("tools/release/*.mjs"),
    true,
    "release safety scan should declare the release tooling runtime MJS sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("AGENTS.md"),
    true,
    "release safety scan should declare the root AGENTS.md sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("README.md"),
    true,
    "release safety scan should declare the root README.md sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("client/**/*.md"),
    true,
    "release safety scan should declare the client support Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("cloudbase/**/*.md"),
    true,
    "release safety scan should declare the CloudBase support Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("packages/**/*.md"),
    true,
    "release safety scan should declare the shared package support Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("tools/**/*.md"),
    true,
    "release safety scan should declare the tooling support Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("docs/**/*.md"),
    true,
    "release safety scan should declare the non-archive docs Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("ops/data-source/**/*.md"),
    true,
    "release safety scan should declare the data-source Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("ops/compliance/**/*.md"),
    true,
    "release safety scan should declare the compliance Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("ops/art/**/*.md"),
    true,
    "release safety scan should declare the art Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("ops/content-calendar/**/*.md"),
    true,
    "release safety scan should declare the content-calendar Markdown sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("task_list.json"),
    true,
    "release safety scan should declare the long-run task list sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("progress.md"),
    true,
    "release safety scan should declare the long-run progress sweep",
  );
  assert.equal(
    scan.generatedFrom.includes("ops/data-source/**/*.json"),
    true,
    "release safety scan should declare the W0 data-source report sweep",
  );

  for (const requiredPath of REQUIRED_ARTIFACT_PATHS) {
    assert.equal(
      scan.scannedArtifacts.some((artifact) => artifact.path === requiredPath),
      true,
      `release safety scan should include ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_LAUNCH_SUPPORT_JSON_PATHS) {
    assert.equal(
      scan.scannedLaunchSupportJsonArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include launch-support JSON ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_SOURCE_CONFIG_JSON_PATHS) {
    assert.equal(
      scan.scannedSourceConfigJsonArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include source config JSON ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_COCOS_PROFILE_JSON_PATHS) {
    assert.equal(
      scan.scannedCocosProfileJsonArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include Cocos profile JSON ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_COCOS_ASSET_JSON_PATHS) {
    assert.equal(
      scan.scannedCocosAssetJsonArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include Cocos asset JSON ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_CLIENT_RUNTIME_TS_PATHS) {
    assert.equal(
      scan.scannedClientRuntimeTypeScriptArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include client runtime TypeScript ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_CLOUDBASE_RUNTIME_JS_PATHS) {
    assert.equal(
      scan.scannedCloudBaseRuntimeJavaScriptArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include CloudBase runtime JavaScript ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_SHARED_PACKAGE_TS_PATHS) {
    assert.equal(
      scan.scannedSharedPackageTypeScriptArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include shared package TypeScript ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_TOOL_SUPPORT_RUNTIME_MJS_PATHS) {
    assert.equal(
      scan.scannedToolSupportRuntimeMjsArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include tool-support runtime MJS ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_POSTER_PREVIEW_HTML_PATHS) {
    assert.equal(
      scan.scannedPosterPreviewHtmlArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include poster preview HTML ${requiredPath}`,
    );
  }
  for (const requiredPath of REQUIRED_RELEASE_TOOLING_RUNTIME_MJS_PATHS) {
    assert.equal(
      scan.scannedReleaseToolingRuntimeMjsArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include release tooling runtime MJS ${requiredPath}`,
    );
  }

  for (const artifact of scan.scannedArtifacts) {
    assert.equal(artifact.status, "pass", `${artifact.path} should pass`);
    assert.equal(artifact.violationCount, 0, `${artifact.path} should have no violations`);
    assert.equal(artifact.path.endsWith(".json"), true);
  }
  for (const requiredPath of REQUIRED_RELEASE_MARKDOWN_DOC_PATHS) {
    assert.equal(
      scan.scannedReleaseMarkdownArtifacts.some(
        (artifact) => artifact.path === requiredPath,
      ),
      true,
      `release safety scan should include ${requiredPath}`,
    );
  }
  assert.equal(
    scan.scannedReleaseMarkdownArtifacts.every(
      (artifact) => artifact.status === "pass",
    ),
    true,
    "current release handoff Markdown docs should have no sensitive evidence leaks",
  );

  const unsafeViolations = findSafetyViolations({
    artifactPath: "ops/release/unsafe-sample.json",
    text: JSON.stringify({
      screenshot: "ops/playtest/m17-gray-rollout/evidence/raw.png",
      localPath: "/Users/example/Desktop/raw.mov",
      token: "API_FOOTBALL_KEY=super-secret",
      session: "openid=o_real_private_id",
      phone: "13800138000",
      copy: "World Cup 投注",
    }),
  });
  assert.deepEqual(
    unsafeViolations.map((violation) => violation.type).sort(),
    [
      "credential_leak",
      "official_or_gambling_wording",
      "official_or_gambling_wording",
      "private_identity",
      "private_identity",
      "raw_evidence_path",
      "raw_evidence_path",
    ].sort(),
  );

  const policyOnlyViolations = findSafetyViolations({
    artifactPath: "ops/release/policy-only.json",
    text: JSON.stringify({
      doNotRecord: ["phone number", "private mapping table", "raw evidence file"],
      command: "TCB_ENV=<dev-or-staging> node tools/seed/w0-01-cloudbase-live-smoke-suite.mjs",
      note: "no_go_to_production",
    }),
  });
  assert.deepEqual(policyOnlyViolations, []);

  const safeSupportJsonViolations = findSafetyViolations({
    artifactPath: "cloudbase/database/m05-indexes.json",
    text: JSON.stringify({
      indexes: [{ name: "uniq_wechatSessions_openid", fields: ["openid"] }],
      note: "schema field names only, no private values",
    }),
  });
  assert.deepEqual(
    safeSupportJsonViolations,
    [],
    "support JSON scan should not treat safe schema/key names as private identity values",
  );

  const unsafeRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-scan-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeRepoRoot);

    const rawEvidencePath =
      "ops/playtest/m17-gray-rollout/evidence/raw-owner-capture.png";
    await mkdir(path.join(unsafeRepoRoot, path.dirname(rawEvidencePath)), {
      recursive: true,
    });
    await writeFile(path.join(unsafeRepoRoot, rawEvidencePath), "raw media");

    const unsafeScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeRepoRoot,
    });

    assert.equal(unsafeScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeScan.status, "fail");
    assert.equal(unsafeScan.policy.rawEvidenceCommitted, true);
    assert.equal(unsafeScan.summary.rawEvidenceFileCount, 1);
    assert.equal(unsafeScan.summary.violationCount, 1);
    assert.deepEqual(
      unsafeScan.rawEvidenceFiles.map((file) => file.path),
      [rawEvidencePath],
    );
    assert.equal(
      unsafeScan.violations.some(
        (violation) =>
          violation.type === "raw_evidence_file" &&
          violation.artifactPath === rawEvidencePath,
      ),
      true,
      "raw evidence files should become blocking safety violations",
    );
  } finally {
    await rm(unsafeRepoRoot, { recursive: true, force: true });
  }

  const unsafeMarkdownRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-md-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeMarkdownRepoRoot);
    const unsafeMarkdownPath =
      "ops/playtest/m17-gray-rollout/unsafe-redaction-report.md";
    await mkdir(path.join(unsafeMarkdownRepoRoot, path.dirname(unsafeMarkdownPath)), {
      recursive: true,
    });
    await writeFile(
      path.join(unsafeMarkdownRepoRoot, unsafeMarkdownPath),
      [
        "# Unsafe report",
        "screenshot: ops/playtest/m17-gray-rollout/evidence/raw.png",
        "API_FOOTBALL_KEY=super-secret",
        "openid=o_real_private_id",
      ].join("\n"),
    );

    const unsafeMarkdownScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeMarkdownRepoRoot,
    });

    assert.equal(unsafeMarkdownScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeMarkdownScan.summary.rawEvidenceFileCount, 0);
    assert.equal(unsafeMarkdownScan.status, "fail");
    assert.equal(unsafeMarkdownScan.summary.markdownViolationCount, 3);
    assert.equal(unsafeMarkdownScan.summary.violationCount, 3);
    assert.equal(
      unsafeMarkdownScan.scannedMarkdownArtifacts.some(
        (artifact) =>
          artifact.path === unsafeMarkdownPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 3,
      ),
      true,
      "unsafe playtest Markdown reports should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeMarkdownScan.violations
        .filter((violation) => violation.artifactPath === unsafeMarkdownPath)
        .map((violation) => violation.type)
        .sort(),
      ["credential_leak", "private_identity", "raw_evidence_path"].sort(),
    );
  } finally {
    await rm(unsafeMarkdownRepoRoot, { recursive: true, force: true });
  }

  const unsafeSupportJsonRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-support-json-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeSupportJsonRepoRoot);
    const unsafeSupportJsonPath = "client/build-matrix/w4-01-build-matrix.json";
    await writeJson(unsafeSupportJsonRepoRoot, unsafeSupportJsonPath, {
      screenshot: "ops/playtest/m17-gray-rollout/evidence/raw-support-json.png",
      credential: "API_FOOTBALL_KEY=support-secret",
      reviewer: "unionid=union_support_json_id",
      phone: "13600136000",
      copy: "World Cup 投注",
    });

    const unsafeSupportJsonScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeSupportJsonRepoRoot,
    });

    assert.equal(unsafeSupportJsonScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeSupportJsonScan.status, "fail");
    assert.equal(
      unsafeSupportJsonScan.summary.scannedLaunchSupportJsonArtifactCount,
      1,
    );
    assert.equal(
      unsafeSupportJsonScan.summary.launchSupportJsonViolationCount,
      6,
    );
    assert.equal(unsafeSupportJsonScan.summary.violationCount, 6);
    assert.equal(
      unsafeSupportJsonScan.scannedLaunchSupportJsonArtifacts.some(
        (artifact) =>
          artifact.path === unsafeSupportJsonPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe launch-support JSON should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeSupportJsonScan.violations
        .filter((violation) => violation.artifactPath === unsafeSupportJsonPath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeSupportJsonRepoRoot, { recursive: true, force: true });
  }

  const unsafeSourceConfigRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-source-config-json-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeSourceConfigRepoRoot);
    const unsafeSourceConfigPath =
      "client/settings/v2/packages/information.json";
    await writeJson(unsafeSourceConfigRepoRoot, unsafeSourceConfigPath, {
      screenshot: "ops/playtest/m17-gray-rollout/evidence/source-config-raw.png",
      credential: "API_FOOTBALL_KEY=source-config-secret",
      reviewer: "unionid=union_source_config_id",
      phone: "13500135000",
      copy: "World Cup 投注",
    });

    const unsafeSourceConfigScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeSourceConfigRepoRoot,
    });

    assert.equal(unsafeSourceConfigScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeSourceConfigScan.status, "fail");
    assert.equal(
      unsafeSourceConfigScan.summary.scannedSourceConfigJsonArtifactCount,
      1,
    );
    assert.equal(unsafeSourceConfigScan.summary.sourceConfigJsonViolationCount, 6);
    assert.equal(unsafeSourceConfigScan.summary.violationCount, 6);
    assert.equal(
      unsafeSourceConfigScan.scannedSourceConfigJsonArtifacts.some(
        (artifact) =>
          artifact.path === unsafeSourceConfigPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe source config JSON should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeSourceConfigScan.violations
        .filter((violation) => violation.artifactPath === unsafeSourceConfigPath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeSourceConfigRepoRoot, { recursive: true, force: true });
  }

  const unsafeCocosProfileRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-cocos-profile-json-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeCocosProfileRepoRoot);
    const unsafeCocosProfilePath = "client/profiles/v2/packages/scene.json";
    await writeJson(unsafeCocosProfileRepoRoot, unsafeCocosProfilePath, {
      screenshot: "ops/playtest/m17-gray-rollout/evidence/cocos-profile-raw.png",
      credential: "API_FOOTBALL_KEY=cocos-profile-secret",
      reviewer: "unionid=union_cocos_profile_id",
      phone: "13400134000",
      copy: "World Cup 投注",
    });

    const unsafeCocosProfileScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeCocosProfileRepoRoot,
    });

    assert.equal(unsafeCocosProfileScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeCocosProfileScan.status, "fail");
    assert.equal(
      unsafeCocosProfileScan.summary.scannedCocosProfileJsonArtifactCount,
      1,
    );
    assert.equal(unsafeCocosProfileScan.summary.cocosProfileJsonViolationCount, 6);
    assert.equal(unsafeCocosProfileScan.summary.violationCount, 6);
    assert.equal(
      unsafeCocosProfileScan.scannedCocosProfileJsonArtifacts.some(
        (artifact) =>
          artifact.path === unsafeCocosProfilePath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe Cocos profile JSON should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeCocosProfileScan.violations
        .filter((violation) => violation.artifactPath === unsafeCocosProfilePath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeCocosProfileRepoRoot, { recursive: true, force: true });
  }

  const unsafeCocosAssetRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-cocos-asset-json-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeCocosAssetRepoRoot);
    const unsafeCocosAssetPath = "client/assets/scenes/Main.scene";
    await writeJson(unsafeCocosAssetRepoRoot, unsafeCocosAssetPath, {
      screenshot: "ops/playtest/m17-gray-rollout/evidence/cocos-asset-raw.png",
      credential: "API_FOOTBALL_KEY=cocos-asset-secret",
      reviewer: "unionid=union_cocos_asset_id",
      phone: "13300133000",
      copy: "World Cup 投注",
    });

    const unsafeCocosAssetScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeCocosAssetRepoRoot,
    });

    assert.equal(unsafeCocosAssetScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeCocosAssetScan.status, "fail");
    assert.equal(
      unsafeCocosAssetScan.summary.scannedCocosAssetJsonArtifactCount,
      1,
    );
    assert.equal(unsafeCocosAssetScan.summary.cocosAssetJsonViolationCount, 6);
    assert.equal(unsafeCocosAssetScan.summary.violationCount, 6);
    assert.equal(
      unsafeCocosAssetScan.scannedCocosAssetJsonArtifacts.some(
        (artifact) =>
          artifact.path === unsafeCocosAssetPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe Cocos asset JSON should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeCocosAssetScan.violations
        .filter((violation) => violation.artifactPath === unsafeCocosAssetPath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeCocosAssetRepoRoot, { recursive: true, force: true });
  }

  const unsafeClientRuntimeRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-client-runtime-ts-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeClientRuntimeRepoRoot);
    const unsafeClientRuntimePath =
      "client/assets/scripts/app/AppBootstrap.ts";
    await mkdir(
      path.join(
        unsafeClientRuntimeRepoRoot,
        path.dirname(unsafeClientRuntimePath),
      ),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafeClientRuntimeRepoRoot, unsafeClientRuntimePath),
      [
        "export const unsafeClientRuntimeCopy = {",
        '  screenshot: "ops/playtest/m17-gray-rollout/evidence/client-runtime-raw.png",',
        '  credential: "API_FOOTBALL_KEY=client-runtime-secret",',
        '  reviewer: "unionid=union_client_runtime_id",',
        '  phone: "13200132000",',
        '  copy: "World Cup 投注"',
        "};",
      ].join("\n"),
    );

    const unsafeClientRuntimeScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeClientRuntimeRepoRoot,
    });

    assert.equal(unsafeClientRuntimeScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeClientRuntimeScan.status, "fail");
    assert.equal(
      unsafeClientRuntimeScan.summary
        .scannedClientRuntimeTypeScriptArtifactCount,
      1,
    );
    assert.equal(
      unsafeClientRuntimeScan.summary.clientRuntimeTypeScriptViolationCount,
      6,
    );
    assert.equal(unsafeClientRuntimeScan.summary.violationCount, 6);
    assert.equal(
      unsafeClientRuntimeScan.scannedClientRuntimeTypeScriptArtifacts.some(
        (artifact) =>
          artifact.path === unsafeClientRuntimePath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe client runtime TypeScript should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeClientRuntimeScan.violations
        .filter((violation) => violation.artifactPath === unsafeClientRuntimePath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeClientRuntimeRepoRoot, { recursive: true, force: true });
  }

  const unsafeCloudBaseRuntimeRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-cloudbase-runtime-js-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeCloudBaseRuntimeRepoRoot);
    const safeForbiddenPatternPath = "cloudbase/functions/leaderboard/index.js";
    await mkdir(
      path.join(
        unsafeCloudBaseRuntimeRepoRoot,
        path.dirname(safeForbiddenPatternPath),
      ),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafeCloudBaseRuntimeRepoRoot, safeForbiddenPatternPath),
      [
        "const FORBIDDEN_PUBLIC_TEXT_PATTERN =",
        "  /FIFA|World Cup|世界杯|官方|球星|梅西|C罗|投注|下注|博彩|彩票/i;",
        "module.exports = { FORBIDDEN_PUBLIC_TEXT_PATTERN };",
      ].join("\n"),
    );
    const unsafeCloudBaseRuntimePath = "cloudbase/functions/poster/index.js";
    await mkdir(
      path.join(
        unsafeCloudBaseRuntimeRepoRoot,
        path.dirname(unsafeCloudBaseRuntimePath),
      ),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafeCloudBaseRuntimeRepoRoot, unsafeCloudBaseRuntimePath),
      [
        "module.exports.main = async function main() {",
        '  const screenshot = "ops/playtest/m17-gray-rollout/evidence/cloudbase-runtime-raw.png";',
        '  const credential = "API_FOOTBALL_KEY=cloudbase-runtime-secret";',
        '  const reviewer = "unionid=union_cloudbase_runtime_id";',
        '  const phone = "13100131000";',
        '  const copy = "World Cup 投注";',
        "  return { screenshot, credential, reviewer, phone, copy };",
        "};",
      ].join("\n"),
    );

    const unsafeCloudBaseRuntimeScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeCloudBaseRuntimeRepoRoot,
    });

    assert.equal(unsafeCloudBaseRuntimeScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeCloudBaseRuntimeScan.status, "fail");
    assert.equal(
      unsafeCloudBaseRuntimeScan.summary
        .scannedCloudBaseRuntimeJavaScriptArtifactCount,
      2,
    );
    assert.equal(
      unsafeCloudBaseRuntimeScan.summary.cloudBaseRuntimeJavaScriptViolationCount,
      6,
    );
    assert.equal(unsafeCloudBaseRuntimeScan.summary.violationCount, 6);
    assert.equal(
      unsafeCloudBaseRuntimeScan.scannedCloudBaseRuntimeJavaScriptArtifacts.some(
        (artifact) =>
          artifact.path === safeForbiddenPatternPath &&
          artifact.status === "pass" &&
          artifact.violationCount === 0,
      ),
      true,
      "intentional CloudBase FORBIDDEN_* compliance filters should not fail the release safety scan",
    );
    assert.equal(
      unsafeCloudBaseRuntimeScan.scannedCloudBaseRuntimeJavaScriptArtifacts.some(
        (artifact) =>
          artifact.path === unsafeCloudBaseRuntimePath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe CloudBase runtime JavaScript should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeCloudBaseRuntimeScan.violations
        .filter((violation) => violation.artifactPath === unsafeCloudBaseRuntimePath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeCloudBaseRuntimeRepoRoot, { recursive: true, force: true });
  }

  const unsafeSharedPackageRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-shared-package-ts-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeSharedPackageRepoRoot);
    const unsafeSharedPackagePath = "packages/shared/src/rules/rewards.ts";
    await mkdir(
      path.join(
        unsafeSharedPackageRepoRoot,
        path.dirname(unsafeSharedPackagePath),
      ),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafeSharedPackageRepoRoot, unsafeSharedPackagePath),
      [
        "export const unsafeSharedPackageCopy = {",
        '  screenshot: "ops/playtest/m17-gray-rollout/evidence/shared-package-raw.png",',
        '  credential: "API_FOOTBALL_KEY=shared-package-secret",',
        '  reviewer: "unionid=union_shared_package_id",',
        '  phone: "13000130000",',
        '  copy: "World Cup 投注"',
        "};",
      ].join("\n"),
    );

    const unsafeSharedPackageScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeSharedPackageRepoRoot,
    });

    assert.equal(unsafeSharedPackageScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeSharedPackageScan.status, "fail");
    assert.equal(
      unsafeSharedPackageScan.summary.scannedSharedPackageTypeScriptArtifactCount,
      1,
    );
    assert.equal(
      unsafeSharedPackageScan.summary.sharedPackageTypeScriptViolationCount,
      6,
    );
    assert.equal(unsafeSharedPackageScan.summary.violationCount, 6);
    assert.equal(
      unsafeSharedPackageScan.scannedSharedPackageTypeScriptArtifacts.some(
        (artifact) =>
          artifact.path === unsafeSharedPackagePath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe shared package TypeScript should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeSharedPackageScan.violations
        .filter((violation) => violation.artifactPath === unsafeSharedPackagePath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeSharedPackageRepoRoot, { recursive: true, force: true });
  }

  const unsafeToolSupportRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-tool-support-mjs-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeToolSupportRepoRoot);
    const safePosterPreviewPath = "tools/poster-preview/poster-preview.mjs";
    await mkdir(
      path.join(unsafeToolSupportRepoRoot, path.dirname(safePosterPreviewPath)),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafeToolSupportRepoRoot, safePosterPreviewPath),
      [
        "const FORBIDDEN_COPY_PATTERN = /FIFA|World Cup|投注|下注|博彩/i;",
        "export function assertSafeCopy(text) {",
        "  return !FORBIDDEN_COPY_PATTERN.test(text);",
        "}",
        "if (import.meta.url === `file://${process.argv[1]}`) {",
        "  console.log(assertSafeCopy('safe copy'));",
        "}",
      ].join("\n"),
    );
    const unsafeToolSupportPath = "tools/seed/w0-02-live-sample.mjs";
    await mkdir(
      path.join(unsafeToolSupportRepoRoot, path.dirname(unsafeToolSupportPath)),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafeToolSupportRepoRoot, unsafeToolSupportPath),
      [
        "export const unsafeToolSupportCopy = {",
        '  screenshot: "ops/playtest/m17-gray-rollout/evidence/tool-support-raw.png",',
        '  credential: "API_FOOTBALL_KEY=tool-support-secret",',
        '  reviewer: "unionid=union_tool_support_id",',
        '  phone: "13000130000",',
        '  copy: "World Cup 投注"',
        "};",
      ].join("\n"),
    );

    const unsafeToolSupportScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeToolSupportRepoRoot,
    });

    assert.equal(unsafeToolSupportScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeToolSupportScan.status, "fail");
    assert.equal(
      unsafeToolSupportScan.summary.scannedToolSupportRuntimeMjsArtifactCount,
      2,
    );
    assert.equal(
      unsafeToolSupportScan.summary.toolSupportRuntimeMjsViolationCount,
      6,
    );
    assert.equal(unsafeToolSupportScan.summary.violationCount, 6);
    assert.equal(
      unsafeToolSupportScan.scannedToolSupportRuntimeMjsArtifacts.some(
        (artifact) =>
          artifact.path === safePosterPreviewPath &&
          artifact.status === "pass" &&
          artifact.violationCount === 0,
      ),
      true,
      "safe tool-support CLI boilerplate and compliance filters should not fail the release safety scan",
    );
    assert.equal(
      unsafeToolSupportScan.scannedToolSupportRuntimeMjsArtifacts.some(
        (artifact) =>
          artifact.path === unsafeToolSupportPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe tool-support runtime MJS should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeToolSupportScan.violations
        .filter((violation) => violation.artifactPath === unsafeToolSupportPath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeToolSupportRepoRoot, { recursive: true, force: true });
  }

  const unsafePosterPreviewHtmlRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-poster-preview-html-"),
  );
  try {
    await writeRequiredArtifactSet(unsafePosterPreviewHtmlRepoRoot);
    const safePosterPreviewHtmlPath = "tools/poster-preview/poster-preview.html";
    await mkdir(
      path.join(
        unsafePosterPreviewHtmlRepoRoot,
        path.dirname(safePosterPreviewHtmlPath),
      ),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafePosterPreviewHtmlRepoRoot, safePosterPreviewHtmlPath),
      [
        "<!doctype html>",
        '<html lang="zh-CN">',
        "<head><title>夏日足球杯海报预览</title></head>",
        "<body>",
        "<h1>夏日足球杯</h1>",
        "<p>原创足球海报预览，扫码查看我的足球传奇。</p>",
        "</body>",
        "</html>",
      ].join("\n"),
    );
    const unsafePosterPreviewHtmlPath =
      "tools/poster-preview/unsafe-preview.html";
    await writeFile(
      path.join(unsafePosterPreviewHtmlRepoRoot, unsafePosterPreviewHtmlPath),
      [
        "<!doctype html>",
        '<html lang="zh-CN">',
        "<body>",
        '<img src="ops/playtest/m17-gray-rollout/evidence/poster-preview-raw.png">',
        "<script>",
        '  window.previewCredential = "API_FOOTBALL_KEY=poster-html-secret";',
        '  window.previewReviewer = "unionid=union_poster_html_id";',
        '  window.previewPhone = "13000130000";',
        '  window.previewCopy = "World Cup 投注";',
        "</script>",
        "</body>",
        "</html>",
      ].join("\n"),
    );

    const unsafePosterPreviewHtmlScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafePosterPreviewHtmlRepoRoot,
    });

    assert.equal(
      unsafePosterPreviewHtmlScan.summary.missingRequiredArtifactCount,
      0,
    );
    assert.equal(unsafePosterPreviewHtmlScan.status, "fail");
    assert.equal(
      unsafePosterPreviewHtmlScan.summary
        .scannedPosterPreviewHtmlArtifactCount,
      2,
    );
    assert.equal(
      unsafePosterPreviewHtmlScan.summary.posterPreviewHtmlViolationCount,
      6,
    );
    assert.equal(unsafePosterPreviewHtmlScan.summary.violationCount, 6);
    assert.equal(
      unsafePosterPreviewHtmlScan.scannedPosterPreviewHtmlArtifacts.some(
        (artifact) =>
          artifact.path === safePosterPreviewHtmlPath &&
          artifact.status === "pass" &&
          artifact.violationCount === 0,
      ),
      true,
      "safe poster preview HTML copy should not fail the release safety scan",
    );
    assert.equal(
      unsafePosterPreviewHtmlScan.scannedPosterPreviewHtmlArtifacts.some(
        (artifact) =>
          artifact.path === unsafePosterPreviewHtmlPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe poster preview HTML should fail the release safety scan",
    );
    assert.deepEqual(
      unsafePosterPreviewHtmlScan.violations
        .filter((violation) => violation.artifactPath === unsafePosterPreviewHtmlPath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafePosterPreviewHtmlRepoRoot, {
      recursive: true,
      force: true,
    });
  }

  const unsafeReleaseToolingRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-release-tooling-mjs-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeReleaseToolingRepoRoot);
    const safeReleaseToolingPath =
      "tools/release/v1-launch-release-safety-scan.mjs";
    await mkdir(
      path.join(
        unsafeReleaseToolingRepoRoot,
        path.dirname(safeReleaseToolingPath),
      ),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafeReleaseToolingRepoRoot, safeReleaseToolingPath),
      [
        "const SAFETY_RULES = [",
        "  { type: 'official_or_gambling_wording', pattern: /FIFA|World Cup|投注|下注|博彩/g },",
        "];",
        "export function hasRules() {",
        "  return SAFETY_RULES.length > 0;",
        "}",
        "if (import.meta.url === `file://${process.argv[1]}`) {",
        "  console.log(hasRules());",
        "}",
      ].join("\n"),
    );
    const unsafeReleaseToolingPath =
      "tools/release/w4-02-release-decision-guard.mjs";
    await mkdir(
      path.join(
        unsafeReleaseToolingRepoRoot,
        path.dirname(unsafeReleaseToolingPath),
      ),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafeReleaseToolingRepoRoot, unsafeReleaseToolingPath),
      [
        "export const unsafeReleaseToolingCopy = {",
        '  screenshot: "ops/playtest/m17-gray-rollout/evidence/release-tooling-raw.png",',
        '  credential: "API_FOOTBALL_KEY=release-tooling-secret",',
        '  reviewer: "unionid=union_release_tooling_id",',
        '  phone: "13000130000",',
        '  copy: "World Cup 投注"',
        "};",
      ].join("\n"),
    );
    const ignoredReleaseToolingTestPath =
      "tools/release/v1-launch-release-safety-scan.test.mjs";
    await writeFile(
      path.join(unsafeReleaseToolingRepoRoot, ignoredReleaseToolingTestPath),
      [
        "export const unsafeTestFixture = {",
        '  credential: "API_FOOTBALL_KEY=ignored-test-secret",',
        "};",
      ].join("\n"),
    );

    const unsafeReleaseToolingScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeReleaseToolingRepoRoot,
    });

    assert.equal(unsafeReleaseToolingScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeReleaseToolingScan.status, "fail");
    assert.equal(
      unsafeReleaseToolingScan.summary
        .scannedReleaseToolingRuntimeMjsArtifactCount,
      2,
    );
    assert.equal(
      unsafeReleaseToolingScan.summary.releaseToolingRuntimeMjsViolationCount,
      6,
    );
    assert.equal(unsafeReleaseToolingScan.summary.violationCount, 6);
    assert.equal(
      unsafeReleaseToolingScan.scannedReleaseToolingRuntimeMjsArtifacts.some(
        (artifact) =>
          artifact.path === safeReleaseToolingPath &&
          artifact.status === "pass" &&
          artifact.violationCount === 0,
      ),
      true,
      "safe release tooling CLI boilerplate and compliance filters should not fail the release safety scan",
    );
    assert.equal(
      unsafeReleaseToolingScan.scannedReleaseToolingRuntimeMjsArtifacts.some(
        (artifact) =>
          artifact.path === unsafeReleaseToolingPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 6,
      ),
      true,
      "unsafe release tooling runtime MJS should fail the release safety scan",
    );
    assert.equal(
      unsafeReleaseToolingScan.scannedReleaseToolingRuntimeMjsArtifacts.some(
        (artifact) => artifact.path === ignoredReleaseToolingTestPath,
      ),
      false,
      "release tooling runtime MJS scan should exclude test files",
    );
    assert.deepEqual(
      unsafeReleaseToolingScan.violations
        .filter((violation) => violation.artifactPath === unsafeReleaseToolingPath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "official_or_gambling_wording",
        "official_or_gambling_wording",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeReleaseToolingRepoRoot, { recursive: true, force: true });
  }

  const unsafeReleaseMarkdownRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-doc-md-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeReleaseMarkdownRepoRoot);
    const unsafeReleaseMarkdownPath = "docs/api/cloud-functions.md";
    await mkdir(path.join(unsafeReleaseMarkdownRepoRoot, "docs/api"), {
      recursive: true,
    });
    await writeFile(
      path.join(unsafeReleaseMarkdownRepoRoot, unsafeReleaseMarkdownPath),
      [
        "# Unsafe release handoff",
        "screenshot: ops/playtest/m17-gray-rollout/evidence/raw.png",
        "API_FOOTBALL_KEY=super-secret",
        "openid=o_real_private_id",
        "phone: 13800138000",
        "Policy terms that should not fail release-doc Markdown: World Cup 投注",
      ].join("\n"),
    );
    const unsafeRootMarkdownPath = "AGENTS.md";
    await writeFile(
      path.join(unsafeReleaseMarkdownRepoRoot, unsafeRootMarkdownPath),
      [
        "# Unsafe agent instructions",
        "screenshot: ops/playtest/m17-gray-rollout/evidence/root-raw.png",
        "API_FOOTBALL_KEY=root-secret",
        "unionid=union_private_id",
        "phone: 13900139000",
        "Policy terms that should not fail root owner Markdown: World Cup 投注",
      ].join("\n"),
    );
    const unsafeSupportMarkdownPath = "cloudbase/functions/match/README.md";
    await mkdir(
      path.join(
        unsafeReleaseMarkdownRepoRoot,
        path.dirname(unsafeSupportMarkdownPath),
      ),
      {
        recursive: true,
      },
    );
    await writeFile(
      path.join(unsafeReleaseMarkdownRepoRoot, unsafeSupportMarkdownPath),
      [
        "# Unsafe support doc",
        "sample: ops/playtest/m17-gray-rollout/evidence/support-raw.png",
        "API_FOOTBALL_KEY=support-secret",
        "unionid=union_support_id",
        "phone: 13700137000",
        "Policy terms that should not fail support Markdown: World Cup 投注",
      ].join("\n"),
    );

    const unsafeReleaseMarkdownScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeReleaseMarkdownRepoRoot,
    });

    assert.equal(unsafeReleaseMarkdownScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeReleaseMarkdownScan.status, "fail");
    assert.equal(
      unsafeReleaseMarkdownScan.summary.docMarkdownViolationCount,
      12,
    );
    assert.equal(unsafeReleaseMarkdownScan.summary.officialOrGamblingMatches, 0);
    assert.equal(
      unsafeReleaseMarkdownScan.scannedReleaseMarkdownArtifacts.some(
        (artifact) =>
          artifact.path === unsafeReleaseMarkdownPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 4,
      ),
      true,
      "unsafe release handoff Markdown should fail the release safety scan",
    );
    assert.equal(
      unsafeReleaseMarkdownScan.scannedReleaseMarkdownArtifacts.some(
        (artifact) =>
          artifact.path === unsafeRootMarkdownPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 4,
      ),
      true,
      "unsafe root owner Markdown should fail the release safety scan",
    );
    assert.equal(
      unsafeReleaseMarkdownScan.scannedReleaseMarkdownArtifacts.some(
        (artifact) =>
          artifact.path === unsafeSupportMarkdownPath &&
          artifact.status === "fail" &&
          artifact.violationCount === 4,
      ),
      true,
      "unsafe support Markdown should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeReleaseMarkdownScan.violations
        .filter((violation) => violation.artifactPath === unsafeReleaseMarkdownPath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
    assert.deepEqual(
      unsafeReleaseMarkdownScan.violations
        .filter((violation) => violation.artifactPath === unsafeRootMarkdownPath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
    assert.deepEqual(
      unsafeReleaseMarkdownScan.violations
        .filter((violation) => violation.artifactPath === unsafeSupportMarkdownPath)
        .map((violation) => violation.type)
        .sort(),
      [
        "credential_leak",
        "private_identity",
        "private_identity",
        "raw_evidence_path",
      ].sort(),
    );
  } finally {
    await rm(unsafeReleaseMarkdownRepoRoot, { recursive: true, force: true });
  }

  const unsafeHarnessRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-harness-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeHarnessRepoRoot);
    await writeFile(
      path.join(unsafeHarnessRepoRoot, "task_list.json"),
      JSON.stringify(
        {
          goal: "test",
          tasks: [
            {
              id: "LR-unsafe",
              evidence: [
                "ops/playtest/m17-gray-rollout/evidence/raw-owner-capture.png",
                "openid=o_real_private_id",
              ],
            },
          ],
        },
        null,
        2,
      ),
    );
    await writeFile(
      path.join(unsafeHarnessRepoRoot, "progress.md"),
      "# Progress\nNo unsafe data here.\n",
    );

    const unsafeHarnessScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeHarnessRepoRoot,
    });

    assert.equal(unsafeHarnessScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeHarnessScan.status, "fail");
    assert.equal(unsafeHarnessScan.summary.scannedHarnessArtifactCount, 2);
    assert.equal(unsafeHarnessScan.summary.harnessViolationCount, 2);
    assert.equal(unsafeHarnessScan.summary.violationCount, 2);
    assert.equal(
      unsafeHarnessScan.scannedHarnessArtifacts.some(
        (artifact) =>
          artifact.path === "task_list.json" &&
          artifact.status === "fail" &&
          artifact.violationCount === 2,
      ),
      true,
      "unsafe long-run harness state should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeHarnessScan.violations
        .filter((violation) => violation.artifactPath === "task_list.json")
        .map((violation) => violation.type)
        .sort(),
      ["private_identity", "raw_evidence_path"].sort(),
    );
  } finally {
    await rm(unsafeHarnessRepoRoot, { recursive: true, force: true });
  }

  const unsafeDataSourceRepoRoot = await mkdtemp(
    path.join(tmpdir(), "v1-release-safety-data-source-"),
  );
  try {
    await writeRequiredArtifactSet(unsafeDataSourceRepoRoot);
    const unsafeDataSourcePath =
      "ops/data-source/w0-02-live-sample-report.json";
    await writeJson(unsafeDataSourceRepoRoot, unsafeDataSourcePath, {
      sanitized: false,
      sampleFixturePath: "/Users/example/Desktop/raw-api-football-fixture.json",
      credential: "API_FOOTBALL_KEY=super-secret",
      reviewer: "openid=o_real_private_id",
      competitionName: "World Cup",
    });

    const unsafeDataSourceScan = await buildV1LaunchReleaseSafetyScan({
      repoRoot: unsafeDataSourceRepoRoot,
    });

    assert.equal(unsafeDataSourceScan.summary.missingRequiredArtifactCount, 0);
    assert.equal(unsafeDataSourceScan.status, "fail");
    assert.equal(
      unsafeDataSourceScan.summary.scannedDataSourceArtifactCount,
      1,
    );
    assert.equal(unsafeDataSourceScan.summary.dataSourceViolationCount, 3);
    assert.equal(unsafeDataSourceScan.summary.violationCount, 3);
    assert.equal(
      unsafeDataSourceScan.scannedDataSourceArtifacts.some(
        (artifact) =>
          artifact.path === unsafeDataSourcePath &&
          artifact.status === "fail" &&
          artifact.violationCount === 3,
      ),
      true,
      "unsafe W0 data-source reports should fail the release safety scan",
    );
    assert.deepEqual(
      unsafeDataSourceScan.violations
        .filter((violation) => violation.artifactPath === unsafeDataSourcePath)
        .map((violation) => violation.type)
        .sort(),
      ["credential_leak", "private_identity", "raw_evidence_path"].sort(),
    );
  } finally {
    await rm(unsafeDataSourceRepoRoot, { recursive: true, force: true });
  }

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), scan);

  console.log("V1 launch release safety scan passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
