import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchBlockingInputRequestPack,
  filterV1LaunchBlockingInputRequestPackByOwner,
} from "./v1-launch-blocking-input-request-pack.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const packPath = path.join(
  repoRoot,
  "ops/release/v1-launch-blocking-input-request-pack.json",
);
const scriptPath = path.join(
  __dirname,
  "v1-launch-blocking-input-request-pack.mjs",
);
const execFileAsync = promisify(execFile);

const unsafePatterns = [
  /API_FOOTBALL_KEY/,
  /FOOTBALL_DATA_TOKEN/,
  /TCB_ENV/,
  /ops\/playtest\/.*\/evidence\//i,
  /\/Users\/[^"'\s]+/i,
  /\b1[3-9][0-9]{9}\b/,
  /\b(?:openid|unionid|session_key)\s*[:=]\s*[A-Za-z0-9_-]{8,}/i,
  /FIFA|World Cup|投注|下注|博彩/,
];

const expectedReviewWindowCurrentness = {
  sourcePath: "ops/release/v1-launch-review-window-currentness.json",
  status: "review_window_recheck_required",
  checkedAt: "2026-05-24T09:00:00+08:00",
  priorRecommendedNextReviewAt: "2026-05-21T18:00:00+08:00",
  priorRecommendationElapsed: true,
  recommendedNextReviewAt: "2026-05-24T18:00:00+08:00",
  keepsNoGo: true,
  stillNoGo: true,
};

function requestById(pack, requestId) {
  return pack.requests.find((request) => request.requestId === requestId);
}

async function main() {
  const pack = await buildV1LaunchBlockingInputRequestPack({ repoRoot });
  const persisted = JSON.parse(await readFile(packPath, "utf8"));
  const releaseGuard = JSON.parse(
    await readFile(
      path.join(repoRoot, "ops/release/w4-02-release-decision-guard.json"),
      "utf8",
    ),
  );

  assert.deepEqual(persisted, pack);
  assert.equal(pack.version, "v1-launch-blocking-input-request-pack-20260523");
  assert.equal(pack.project, "夏日足球杯");
  assert.equal(pack.releaseDate, "2026-06-11");
  assert.equal(pack.generatedAt, "2026-05-23T16:30:00.000+08:00");
  assert.equal(pack.status, "blocking_inputs_open");
  assert.equal(pack.policy.redactedRequestPackOnly, true);
  assert.equal(pack.policy.rawEvidenceCommitted, false);
  assert.equal(pack.policy.generatedReportsAreNotEvidence, true);
  assert.equal(pack.policy.doesNotCloseRequirements, true);
  assert.equal(pack.policy.safeForOwnerDispatch, true);
  assert.equal(pack.policy.noCredentialDoesNotMeanNoPrivateInput, true);
  assert.equal(pack.policy.sourceOfTruth, "ops/release/v1-launch-completion-audit.json");
  assert.deepEqual(pack.generatedFrom, [
    "ops/release/v1-launch-completion-audit.json",
    "ops/release/v1-launch-owner-next-actions.json",
    "ops/release/v1-launch-local-ready-slice.json",
  ]);

  assert.deepEqual(pack.summary, {
    requestCount: 9,
    ownerCount: 7,
    externalInputRequestCount: 2,
    manualEvidenceRequestCount: 2,
    privateInputRequestCount: 1,
    dependencyWaitingRequestCount: 4,
    releaseDecisionRequestCount: 1,
    readyWithoutPrivateInputRequestIds: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
    ],
    privateInputRequiredRequestIds: ["ops_m17_mapping_review"],
    blockedByExternalInputRequestIds: [
      "cloudbase_live_smoke",
      "data_source_live_sample",
    ],
    waitingOnDependencyRequestIds: [
      "required_platform_flows",
      "telemetry_live",
      "staging_load_test",
      "release_decision_guard",
    ],
    allRequestsHaveOwnerDispatchCommand: true,
    allRequestsHaveRecordBoundary: true,
    allRequestsAreRedacted: true,
    noCredentialDoesNotMeanNoPrivateInput: true,
    stillNoGo: true,
  });

  assert.deepEqual(
    pack.requests.map((request) => request.requestId),
    [
      "cloudbase_live_smoke",
      "data_source_live_sample",
      "wave1_gui_evidence",
      "ux_game_feel_review",
      "required_platform_flows",
      "telemetry_live",
      "staging_load_test",
      "ops_m17_mapping_review",
      "release_decision_guard",
    ],
  );
  assert.deepEqual(
    pack.requests.map((request) => request.owner),
    ["C", "D", "E", "E", "release owner", "观测负责人", "压测负责人", "A", "release owner"],
  );

  const cloudbase = requestById(pack, "cloudbase_live_smoke");
  assert.equal(cloudbase.requestType, "external_input");
  assert.deepEqual(cloudbase.requiredInputKinds, ["CloudBase environment id"]);
  assert.equal(cloudbase.requiredPrivateInput, false);
  assert.equal(cloudbase.ownerDispatchCommand, "node tools/release/v1-launch-owner-next-actions.mjs --print --owner C");
  assert.equal(
    cloudbase.safeRequestSummary.includes("dev/staging CloudBase environment"),
    true,
  );
  assert.equal(cloudbase.dependencyRequirementIds.length, 0);

  const dataSource = requestById(pack, "data_source_live_sample");
  assert.equal(dataSource.requestType, "external_input");
  assert.deepEqual(dataSource.requiredInputKinds, ["provider credential env"]);
  assert.equal(dataSource.ownerDispatchCommand, "node tools/release/v1-launch-owner-next-actions.mjs --print --owner D");

  const wave1 = requestById(pack, "wave1_gui_evidence");
  assert.equal(wave1.requestType, "manual_evidence");
  assert.deepEqual(wave1.requiredInputKinds, ["fresh Cocos/WDT 720x1280 GUI evidence"]);
  assert.equal(wave1.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");
  assert.equal(wave1.ownerDispatchCommand, "node tools/release/v1-launch-local-ready-slice.mjs --print --owner E");
  assert.deepEqual(wave1.minimumEvidenceOutputs, [
    "ops/release/w1-core-flow-review-intake-result.json",
    "ops/release/ux-game-feel-review-intake-result.json",
  ]);

  const ux = requestById(pack, "ux_game_feel_review");
  assert.equal(ux.requestType, "manual_evidence");
  assert.equal(ux.freshReviewNotBefore, "2026-05-22T00:00:00+08:00");

  const ops = requestById(pack, "ops_m17_mapping_review");
  assert.equal(ops.requestType, "private_input");
  assert.equal(ops.requiredPrivateInput, true);
  assert.deepEqual(ops.requiredInputKinds, ["private M17 mapping source"]);
  assert.equal(ops.ownerDispatchCommand, "node tools/release/v1-launch-local-ready-slice.mjs --print --owner A");
  assert.equal(
    ops.recordBoundary.doNotRecord.includes("private mapping table"),
    true,
  );

  const telemetry = requestById(pack, "telemetry_live");
  assert.equal(telemetry.requestType, "dependency_waiting");
  assert.deepEqual(telemetry.dependencyRequirementIds, ["cloudbase_live_smoke"]);

  const releaseGate = requestById(pack, "release_decision_guard");
  assert.equal(releaseGate.requestType, "release_decision");
  assert.equal(releaseGate.requiredPrivateInput, true);
  assert.equal(
    releaseGate.dependencyRequirementIds.includes("ops_m17_mapping_review"),
    true,
  );
  assert.equal(
    releaseGate.safeRequestSummary.includes("Close or accepted-downgrade"),
    true,
  );
  assert.deepEqual(
    releaseGate.reviewWindowCurrentness,
    expectedReviewWindowCurrentness,
  );
  assert.equal(
    releaseGate.reviewWindowCurrentness.recommendedNextReviewAt,
    "2026-05-24T18:00:00+08:00",
  );
  assert.equal(releaseGate.reviewWindowCurrentness.stillNoGo, true);
  assert.equal(
    releaseGate.reviewWindowStaleness.recommendedNextReviewAt,
    "2026-05-21T18:00:00+08:00",
  );
  assert.deepEqual(
    releaseGate.releaseOwnerDowngradeGuard,
    releaseGuard.releaseOwnerDowngradeGuard,
    "blocking input release request should expose structured release-owner downgrade guard data",
  );

  const serialized = JSON.stringify(pack);
  for (const pattern of unsafePatterns) {
    assert.equal(
      pattern.test(serialized),
      false,
      `blocking input request pack should not expose ${pattern}`,
    );
  }

  const { stdout: ownerEStdout } = await execFileAsync(
    process.execPath,
    [scriptPath, "--print", "--owner", "E"],
    {
      cwd: repoRoot,
      maxBuffer: 1024 * 1024 * 4,
    },
  );
  const ownerEPrint = JSON.parse(ownerEStdout);
  assert.deepEqual(
    ownerEPrint.requests.map((request) => request.requestId),
    ["wave1_gui_evidence", "ux_game_feel_review"],
  );
  assert.deepEqual(ownerEPrint.summary, {
    requestCount: 2,
    ownerCount: 1,
    externalInputRequestCount: 0,
    manualEvidenceRequestCount: 2,
    privateInputRequestCount: 0,
    dependencyWaitingRequestCount: 0,
    releaseDecisionRequestCount: 0,
    readyWithoutPrivateInputRequestIds: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
    ],
    privateInputRequiredRequestIds: [],
    blockedByExternalInputRequestIds: [],
    waitingOnDependencyRequestIds: [],
    allRequestsHaveOwnerDispatchCommand: true,
    allRequestsHaveRecordBoundary: true,
    allRequestsAreRedacted: true,
    noCredentialDoesNotMeanNoPrivateInput: true,
    stillNoGo: true,
  });

  const filteredByOwner = filterV1LaunchBlockingInputRequestPackByOwner(pack, "A");
  assert.deepEqual(
    filteredByOwner.requests.map((request) => request.requestId),
    ["ops_m17_mapping_review"],
  );

  console.log("V1 launch blocking input request pack passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
