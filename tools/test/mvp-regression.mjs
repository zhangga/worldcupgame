#!/usr/bin/env node

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const OUTPUT_TAIL_LENGTH = 2400;
const NODE_BIN = process.execPath;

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
  "disaster_fallback",
  "group_context",
  "pk_opponents",
  "pk_gui_evidence",
  "pk_gui_review_intake",
  "live_index_manifest",
  "live_smoke_suite",
  "cloudbase_live_evidence",
  "live_smoke_report_intake",
  "cloudbase_live_review_intake",
  "data_source_live_sample",
  "data_source_live_evidence",
  "data_source_report_intake",
  "data_source_review_intake",
  "external_readiness_snapshot",
  "external_readiness_env_probe",
  "external_readiness_currentness",
  "w0_external_closure_readiness",
  "w0_external_review_draft_pack",
  "w0_external_submission_integrity",
  "subscribe_reminder",
  "release_checklist",
  "release_readiness_summary",
  "release_owner_handoff",
  "release_review_snapshot",
  "review_window_currentness",
  "release_decision_guard",
  "release_artifact_freshness",
  "launch_completion_audit",
  "launch_blocker_crosswalk",
  "launch_action_queue",
  "owner_next_actions",
  "local_ready_slice",
  "blocking_input_request_pack",
  "blocking_input_request_pack_freshness",
  "owner_command_integrity",
  "ops_closure_readiness",
  "ops_review_draft_pack",
  "ops_submission_integrity",
  "ops_decision_draft_pack",
  "ops_decision_submission_integrity",
  "submission_readiness_index",
  "closure_readiness_index",
  "release_safety_scan",
  "harness_blocker_sync",
  "no_writeback_chain",
  "gui_tooling_readiness",
  "gui_tooling_currentness",
  "gui_evidence_preflight",
  "gui_owner_checklist",
  "gui_review_draft_pack",
  "gui_submission_integrity",
  "gui_closure_readiness",
  "launch_doc_sync",
  "release_owner_downgrade_intake",
  "owner_review_template_pack",
  "compliance_copy",
  "remote_switch_closure",
  "m17_mapping_review_intake",
  "m17_ops_closure_readiness",
  "m17_dryrun_readiness_guard",
  "platform_evidence",
  "platform_evidence_review_intake",
  "wave1_gui_evidence",
  "wave1_gui_review_intake",
  "ux_game_feel_evidence",
  "ux_game_feel_review_intake",
  "telemetry_live_evidence",
  "telemetry_live_review_intake",
  "staging_load_evidence",
  "staging_load_review_intake",
];

const tsx = (scriptPath, extraArgs = []) => [
  NODE_BIN,
  resolvePackageCli({
    packageName: "tsx",
    cliRelativePath: "dist/cli.mjs",
  }),
  scriptPath,
  ...extraArgs,
];

const typecheck = (typescriptPackage, tsconfigPath) => [
  NODE_BIN,
  resolvePackageCli({
    packageName: "typescript",
    cliRelativePath: "bin/tsc",
    exactVersion: parseExactPackageVersion(typescriptPackage),
  }),
  "-p",
  tsconfigPath,
  "--noEmit",
];

const node = (scriptPath, extraArgs = []) => [
  NODE_BIN,
  scriptPath,
  ...extraArgs,
];

function parseExactPackageVersion(packageSpec) {
  const match = packageSpec.match(/^[^@]+@(.+)$/);
  return match?.[1];
}

function resolvePackageCli({ packageName, cliRelativePath, exactVersion }) {
  const overrideEnvName = `MVP_REGRESSION_${packageName
    .toUpperCase()
    .replaceAll("-", "_")}_CLI`;
  const overridePath = process.env[overrideEnvName];

  if (overridePath && fs.existsSync(overridePath)) {
    return overridePath;
  }

  const candidates = listPackageCandidates(packageName, cliRelativePath);
  const matchingCandidates = exactVersion
    ? candidates.filter((candidate) => candidate.version === exactVersion)
    : candidates;
  const selected = matchingCandidates.sort(comparePackageCandidates).at(-1);

  if (!selected) {
    throw new Error(
      `Missing cached ${packageName}${exactVersion ? `@${exactVersion}` : ""} CLI. ` +
        `Run the original npm exec command once or set ${overrideEnvName}.`,
    );
  }

  return selected.cliPath;
}

function listPackageCandidates(packageName, cliRelativePath) {
  const packageJsonPaths = [
    path.join(REPO_ROOT, "node_modules", packageName, "package.json"),
    ...listNpxPackageJsonPaths(packageName),
  ];

  return packageJsonPaths
    .filter((packageJsonPath) => fs.existsSync(packageJsonPath))
    .map((packageJsonPath) => {
      const packageRoot = path.dirname(packageJsonPath);
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));

      return {
        version: String(packageJson.version || "0.0.0"),
        packageJsonPath,
        cliPath: path.join(packageRoot, cliRelativePath),
      };
    })
    .filter((candidate) => fs.existsSync(candidate.cliPath));
}

function listNpxPackageJsonPaths(packageName) {
  const npxRoot = path.join(os.homedir(), ".npm", "_npx");

  if (!fs.existsSync(npxRoot)) {
    return [];
  }

  return fs
    .readdirSync(npxRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) =>
      path.join(npxRoot, entry.name, "node_modules", packageName, "package.json"),
    );
}

function comparePackageCandidates(left, right) {
  const versionComparison = compareVersions(left.version, right.version);

  if (versionComparison !== 0) {
    return versionComparison;
  }

  return left.packageJsonPath.localeCompare(right.packageJsonPath);
}

function compareVersions(left, right) {
  const leftParts = parseVersionParts(left);
  const rightParts = parseVersionParts(right);

  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    const difference = (leftParts[index] || 0) - (rightParts[index] || 0);

    if (difference !== 0) {
      return difference;
    }
  }

  return 0;
}

function parseVersionParts(version) {
  return version
    .split(".")
    .map((part) => Number.parseInt(part, 10))
    .filter((part) => Number.isFinite(part));
}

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
    id: "W3-01:prediction-submit-guards",
    task: "W3-01",
    name: "prediction submit status guard and security log",
    command: tsx("cloudbase/functions/prediction/w3-01-prediction-submit-guards.test.mjs"),
    coverage: ["prediction", "client_contracts"],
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
    id: "W3-01:player-upgrade-guards",
    task: "W3-01",
    name: "player upgrade abnormal state guard",
    command: tsx("cloudbase/functions/player/w3-01-player-upgrade-guards.test.mjs"),
    coverage: ["upgrade", "anti_cheat"],
  }),
  check({
    id: "T12:client",
    task: "T12",
    name: "client telemetry whitelist and privacy filter",
    command: tsx("tools/client-tests/services/telemetry/TelemetryService.test.mjs"),
    coverage: ["telemetry"],
  }),
  check({
    id: "W3-02:telemetry-coverage",
    task: "W3-02",
    name: "W3 telemetry event coverage and privacy gate",
    command: tsx("tools/client-tests/services/telemetry/TelemetryCoverage.test.mjs"),
    coverage: ["telemetry"],
  }),
  check({
    id: "W3-02:runtime-hooks",
    task: "W3-02",
    name: "W3 runtime telemetry hook payloads",
    command: tsx("tools/client-tests/features/telemetry/W3RuntimeTelemetryHooks.test.mjs"),
    coverage: ["telemetry"],
  }),
  check({
    id: "W3-02:settlement-telemetry",
    task: "W3-02",
    name: "settlement triggered telemetry hook",
    command: tsx("cloudbase/functions/settlement/w3-02-settlement-telemetry.test.mjs"),
    coverage: ["telemetry", "settlement"],
  }),
  check({
    id: "W3-02:telemetry-live-evidence",
    task: "W3-02",
    name: "telemetry live evidence index and privacy gate",
    command: node("tools/release/w3-02-telemetry-live-evidence-index.test.mjs"),
    coverage: ["telemetry", "telemetry_live_evidence"],
  }),
  check({
    id: "W3-02:telemetry-live-review-intake",
    task: "W3-02",
    name: "telemetry live manual review intake contract",
    command: node("tools/release/w3-02-telemetry-live-review-intake.test.mjs"),
    coverage: [
      "telemetry",
      "telemetry_live_evidence",
      "telemetry_live_review_intake",
    ],
  }),
  check({
    id: "W3-03:settlement-partial-failure",
    task: "W3-03",
    name: "settlement partial failure retry fallback",
    command: tsx("cloudbase/functions/settlement/w3-03-partial-failure.test.mjs"),
    coverage: ["settlement", "admin_compensation", "disaster_fallback"],
  }),
  check({
    id: "W3-03:data-source-delay",
    task: "W3-03",
    name: "settlement data source delay fallback",
    command: tsx("cloudbase/functions/settlement/w3-03-data-source-delay.test.mjs"),
    coverage: ["settlement", "disaster_fallback"],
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
    id: "W1-01:core-ui-productization",
    task: "W1-01",
    name: "core UI loading empty error disabled states",
    command: tsx("tools/client-tests/features/app/W1CoreUiProductization.test.mjs"),
    coverage: ["new_user", "prediction", "claim", "upgrade", "client_contracts"],
  }),
  check({
    id: "W1-01:runtime-fallback-copy",
    task: "W1-01",
    name: "runtime fallback UI production copy",
    command: tsx("tools/client-tests/features/app/W1RuntimeFallbackCopy.test.mjs"),
    coverage: [
      "new_user",
      "social_poster",
      "group_share",
      "ad_double_reward",
      "client_contracts",
    ],
  }),
  check({
    id: "W1-02:prediction-states",
    task: "W1-02",
    name: "match detail prediction level states",
    command: tsx("tools/client-tests/features/match/MatchViewModels.test.mjs"),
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
    id: "W1-03:promotion-moment",
    task: "W1-03",
    name: "player growth promotion moment",
    command: tsx("tools/client-tests/features/player/ResourceAllocationViewModel.test.mjs"),
    coverage: ["upgrade"],
  }),
  check({
    id: "W1-GUI:core-flow-evidence",
    task: "W1-GUI",
    name: "Wave 1 productized core flow GUI evidence index",
    command: node("tools/release/w1-core-flow-gui-evidence-index.test.mjs"),
    coverage: [
      "new_user",
      "prediction",
      "claim",
      "upgrade",
      "wave1_gui_evidence",
      "release_checklist",
    ],
  }),
  check({
    id: "W1-GUI:core-flow-review-intake",
    task: "W1-GUI",
    name: "Wave 1 productized core flow manual review intake contract",
    command: node("tools/release/w1-core-flow-review-intake.test.mjs"),
    coverage: [
      "new_user",
      "prediction",
      "claim",
      "upgrade",
      "wave1_gui_evidence",
      "wave1_gui_review_intake",
      "release_checklist",
    ],
  }),
  check({
    id: "W2-GUI:post-match-share-band-layout",
    task: "W2-GUI",
    name: "post-match share band portrait layout guard",
    command: tsx("tools/client-tests/features/app/PostMatchShareBandLayout.test.mjs"),
    coverage: [
      "social_poster",
      "group_share",
      "friend_pk",
      "leaderboard",
      "ad_double_reward",
      "ux_game_feel_evidence",
    ],
  }),
  check({
    id: "UX-GUI:game-feel-evidence",
    task: "UX-GUI",
    name: "UX02 Player Home game-feel evidence index and redaction gate",
    command: node("tools/release/ux-game-feel-evidence-index.test.mjs"),
    coverage: ["upgrade", "ux_game_feel_evidence", "release_checklist"],
  }),
  check({
    id: "UX-GUI:game-feel-review-intake",
    task: "UX-GUI",
    name: "UX02 Player Home game-feel manual review intake contract",
    command: node("tools/release/ux-game-feel-review-intake.test.mjs"),
    coverage: ["ux_game_feel_evidence", "ux_game_feel_review_intake", "release_checklist"],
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
    id: "W0-01:index-manifest",
    task: "W0-01",
    name: "CloudBase live index manifest",
    command: node("cloudbase/database/w0-01-index-manifest.test.mjs"),
    coverage: ["live_index_manifest"],
  }),
  check({
    id: "W0-01:live-preflight",
    task: "W0-01",
    name: "CloudBase live smoke preflight",
    command: node("tools/seed/w0-01-cloudbase-live-smoke-preflight.test.mjs"),
    coverage: ["live_index_manifest"],
  }),
  check({
    id: "W0-01:live-suite",
    task: "W0-01",
    name: "CloudBase live smoke suite runner and redaction",
    command: node("tools/seed/w0-01-cloudbase-live-smoke-suite.test.mjs"),
    coverage: ["live_smoke_suite"],
  }),
  check({
    id: "W0-01:live-evidence-index",
    task: "W0-01",
    name: "CloudBase live evidence index and redaction gate",
    command: node("tools/release/w0-01-cloudbase-live-evidence-index.test.mjs"),
    coverage: ["live_index_manifest", "live_smoke_suite", "cloudbase_live_evidence", "release_checklist"],
  }),
  check({
    id: "W0-01:live-smoke-report-intake",
    task: "W0-01",
    name: "CloudBase live smoke report intake contract",
    command: node("tools/release/w0-01-live-smoke-report-intake.test.mjs"),
    coverage: ["cloudbase_live_evidence", "live_smoke_report_intake", "release_checklist"],
  }),
  check({
    id: "W0-01:live-review-intake",
    task: "W0-01",
    name: "CloudBase live evidence manual review intake contract",
    command: node("tools/release/w0-01-cloudbase-live-review-intake.test.mjs"),
    coverage: [
      "cloudbase_live_evidence",
      "live_smoke_report_intake",
      "cloudbase_live_review_intake",
      "release_checklist",
    ],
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
    id: "W0-02:live-sample-helper",
    task: "W0-02",
    name: "data source live sample helper and redaction",
    command: node("tools/seed/w0-02-live-sample.test.mjs"),
    coverage: ["data_source_live_sample"],
  }),
  check({
    id: "W0-02:live-evidence-index",
    task: "W0-02",
    name: "data source live evidence index and redaction gate",
    command: node("tools/release/w0-02-data-source-live-evidence-index.test.mjs"),
    coverage: ["data_source_live_sample", "data_source_live_evidence", "release_checklist"],
  }),
  check({
    id: "W0-02:live-sample-report-intake",
    task: "W0-02",
    name: "data source live sample report intake contract",
    command: node("tools/release/w0-02-live-sample-report-intake.test.mjs"),
    coverage: ["data_source_live_evidence", "data_source_report_intake", "release_checklist"],
  }),
  check({
    id: "W0-02:live-sample-review-intake",
    task: "W0-02",
    name: "data source live sample owner review intake contract",
    command: node("tools/release/w0-02-data-source-live-review-intake.test.mjs"),
    coverage: [
      "data_source_live_evidence",
      "data_source_report_intake",
      "data_source_review_intake",
      "release_checklist",
    ],
  }),
  check({
    id: "W0:external-readiness-snapshot",
    task: "W0",
    name: "Wave 0 external input readiness snapshot",
    command: node("tools/release/w0-external-readiness-snapshot.test.mjs"),
    coverage: [
      "cloudbase_live_evidence",
      "data_source_live_evidence",
      "external_readiness_snapshot",
      "release_checklist",
    ],
  }),
  check({
    id: "W0:external-readiness-env-probe",
    task: "W0",
    name: "Wave 0 external input environment readiness probe",
    command: node("tools/release/w0-external-readiness-env-probe.test.mjs"),
    coverage: [
      "cloudbase_live_evidence",
      "data_source_live_evidence",
      "external_readiness_snapshot",
      "external_readiness_env_probe",
      "release_checklist",
    ],
  }),
  check({
    id: "W0:external-readiness-currentness",
    task: "W0",
    name: "Wave 0 external readiness currentness gate",
    command: node("tools/release/w0-external-readiness-currentness.test.mjs"),
    coverage: [
      "cloudbase_live_evidence",
      "data_source_live_evidence",
      "external_readiness_snapshot",
      "external_readiness_env_probe",
      "external_readiness_currentness",
      "release_checklist",
    ],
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
    id: "W2-01:poster-runtime-flow",
    task: "W2-01",
    name: "client poster runtime generate save share flow",
    command: tsx("tools/client-tests/features/social/PosterRuntimeFlow.test.mjs"),
    coverage: ["social_poster", "poster_runtime"],
  }),
  check({
    id: "W3-03:poster-disaster",
    task: "W3-03",
    name: "poster save unavailable disaster fallback",
    command: tsx("cloudbase/functions/poster/w3-03-poster-disaster.test.mjs"),
    coverage: ["social_poster", "poster_runtime", "disaster_fallback"],
  }),
  check({
    id: "M09",
    task: "M09",
    name: "group prediction share and rank",
    command: tsx("cloudbase/functions/social/m09-social.test.mjs"),
    coverage: ["prediction", "group_share"],
  }),
  check({
    id: "W2-02:auth-session",
    task: "W2-02",
    name: "auth login stores wechat session key for group decrypt",
    command: tsx("cloudbase/functions/auth/w2-02-auth-session.test.mjs"),
    coverage: ["auth", "group_context"],
  }),
  check({
    id: "M18:group-context",
    task: "M18",
    name: "wechat group context resolution and fallback",
    command: tsx("cloudbase/functions/social/m18-group-context.test.mjs"),
    coverage: ["group_share", "group_context"],
  }),
  check({
    id: "W2-02:group-context-runtime",
    task: "W2-02",
    name: "client group context runtime fallback",
    command: tsx("tools/client-tests/features/social/GroupContextRuntime.test.mjs"),
    coverage: ["group_share", "group_context"],
  }),
  check({
    id: "W2-02:group-rank-runtime-flow",
    task: "W2-02",
    name: "client group rank runtime display and fallback copy",
    command: tsx("tools/client-tests/features/social/GroupPredictionRuntimeFlow.test.mjs"),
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
    id: "W2-03:pk-opponent-flow",
    task: "W2-03",
    name: "client friend PK opponent candidate flow",
    command: tsx("tools/client-tests/features/social/FriendPkOpponentFlow.test.mjs"),
    coverage: ["friend_pk", "pk_opponents"],
  }),
  check({
    id: "W2-03:pk-gui-evidence",
    task: "W2-03",
    name: "PK opponent GUI evidence index and redaction gate",
    command: node("tools/release/w2-03-pk-gui-evidence-index.test.mjs"),
    coverage: ["friend_pk", "pk_opponents", "pk_gui_evidence", "platform_evidence"],
  }),
  check({
    id: "W2-03:pk-gui-review-intake",
    task: "W2-03",
    name: "PK opponent GUI manual review intake contract",
    command: node("tools/release/w2-03-pk-gui-review-intake.test.mjs"),
    coverage: [
      "friend_pk",
      "pk_opponents",
      "pk_gui_evidence",
      "pk_gui_review_intake",
      "platform_evidence",
      "release_checklist",
    ],
  }),
  check({
    id: "M11",
    task: "M11",
    name: "leaderboard MVP",
    command: tsx("cloudbase/functions/leaderboard/m11-leaderboard.test.mjs"),
    coverage: ["leaderboard"],
  }),
  check({
    id: "W2-04:leaderboard-cache",
    task: "W2-04",
    name: "leaderboard daily cached recalculation",
    command: tsx("cloudbase/functions/leaderboard/w2-04-cached-recalculation.test.mjs"),
    coverage: ["leaderboard"],
  }),
  check({
    id: "W2-04:leaderboard-runtime-flow",
    task: "W2-04",
    name: "client leaderboard runtime display and fallback copy",
    command: tsx("tools/client-tests/features/social/LeaderboardRuntimeFlow.test.mjs"),
    coverage: ["leaderboard"],
  }),
  check({
    id: "W3-01:leaderboard-guards",
    task: "W3-01",
    name: "leaderboard abnormal score guard",
    command: tsx("cloudbase/functions/leaderboard/w3-01-leaderboard-guards.test.mjs"),
    coverage: ["leaderboard", "anti_cheat"],
  }),
  check({
    id: "W3-03:leaderboard-disaster",
    task: "W3-03",
    name: "leaderboard unavailable disaster fallback",
    command: tsx("cloudbase/functions/leaderboard/w3-03-leaderboard-disaster.test.mjs"),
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
    id: "W3-03:ad-disaster",
    task: "W3-03",
    name: "rewarded video server disaster fallback",
    command: tsx("cloudbase/functions/ad/w3-03-ad-disaster.test.mjs"),
    coverage: ["ad_double_reward", "disaster_fallback"],
  }),
  check({
    id: "W3-04:loadtest-profile",
    task: "W3-04",
    name: "100k hot match loadtest dry-run profile",
    command: node("tools/loadtest/w3-04-loadtest-profile.test.mjs"),
    coverage: ["settlement", "idempotency"],
  }),
  check({
    id: "W3-04:staging-load-evidence",
    task: "W3-04",
    name: "staging 100k loadtest evidence index and redaction gate",
    command: node("tools/release/w3-04-staging-load-evidence-index.test.mjs"),
    coverage: ["settlement", "idempotency", "staging_load_evidence"],
  }),
  check({
    id: "W3-04:staging-load-review-intake",
    task: "W3-04",
    name: "staging 100k loadtest manual review intake contract",
    command: node("tools/release/w3-04-staging-load-review-intake.test.mjs"),
    coverage: [
      "settlement",
      "idempotency",
      "staging_load_evidence",
      "staging_load_review_intake",
    ],
  }),
  check({
    id: "W2-05:subscribe-placeholder",
    task: "W2-05",
    name: "settlement reminder subscribe placeholder",
    command: tsx("cloudbase/functions/subscribe/w2-05-subscribe-placeholder.test.mjs"),
    coverage: ["subscribe_reminder"],
  }),
  check({
    id: "W2-05:subscribe-view-model",
    task: "W2-05",
    name: "settlement reminder subscribe view model",
    command: tsx("tools/client-tests/features/subscribe/SettlementReminderSubscribeViewModel.test.mjs"),
    coverage: ["subscribe_reminder", "feature_flags"],
  }),
  check({
    id: "W2-05:subscribe-runtime-flow",
    task: "W2-05",
    name: "settlement reminder runtime authorization and app entry",
    command: tsx("tools/client-tests/features/subscribe/SettlementReminderRuntimeFlow.test.mjs"),
    coverage: ["subscribe_reminder", "feature_flags", "platform_evidence"],
  }),
  check({
    id: "M13",
    task: "M13",
    name: "feature flags and compliance gates",
    command: tsx("cloudbase/functions/config/m13-feature-flags.test.mjs"),
    coverage: ["feature_flags"],
  }),
  check({
    id: "W0-03",
    task: "W0-03",
    name: "client config freeze for review, gray, and production",
    command: tsx("cloudbase/functions/config/w0-03-client-config-freeze.test.mjs"),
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
    id: "W4-02:client-compliance-copy",
    task: "W4-02",
    name: "client compliance copy boundary",
    command: tsx("tools/client-tests/features/app/ComplianceCopyBoundary.test.mjs"),
    coverage: ["release_checklist", "compliance_copy", "feature_flags"],
  }),
  check({
    id: "W4-02:remote-switch-closure",
    task: "W4-02",
    name: "client remote switch closure gate",
    command: tsx("tools/client-tests/features/app/RemoteSwitchClosure.test.mjs"),
    coverage: [
      "release_checklist",
      "remote_switch_closure",
      "feature_flags",
      "platform_evidence",
    ],
  }),
  check({
    id: "W4-01:build-matrix",
    task: "W4-01",
    name: "review gray production build matrix",
    command: node("tools/build/w4-01-build-matrix.test.mjs"),
    coverage: ["feature_flags", "client_contracts"],
  }),
  check({
    id: "W4-02:rc-checklist",
    task: "W4-02",
    name: "launch RC checklist and risk ledger",
    command: node("tools/release/w4-02-rc-checklist.test.mjs"),
    coverage: ["feature_flags", "release_checklist"],
  }),
  check({
    id: "W4-02:platform-evidence-index",
    task: "W4-02",
    name: "platform evidence index and redaction gate",
    command: node("tools/release/w4-02-platform-evidence-index.test.mjs"),
    coverage: ["platform_evidence", "release_checklist"],
  }),
  check({
    id: "W4-02:platform-evidence-review-intake",
    task: "W4-02",
    name: "platform evidence manual review intake contract",
    command: node("tools/release/w4-02-platform-evidence-review-intake.test.mjs"),
    coverage: [
      "platform_evidence",
      "platform_evidence_review_intake",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-ops-closure-readiness",
    task: "W4-02",
    name: "W3/W4 ops evidence closure readiness",
    command: node("tools/release/v1-launch-ops-closure-readiness.test.mjs"),
    coverage: [
      "telemetry_live_evidence",
      "staging_load_evidence",
      "platform_evidence",
      "ops_closure_readiness",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-ops-review-draft-pack",
    task: "W4-02",
    name: "W3/W4 ops owner review draft pack",
    command: node("tools/release/v1-launch-ops-review-draft-pack.test.mjs"),
    coverage: [
      "telemetry_live_review_intake",
      "staging_load_review_intake",
      "platform_evidence_review_intake",
      "ops_review_draft_pack",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-ops-submission-integrity",
    task: "W4-02",
    name: "W3/W4 ops owner submission integrity",
    command: node("tools/release/v1-launch-ops-submission-integrity.test.mjs"),
    coverage: [
      "telemetry_live_review_intake",
      "staging_load_review_intake",
      "platform_evidence_review_intake",
      "ops_review_draft_pack",
      "ops_closure_readiness",
      "ops_submission_integrity",
      "release_checklist",
    ],
  }),
  check({
    id: "W0:external-review-draft-pack",
    task: "W0",
    name: "W0 external owner review draft pack",
    command: node("tools/release/v1-launch-w0-external-review-draft-pack.test.mjs"),
    coverage: [
      "live_smoke_report_intake",
      "cloudbase_live_review_intake",
      "data_source_report_intake",
      "data_source_review_intake",
      "w0_external_review_draft_pack",
      "release_checklist",
    ],
  }),
  check({
    id: "W0:external-submission-integrity",
    task: "W0",
    name: "W0 external owner submission integrity",
    command: node("tools/release/v1-launch-w0-external-submission-integrity.test.mjs"),
    coverage: [
      "live_smoke_report_intake",
      "cloudbase_live_review_intake",
      "data_source_report_intake",
      "data_source_review_intake",
      "w0_external_review_draft_pack",
      "w0_external_closure_readiness",
      "w0_external_submission_integrity",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-ops-decision-draft-pack",
    task: "W4-02",
    name: "OPS M17 and release decision draft pack",
    command: node("tools/release/v1-launch-ops-decision-draft-pack.test.mjs"),
    coverage: [
      "m17_mapping_review_intake",
      "m17_ops_closure_readiness",
      "release_owner_downgrade_intake",
      "release_decision_guard",
      "ops_decision_draft_pack",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-ops-decision-submission-integrity",
    task: "W4-02",
    name: "OPS M17 and release decision submission integrity",
    command: node("tools/release/v1-launch-ops-decision-submission-integrity.test.mjs"),
    coverage: [
      "m17_mapping_review_intake",
      "m17_ops_closure_readiness",
      "release_owner_downgrade_intake",
      "release_decision_guard",
      "ops_decision_draft_pack",
      "ops_decision_submission_integrity",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-submission-readiness-index",
    task: "W4-02",
    name: "v1 aggregate submission readiness index",
    command: node("tools/release/v1-launch-submission-readiness-index.test.mjs"),
    coverage: [
      "gui_submission_integrity",
      "w0_external_submission_integrity",
      "ops_submission_integrity",
      "ops_decision_submission_integrity",
      "submission_readiness_index",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-closure-readiness-index",
    task: "W4-02",
    name: "v1 aggregate closure readiness index",
    command: node("tools/release/v1-launch-closure-readiness-index.test.mjs"),
    coverage: [
      "gui_closure_readiness",
      "w0_external_closure_readiness",
      "ops_closure_readiness",
      "m17_ops_closure_readiness",
      "closure_readiness_index",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-release-safety-scan",
    task: "W4-02",
    name: "v1 release artifact safety scan",
    command: node("tools/release/v1-launch-release-safety-scan.test.mjs"),
    coverage: [
      "release_safety_scan",
      "launch_completion_audit",
      "release_artifact_freshness",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:release-owner-downgrade-intake",
    task: "W4-02",
    name: "release owner downgrade manual review intake contract",
    command: node("tools/release/w4-02-release-owner-downgrade-intake.test.mjs"),
    coverage: [
      "release_owner_downgrade_intake",
      "release_decision_guard",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:owner-review-template-pack",
    task: "W4-02",
    name: "owner review template pack",
    command: node("tools/release/w4-02-owner-review-template-pack.test.mjs"),
    coverage: [
      "owner_review_template_pack",
      "release_owner_handoff",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-blocker-crosswalk",
    task: "W4-02",
    name: "v1 launch blocker crosswalk",
    command: node("tools/release/v1-launch-blocker-crosswalk.test.mjs"),
    coverage: [
      "launch_blocker_crosswalk",
      "launch_completion_audit",
      "owner_review_template_pack",
      "release_owner_handoff",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-action-queue",
    task: "W4-02",
    name: "v1 launch owner action queue",
    command: node("tools/release/v1-launch-action-queue.test.mjs"),
    coverage: [
      "launch_action_queue",
      "launch_blocker_crosswalk",
      "launch_completion_audit",
      "owner_review_template_pack",
      "release_owner_handoff",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-owner-next-actions",
    task: "W4-02",
    name: "v1 launch owner next actions board",
    command: node("tools/release/v1-launch-owner-next-actions.test.mjs"),
    coverage: [
      "owner_next_actions",
      "launch_action_queue",
      "launch_completion_audit",
      "release_owner_handoff",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-local-ready-slice",
    task: "W4-02",
    name: "v1 launch local ready owner slice",
    command: node("tools/release/v1-launch-local-ready-slice.test.mjs"),
    coverage: [
      "local_ready_slice",
      "owner_next_actions",
      "launch_action_queue",
      "launch_completion_audit",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-blocking-input-request-pack",
    task: "W4-02",
    name: "v1 launch blocking input request pack",
    command: node("tools/release/v1-launch-blocking-input-request-pack.test.mjs"),
    coverage: [
      "blocking_input_request_pack",
      "owner_next_actions",
      "local_ready_slice",
      "launch_completion_audit",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-blocking-input-request-pack-freshness",
    task: "W4-02",
    name: "v1 launch blocking input request pack freshness",
    command: node(
      "tools/release/v1-launch-blocking-input-request-pack-freshness.test.mjs",
    ),
    coverage: [
      "blocking_input_request_pack_freshness",
      "blocking_input_request_pack",
      "release_owner_handoff",
      "release_review_snapshot",
      "launch_completion_audit",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-harness-blocker-sync",
    task: "W4-02",
    name: "v1 launch harness blocker sync",
    command: node("tools/release/v1-launch-harness-blocker-sync.test.mjs"),
    coverage: [
      "harness_blocker_sync",
      "launch_completion_audit",
      "release_decision_guard",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-no-writeback-chain",
    task: "W4-02",
    name: "v1 launch no-writeback consistency chain",
    command: node("tools/release/v1-launch-no-writeback-chain.test.mjs"),
    coverage: [
      "no_writeback_chain",
      "submission_readiness_index",
      "closure_readiness_index",
      "release_owner_handoff",
      "release_review_snapshot",
      "launch_completion_audit",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-owner-command-integrity",
    task: "W4-02",
    name: "v1 launch owner command integrity",
    command: node("tools/release/v1-launch-owner-command-integrity.test.mjs"),
    coverage: [
      "owner_command_integrity",
      "release_owner_handoff",
      "launch_action_queue",
      "owner_next_actions",
      "local_ready_slice",
      "launch_completion_audit",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-gui-tooling-readiness",
    task: "W4-02",
    name: "v1 launch E owner GUI tooling readiness",
    command: node("tools/release/v1-launch-gui-tooling-readiness.test.mjs"),
    coverage: [
      "gui_tooling_readiness",
      "wave1_gui_evidence",
      "ux_game_feel_evidence",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-gui-tooling-currentness",
    task: "W4-02",
    name: "v1 launch E owner GUI tooling currentness",
    command: node("tools/release/v1-launch-gui-tooling-currentness.test.mjs"),
    coverage: [
      "gui_tooling_currentness",
      "gui_tooling_readiness",
      "wave1_gui_evidence",
      "ux_game_feel_evidence",
      "release_checklist",
    ],
  }),
  check({
    id: "W0:external-closure-readiness",
    task: "W0",
    name: "W0 external live closure readiness",
    command: node("tools/release/w0-external-closure-readiness.test.mjs"),
    coverage: [
      "w0_external_closure_readiness",
      "external_readiness_snapshot",
      "cloudbase_live_evidence",
      "live_smoke_report_intake",
      "cloudbase_live_review_intake",
      "data_source_live_evidence",
      "data_source_report_intake",
      "data_source_review_intake",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-gui-evidence-preflight",
    task: "W4-02",
    name: "v1 launch E owner GUI evidence preflight",
    command: node("tools/release/v1-launch-gui-evidence-preflight.test.mjs"),
    coverage: [
      "gui_evidence_preflight",
      "local_ready_slice",
      "wave1_gui_evidence",
      "ux_game_feel_evidence",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-gui-owner-checklist",
    task: "W4-02",
    name: "v1 launch E owner GUI capture checklist",
    command: node("tools/release/v1-launch-gui-owner-checklist.test.mjs"),
    coverage: [
      "gui_owner_checklist",
      "gui_evidence_preflight",
      "wave1_gui_evidence",
      "ux_game_feel_evidence",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-gui-review-draft-pack",
    task: "W4-02",
    name: "v1 launch E owner GUI review draft pack",
    command: node("tools/release/v1-launch-gui-review-draft-pack.test.mjs"),
    coverage: [
      "gui_review_draft_pack",
      "gui_owner_checklist",
      "owner_review_template_pack",
      "wave1_gui_review_intake",
      "ux_game_feel_review_intake",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-gui-submission-integrity",
    task: "W4-02",
    name: "v1 launch E owner GUI submission integrity",
    command: node("tools/release/v1-launch-gui-submission-integrity.test.mjs"),
    coverage: [
      "gui_submission_integrity",
      "gui_review_draft_pack",
      "gui_closure_readiness",
      "wave1_gui_review_intake",
      "ux_game_feel_review_intake",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:v1-gui-closure-readiness",
    task: "W4-02",
    name: "v1 launch E owner GUI closure readiness",
    command: node("tools/release/v1-launch-gui-closure-readiness.test.mjs"),
    coverage: [
      "gui_closure_readiness",
      "gui_owner_checklist",
      "wave1_gui_evidence",
      "wave1_gui_review_intake",
      "ux_game_feel_evidence",
      "ux_game_feel_review_intake",
      "release_checklist",
    ],
  }),
  check({
    id: "OPS-01:m17-ops-closure-readiness",
    task: "OPS-01",
    name: "M17 OPS closure readiness",
    command: node("tools/release/m17-ops-closure-readiness.test.mjs"),
    coverage: [
      "m17_ops_closure_readiness",
      "m17_mapping_review_intake",
      "m17_dryrun_readiness_guard",
      "launch_completion_audit",
    ],
  }),
  check({
    id: "W4-02:v1-doc-sync",
    task: "W4-02",
    name: "v1 launch docs sync with owner gates",
    command: node("tools/release/v1-launch-doc-sync.test.mjs"),
    coverage: [
      "launch_doc_sync",
      "launch_action_queue",
      "owner_next_actions",
      "local_ready_slice",
    ],
  }),
  check({
    id: "W4-02:readiness-summary",
    task: "W4-02",
    name: "launch readiness summary and no-go queue",
    command: node("tools/release/w4-02-readiness-summary.test.mjs"),
    coverage: ["release_readiness_summary", "release_checklist"],
  }),
  check({
    id: "W4-02:owner-handoff",
    task: "W4-02",
    name: "launch owner handoff package",
    command: node("tools/release/w4-02-owner-handoff.test.mjs"),
    coverage: ["release_owner_handoff", "release_checklist"],
  }),
  check({
    id: "W4-02:artifact-freshness",
    task: "W4-02",
    name: "release artifact freshness and rollover consistency",
    command: node("tools/release/w4-02-artifact-freshness.test.mjs"),
    coverage: [
      "release_artifact_freshness",
      "release_owner_handoff",
      "release_review_snapshot",
      "release_decision_guard",
      "launch_completion_audit",
      "launch_blocker_crosswalk",
    ],
  }),
  check({
    id: "W4-02:review-snapshot",
    task: "W4-02",
    name: "daily launch review snapshot",
    command: node("tools/release/w4-02-review-snapshot.test.mjs"),
    coverage: ["release_review_snapshot", "release_checklist"],
  }),
  check({
    id: "W4-02:v1-review-window-currentness",
    task: "W4-02",
    name: "v1 launch review window currentness",
    command: node("tools/release/v1-launch-review-window-currentness.test.mjs"),
    coverage: [
      "review_window_currentness",
      "release_review_snapshot",
      "release_decision_guard",
      "launch_completion_audit",
      "release_checklist",
    ],
  }),
  check({
    id: "W4-02:release-decision-guard",
    task: "W4-02",
    name: "release decision consistency guard",
    command: node("tools/release/w4-02-release-decision-guard.test.mjs"),
    coverage: ["release_decision_guard", "release_checklist"],
  }),
  check({
    id: "W4-02:v1-completion-audit",
    task: "W4-02",
    name: "v1 launch completion audit",
    command: node("tools/release/v1-launch-completion-audit.test.mjs"),
    coverage: [
      "launch_completion_audit",
      "release_decision_guard",
      "release_checklist",
    ],
  }),
  check({
    id: "OPS-01:m17-mapping-review-intake",
    task: "OPS-01",
    name: "M17 Feishu mapping review intake contract",
    command: node("tools/release/m17-mapping-review-intake.test.mjs"),
    coverage: ["m17_mapping_review_intake", "release_checklist"],
  }),
  check({
    id: "OPS-02:m17-dryrun-readiness-guard",
    task: "OPS-02",
    name: "M17 Dry Run readiness guard",
    command: node("tools/release/m17-dryrun-readiness-guard.test.mjs"),
    coverage: [
      "m17_mapping_review_intake",
      "m17_dryrun_readiness_guard",
      "release_checklist",
    ],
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
