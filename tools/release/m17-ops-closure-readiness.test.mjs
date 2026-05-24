import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildM17OpsClosureReadiness } from "./m17-ops-closure-readiness.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const readinessPath = path.join(
  repoRoot,
  "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
);
const scriptPath = path.join(__dirname, "m17-ops-closure-readiness.mjs");
const execFileAsync = promisify(execFile);

function acceptedMappingResult() {
  const targets = [
    "feishu_private_mapping",
    "ops_record_smoke",
    "evidence_directory_privacy",
    "dryrun_invite_decision",
  ];

  return {
    version: "m17-mapping-review-intake-result-20260519",
    taskId: "OPS-01",
    sourceTaskId: "M17-DryRun",
    reviewPath: "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    reviewVersion: "m17-mapping-review-report-20260519",
    status: "accepted_for_dryrun_review",
    canUpdateDryRunReports: true,
    canCloseMappingBlocker: true,
    mappingSummary: {
      totalRows: 20,
      mappedRows: 20,
      missingAnonymousIds: [],
      duplicateAnonymousIds: [],
    },
    evidenceSummary: {
      readyFlowIds: targets,
      evidenceKeys: [
        "FEISHU-M17-MAP-001",
        "FEISHU-M17-OPS-001",
        "FEISHU-M17-EVIDENCE-001",
      ],
    },
    blockingReasons: [],
    releaseGateRefs: {
      rawContactCommitted: false,
      rawEvidenceCommitted: false,
      rawFeishuUrlCommitted: false,
      redactedReviewOnly: true,
    },
    reportUpdates: targets.map((targetId) => ({
      targetId,
      type: `m17_${targetId}`,
      requiredForDryRun: true,
      status: "candidate_evidence_ready",
      requiredEvidenceKeys: [`accepted_${targetId}`],
      candidateEvidenceRef: {
        id: "m17-mapping-review-intake-report",
        sourceType: "owner_signoff",
        ref: "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
        result: "redacted M17 mapping review accepted for dry-run review",
      },
      outputRefs: [
        "ops/playtest/m17-gray-rollout/m17-dryrun-report.md",
        "ops/playtest/m17-gray-rollout/m17-gray-rollout-command-center.md",
      ],
      recordOnly: ["anonymous evidence id", "owner conclusion"],
    })),
  };
}

async function main() {
  const readiness = await buildM17OpsClosureReadiness({ repoRoot });
  const persisted = JSON.parse(await readFile(readinessPath, "utf8"));

  assert.deepEqual(persisted, readiness);
  assert.equal(readiness.version, "m17-ops-closure-readiness-20260520");
  assert.equal(readiness.project, "夏日足球杯");
  assert.equal(readiness.generatedAt, "2026-05-20T08:30:00.000+08:00");
  assert.equal(readiness.status, "blocked_missing_mapping_result");
  assert.equal(readiness.owner, "A");
  assert.equal(readiness.policy.redactedReadinessOnly, true);
  assert.equal(readiness.policy.generatedReportsAreNotEvidence, true);
  assert.equal(readiness.policy.doesNotCloseRequirements, true);
  assert.equal(readiness.policy.rawContactCommitted, false);
  assert.equal(readiness.policy.rawEvidenceCommitted, false);
  assert.equal(readiness.policy.rawFeishuUrlCommitted, false);
  assert.equal(readiness.policy.noFullGrayFromMappingIntake, true);
  assert.deepEqual(readiness.generatedFrom, [
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
    "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
    "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json",
    "ops/playtest/m17-gray-rollout/m17-dryrun-report.md",
    "ops/playtest/m17-gray-rollout/m17-gray-rollout-command-center.md",
  ]);

  assert.deepEqual(readiness.summary, {
    resultPresent: false,
    resultStatus: "missing",
    acceptedReportUpdateCount: 0,
    blockedReasonCount: 1,
    canRegenerateDryRunGuard: false,
    canInviteDryRun: false,
    canExpand100Plus: false,
    stillNoGo: true,
  });
  assert.equal(readiness.mappingResult.status, "blocked_missing_mapping_result");
  assert.equal(readiness.mappingResult.resultExists, false);
  assert.equal(readiness.mappingResult.canCloseMappingBlocker, false);
  assert.deepEqual(readiness.mappingResult.blockingReasons, [
    "missing intake result: ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json",
  ]);
  assert.equal(
    readiness.privateInputBoundary.requiredSource,
    "private M17 mapping source outside the repository",
  );
  assert.equal(readiness.privateInputBoundary.doNotRecord.includes("phone number"), true);
  assert.equal(
    readiness.privateInputBoundary.doNotRecord.includes("private mapping table"),
    true,
  );
  assert.deepEqual(readiness.dryRunGuard.decisions, {
    dryRunInvite: "no_go_to_dryrun_invite",
    fullGray: "no_go_to_100_plus",
  });
  assert.equal(readiness.updatePlan.canApplyAutomatically, false);
  assert.equal(readiness.updatePlan.requiresOwnerReportWriteback, false);

  const accepted = await buildM17OpsClosureReadiness({
    repoRoot,
    mappingResultOverride: acceptedMappingResult(),
  });
  assert.equal(accepted.status, "candidate_mapping_result_ready");
  assert.equal(accepted.summary.resultPresent, true);
  assert.equal(accepted.summary.resultStatus, "accepted_for_dryrun_review");
  assert.equal(accepted.summary.acceptedReportUpdateCount, 4);
  assert.equal(accepted.summary.canRegenerateDryRunGuard, true);
  assert.equal(accepted.summary.canInviteDryRun, false);
  assert.equal(accepted.summary.canExpand100Plus, false);
  assert.equal(accepted.summary.stillNoGo, true);
  assert.deepEqual(
    accepted.mappingResult.acceptedFlowIds,
    [
      "feishu_private_mapping",
      "ops_record_smoke",
      "evidence_directory_privacy",
      "dryrun_invite_decision",
    ],
  );
  assert.equal(accepted.updatePlan.requiresOwnerReportWriteback, true);
  assert.equal(accepted.updatePlan.updateGroups.length, 1);
  assert.equal(accepted.updatePlan.updateGroups[0].candidateUpdates.length, 4);
  assert.equal(accepted.updatePlan.nextGuardCommand, "node tools/release/m17-dryrun-readiness-guard.mjs");

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), readiness);

  const serialized = JSON.stringify(readiness);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/feishu\.cn|larksuite|raw screenshot|raw recording|原始截图|原始录屏/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("M17 OPS closure readiness passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
