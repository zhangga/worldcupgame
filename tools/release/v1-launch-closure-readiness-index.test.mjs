import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchClosureReadinessIndex,
} from "./v1-launch-closure-readiness-index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-closure-readiness-index.json",
);
const scriptPath = path.join(
  __dirname,
  "v1-launch-closure-readiness-index.mjs",
);
const execFileAsync = promisify(execFile);

const GUARD_PATHS = [
  "ops/release/v1-launch-gui-closure-readiness.json",
  "ops/release/w0-external-closure-readiness.json",
  "ops/release/v1-launch-ops-closure-readiness.json",
  "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
];
const GUARD_IDS = [
  "gui_closure_readiness",
  "w0_external_closure_readiness",
  "ops_closure_readiness",
  "m17_ops_closure_readiness",
];
const BLOCKED_REQUIREMENT_IDS = [
  "wave1_gui_evidence",
  "ux_game_feel_review",
  "cloudbase_live_smoke",
  "data_source_live_sample",
  "telemetry_live",
  "staging_load_test",
  "required_platform_flows",
  "ops_m17_mapping_review",
];
const EVIDENCE_REQUIREMENT_IDS = BLOCKED_REQUIREMENT_IDS.slice(0, 7);
const DRYRUN_REQUIREMENT_IDS = ["ops_m17_mapping_review"];
const SUBMISSION_READINESS_INDEX_PATH =
  "ops/release/v1-launch-submission-readiness-index.json";
const W0_EXTERNAL_CURRENTNESS_COMMAND =
  "node tools/release/w0-external-readiness-currentness.mjs --print";
const W0_EXTERNAL_CHECKED_PROBE_COMMAND =
  "node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print";
const W0_EXTERNAL_LEGACY_PROBE_COMMAND =
  "node tools/release/w0-external-readiness-snapshot.mjs --print";
const EXPECTED_RELEASE_SAFETY_SCAN_GUARD = {
  status: "pass",
  sourcePath: "ops/release/v1-launch-release-safety-scan.json",
  violationCount: 0,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
};
const EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD = {
  status: "pass",
  sourcePath: "ops/release/v1-launch-blocking-input-request-pack-freshness.json",
  requestCount: 9,
  blockingReasonCount: 0,
  noCredentialPrivateInputPolicyMatches: true,
  stillNoGo: true,
  canSatisfyReleaseGuard: true,
  blockingReasons: [],
};

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function acceptedEvidenceGuard(sourceGuard) {
  const guard = clone(sourceGuard);

  guard.status = "candidate_requirements_ready_for_owner_writeback";
  guard.requirements = guard.requirements.map((requirement) => ({
    ...requirement,
    status: "candidate_ready_for_evidence_index_update",
    resultExists: true,
    resultStatus: "accepted_for_evidence_index_update",
    canUpdateEvidenceIndex: true,
    canCloseRequirement: true,
    candidateEvidenceUpdateCount: 1,
    candidateUpdates: [
      {
        targetId: requirement.requirementId,
        status: "candidate_evidence_ready",
        outputRefs: [`synthetic/${requirement.requirementId}`],
        candidateEvidenceRef: {
          id: `synthetic_${requirement.requirementId}`,
          sourceType: "owner_signoff",
          result: "accepted",
          rawMediaCommitted: false,
        },
      },
    ],
    blockingReasons: [],
  }));
  guard.summary = {
    ...guard.summary,
    missingResultCount: 0,
    acceptedResultCount: guard.requirements.length,
    acceptedRequirementCount: guard.requirements.length,
    candidateEvidenceUpdateCount: guard.requirements.length,
    blockedRequirementIds: [],
    candidateRequirementIds: guard.requirements.map(
      (requirement) => requirement.requirementId,
    ),
    canUpdateEvidenceIndexes: true,
    canCloseGuiEvidenceRequirements: true,
    canCloseExternalLiveRequirements: true,
    canCloseOpsEvidenceRequirements: true,
    stillNoGo: true,
  };
  guard.updatePlan = {
    ...guard.updatePlan,
    canApplyAutomatically: false,
    requiresOwnerIndexWriteback: true,
  };

  return guard;
}

function acceptedM17Guard(sourceGuard) {
  const guard = clone(sourceGuard);

  guard.status = "candidate_mapping_result_ready";
  guard.summary = {
    ...guard.summary,
    resultPresent: true,
    resultStatus: "accepted_for_dryrun_review",
    acceptedReportUpdateCount: 4,
    blockedReasonCount: 0,
    canRegenerateDryRunGuard: true,
    canInviteDryRun: false,
    canExpand100Plus: false,
    stillNoGo: true,
  };
  guard.mappingResult = {
    ...guard.mappingResult,
    status: "candidate_ready_for_dryrun_guard_regeneration",
    resultExists: true,
    resultStatus: "accepted_for_dryrun_review",
    canUpdateDryRunReports: true,
    canCloseMappingBlocker: true,
    mappedRows: 20,
    requiredAnonymousCount: 20,
    missingAnonymousIds: [],
    duplicateAnonymousIds: [],
    acceptedFlowIds: [
      "feishu_private_mapping",
      "ops_record_smoke",
      "evidence_directory_privacy",
      "dryrun_invite_decision",
    ],
    acceptedReportUpdateCount: 4,
    blockingReasons: [],
  };
  guard.updatePlan = {
    ...guard.updatePlan,
    canApplyAutomatically: false,
    requiresOwnerReportWriteback: true,
    updateGroups: [
      {
        requirementId: "ops_m17_mapping_review",
        reportPaths: [
          "ops/playtest/m17-gray-rollout/m17-dryrun-report.md",
          "ops/playtest/m17-gray-rollout/m17-gray-rollout-command-center.md",
        ],
        candidateUpdates: [
          {
            targetId: "feishu_private_mapping",
            status: "candidate_evidence_ready",
            outputRefs: ["synthetic/m17"],
          },
        ],
      },
    ],
  };

  return guard;
}

async function acceptedGuardsById() {
  const guards = await Promise.all(GUARD_PATHS.map(readJson));

  return {
    gui_closure_readiness: acceptedEvidenceGuard(guards[0]),
    w0_external_closure_readiness: acceptedEvidenceGuard(guards[1]),
    ops_closure_readiness: acceptedEvidenceGuard(guards[2]),
    m17_ops_closure_readiness: acceptedM17Guard(guards[3]),
  };
}

async function main() {
  const current = await buildV1LaunchClosureReadinessIndex({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, current);
  assert.equal(current.version, "v1-launch-closure-readiness-index-20260520");
  assert.equal(current.project, "夏日足球杯");
  assert.equal(current.releaseDate, "2026-06-11");
  assert.equal(current.generatedAt, "2026-05-20T22:30:00.000+08:00");
  assert.equal(current.status, "blocked_missing_closure_results");
  assert.equal(current.owner, "release owner");
  assert.equal(current.policy.redactedReadinessIndexOnly, true);
  assert.equal(current.policy.rawEvidenceCommitted, false);
  assert.equal(current.policy.rawPayloadCommitted, false);
  assert.equal(current.policy.rawMetricsCommitted, false);
  assert.equal(current.policy.rawPrivateMappingCommitted, false);
  assert.equal(current.policy.generatedReportsAreNotEvidence, true);
  assert.equal(current.policy.doesNotCloseRequirements, true);
  assert.equal(current.policy.validatesClosureReadinessOnly, true);
  assert.equal(current.policy.canApplyAutomatically, false);
  assert.deepEqual(current.generatedFrom, [
    ...GUARD_PATHS,
    SUBMISSION_READINESS_INDEX_PATH,
  ]);
  assert.deepEqual(current.releasePreflightGuards, {
    sourceIndexPath: SUBMISSION_READINESS_INDEX_PATH,
    sourceGuardId: "ops_decision_submission_integrity",
    sourcePath: "ops/release/v1-launch-ops-decision-submission-integrity.json",
    releaseSafetyScanGuard: EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
    blockingInputRequestFreshnessGuard:
      EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
    stillNoGo: true,
    canApplyAutomatically: false,
  });
  assert.deepEqual(
    current.guards.map((guard) => guard.guardId),
    GUARD_IDS,
  );
  assert.deepEqual(current.summary, {
    guardCount: 4,
    requirementCount: 8,
    missingClosureResultCount: 11,
    blockedReasonCount: 11,
    acceptedRequirementCount: 0,
    candidateEvidenceUpdateCount: 0,
    candidateDryRunReportUpdateCount: 0,
    candidateRequirementIds: [],
    candidateEvidenceRequirementIds: [],
    candidateDryRunRequirementIds: [],
    blockedRequirementIds: BLOCKED_REQUIREMENT_IDS,
    candidateGuardIds: [],
    blockedGuardIds: GUARD_IDS,
    canProceedToAnyEvidenceIndexWriteback: false,
    canProceedToAllEvidenceIndexWriteback: false,
    canProceedToM17DryRunWriteback: false,
    canProceedToAllClosureWriteback: false,
    canApplyAutomatically: false,
    stillNoGo: true,
  });
  assert.equal(current.requirements.length, 8);
  assert.equal(
    current.requirements.every(
      (requirement) =>
        requirement.canApplyAutomatically === false &&
        requirement.canCloseRequirement === false,
    ),
    true,
  );
  assert.equal(
    current.requirements.some(
      (requirement) =>
        requirement.guardId === "m17_ops_closure_readiness" &&
        requirement.requirementId === "ops_m17_mapping_review" &&
        requirement.writebackTarget === "dryrun_reports",
    ),
    true,
  );
  for (const requirementId of ["cloudbase_live_smoke", "data_source_live_sample"]) {
    const requirement = current.requirements.find(
      (item) => item.requirementId === requirementId,
    );

    assert.equal(requirement.nextCommands.includes(W0_EXTERNAL_CURRENTNESS_COMMAND), true);
    assert.equal(requirement.nextCommands.includes(W0_EXTERNAL_CHECKED_PROBE_COMMAND), true);
    assert.equal(requirement.nextCommands.includes(W0_EXTERNAL_LEGACY_PROBE_COMMAND), false);
    assert.equal(
      requirement.nextCommands.indexOf(W0_EXTERNAL_CURRENTNESS_COMMAND) <
        requirement.nextCommands.indexOf(W0_EXTERNAL_CHECKED_PROBE_COMMAND),
      true,
    );
  }
  assert.equal(current.nextCommands.includes(W0_EXTERNAL_CURRENTNESS_COMMAND), true);
  assert.equal(current.nextCommands.includes(W0_EXTERNAL_CHECKED_PROBE_COMMAND), true);
  assert.equal(current.nextCommands.includes(W0_EXTERNAL_LEGACY_PROBE_COMMAND), false);

  const accepted = await buildV1LaunchClosureReadinessIndex({
    repoRoot,
    guardOverrides: await acceptedGuardsById(),
  });
  assert.equal(
    accepted.status,
    "candidate_all_closure_readiness_ready_for_owner_writeback",
  );
  assert.equal(accepted.summary.missingClosureResultCount, 0);
  assert.equal(accepted.summary.blockedReasonCount, 0);
  assert.equal(accepted.summary.acceptedRequirementCount, 8);
  assert.equal(accepted.summary.candidateEvidenceUpdateCount, 7);
  assert.equal(accepted.summary.candidateDryRunReportUpdateCount, 4);
  assert.deepEqual(accepted.summary.candidateRequirementIds, BLOCKED_REQUIREMENT_IDS);
  assert.deepEqual(
    accepted.summary.candidateEvidenceRequirementIds,
    EVIDENCE_REQUIREMENT_IDS,
  );
  assert.deepEqual(
    accepted.summary.candidateDryRunRequirementIds,
    DRYRUN_REQUIREMENT_IDS,
  );
  assert.deepEqual(accepted.summary.blockedRequirementIds, []);
  assert.deepEqual(accepted.summary.candidateGuardIds, GUARD_IDS);
  assert.deepEqual(accepted.summary.blockedGuardIds, []);
  assert.equal(accepted.summary.canProceedToAnyEvidenceIndexWriteback, true);
  assert.equal(accepted.summary.canProceedToAllEvidenceIndexWriteback, true);
  assert.equal(accepted.summary.canProceedToM17DryRunWriteback, true);
  assert.equal(accepted.summary.canProceedToAllClosureWriteback, true);
  assert.equal(accepted.summary.canApplyAutomatically, false);
  assert.equal(accepted.summary.stillNoGo, true);
  assert.deepEqual(accepted.releasePreflightGuards.releaseSafetyScanGuard, {
    ...EXPECTED_RELEASE_SAFETY_SCAN_GUARD,
  });
  assert.deepEqual(
    accepted.releasePreflightGuards.blockingInputRequestFreshnessGuard,
    EXPECTED_BLOCKING_INPUT_REQUEST_FRESHNESS_GUARD,
  );

  const partialGuards = await acceptedGuardsById();
  partialGuards.gui_closure_readiness.requirements[0] = {
    ...partialGuards.gui_closure_readiness.requirements[0],
    status: "blocked_owner_rejected_result",
    canUpdateEvidenceIndex: false,
    canCloseRequirement: false,
    candidateEvidenceUpdateCount: 0,
    candidateUpdates: [],
    blockingReasons: ["owner review did not accept evidence index update"],
  };
  const partial = await buildV1LaunchClosureReadinessIndex({
    repoRoot,
    guardOverrides: partialGuards,
  });
  assert.equal(partial.status, "blocked_closure_readiness_failed");
  assert.equal(partial.summary.blockedReasonCount, 1);
  assert.deepEqual(partial.summary.blockedRequirementIds, [
    "wave1_gui_evidence",
  ]);
  assert.equal(partial.summary.canProceedToAllEvidenceIndexWriteback, false);
  assert.equal(partial.summary.canProceedToAllClosureWriteback, false);

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), current);

  const serialized = JSON.stringify(current);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/sid=/i.test(serialized), false);
  assert.equal(
    /API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized),
    false,
  );
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch closure readiness index passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
