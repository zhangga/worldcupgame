import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { buildV1LaunchGuiClosureReadiness } from "./v1-launch-gui-closure-readiness.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const readinessPath = path.join(
  repoRoot,
  "ops/release/v1-launch-gui-closure-readiness.json",
);
const scriptPath = path.join(__dirname, "v1-launch-gui-closure-readiness.mjs");
const execFileAsync = promisify(execFile);

function acceptedW1Result() {
  const targetIds = [
    "onboarding_first_session",
    "match_center_scan",
    "match_detail_prediction_states",
    "settlement_claim_reveal",
    "growth_upgrade_flow",
    "post_match_share_band",
  ];

  return {
    version: "w1-core-flow-review-intake-result-20260519",
    taskId: "W1-GUI",
    reviewPath: "ops/release/w1-core-flow-review-intake-report.json",
    status: "accepted_for_owner_review",
    canUpdateEvidenceIndex: true,
    canCloseGuiGate: true,
    blockingReasons: [],
    indexUpdates: targetIds.map((targetId) => ({
      targetId,
      type: "surface",
      status: "candidate_evidence_ready",
      requiredEvidenceKeys: [
        `fresh_cocos_720x1280_${targetId}`,
        `fresh_wdt_720x1280_${targetId}`,
        `owner_conclusion_${targetId}`,
      ],
      candidateEvidenceRef: {
        id: "w1-core-flow-review-intake-report",
        sourceType: "owner_signoff",
        ref: "ops/release/w1-core-flow-review-intake-report.json",
        result: "redacted Wave 1 core-flow review accepted for owner review",
      },
      outputRefs: ["ops/release/w1-core-flow-gui-evidence-index.json"],
      recordOnly: ["evidence id", "owner conclusion"],
    })),
  };
}

function acceptedUxResult() {
  return {
    version: "ux-game-feel-review-intake-result-20260519",
    taskId: "UX-GUI",
    reviewPath: "ops/release/ux-game-feel-review-intake-report.json",
    status: "accepted_for_owner_review",
    canUpdateEvidenceIndex: true,
    canCloseUxGate: true,
    blockingReasons: [],
    indexUpdates: [
      {
        targetId: "player_home_game_feel",
        type: "surface",
        status: "candidate_evidence_ready",
        requiredEvidenceKeys: [
          "fresh_cocos_720x1280_player_home_game_feel",
          "fresh_wdt_720x1280_player_home_game_feel",
          "ux_owner_signoff",
        ],
        candidateEvidenceRef: {
          id: "ux-game-feel-review-intake-report",
          sourceType: "owner_signoff",
          ref: "ops/release/ux-game-feel-review-intake-report.json",
          result: "redacted UX game-feel review accepted for owner review",
        },
        outputRefs: ["ops/release/ux-game-feel-evidence-index.json"],
        recordOnly: ["evidence id", "owner conclusion"],
      },
      {
        targetId: "client/settings/v2/packages/information.json",
        type: "client_settings_review",
        status: "candidate_evidence_ready",
        requiredEvidenceKeys: [
          "cocos_information_json_release_owner_confirmation",
        ],
        candidateEvidenceRef: {
          id: "ux-game-feel-review-intake-report",
          sourceType: "owner_signoff",
          ref: "ops/release/ux-game-feel-review-intake-report.json",
          result: "redacted UX game-feel review accepted for owner review",
        },
        outputRefs: ["ops/release/ux-game-feel-evidence-index.json"],
        recordOnly: ["evidence id", "owner conclusion"],
      },
    ],
  };
}

async function main() {
  const readiness = await buildV1LaunchGuiClosureReadiness({ repoRoot });
  const persisted = JSON.parse(await readFile(readinessPath, "utf8"));

  assert.deepEqual(persisted, readiness);
  assert.equal(readiness.version, "v1-launch-gui-closure-readiness-20260520");
  assert.equal(readiness.project, "夏日足球杯");
  assert.equal(readiness.releaseDate, "2026-06-11");
  assert.equal(readiness.generatedAt, "2026-05-20T08:00:00.000+08:00");
  assert.equal(readiness.status, "blocked_missing_owner_results");
  assert.equal(readiness.owner, "E");
  assert.equal(readiness.policy.redactedReadinessOnly, true);
  assert.equal(readiness.policy.rawEvidenceCommitted, false);
  assert.equal(readiness.policy.generatedReportsAreNotEvidence, true);
  assert.equal(readiness.policy.doesNotCloseRequirements, true);
  assert.equal(readiness.policy.stillNoGoUntilEvidenceIndexesUpdated, true);
  assert.deepEqual(readiness.generatedFrom, [
    "ops/release/v1-launch-gui-owner-checklist.json",
    "ops/release/w1-core-flow-gui-evidence-index.json",
    "ops/release/ux-game-feel-evidence-index.json",
    "ops/release/w1-core-flow-review-intake-result.json",
    "ops/release/ux-game-feel-review-intake-result.json",
  ]);

  assert.deepEqual(readiness.summary, {
    requirementCount: 2,
    missingResultCount: 2,
    acceptedResultCount: 0,
    candidateEvidenceUpdateCount: 0,
    blockedRequirementIds: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
    ],
    candidateRequirementIds: [],
    canUpdateEvidenceIndexes: false,
    canCloseGuiEvidenceRequirements: false,
    stillNoGo: true,
  });

  const w1 = readiness.requirements.find(
    (requirement) => requirement.requirementId === "wave1_gui_evidence",
  );
  assert.equal(w1.status, "blocked_missing_intake_result");
  assert.equal(w1.resultPath, "ops/release/w1-core-flow-review-intake-result.json");
  assert.equal(w1.resultExists, false);
  assert.equal(w1.canUpdateEvidenceIndex, false);
  assert.equal(w1.canCloseRequirement, false);
  assert.equal(w1.evidenceIndex.currentStatus, "needs_review");
  assert.deepEqual(w1.openItemIds, [
    "onboarding_first_session",
    "match_center_scan",
    "match_detail_prediction_states",
    "settlement_claim_reveal",
    "growth_upgrade_flow",
    "post_match_share_band",
  ]);
  assert.equal(w1.nextCommand.includes("w1-core-flow-review-intake.mjs"), true);

  const ux = readiness.requirements.find(
    (requirement) => requirement.requirementId === "ux_game_feel_review",
  );
  assert.equal(ux.status, "blocked_missing_intake_result");
  assert.equal(ux.resultPath, "ops/release/ux-game-feel-review-intake-result.json");
  assert.equal(ux.evidenceIndex.openItemCount, 2);
  assert.deepEqual(ux.openItemIds, [
    "player_home_game_feel",
    "client/settings/v2/packages/information.json",
  ]);

  const accepted = await buildV1LaunchGuiClosureReadiness({
    repoRoot,
    resultOverrides: {
      wave1_gui_evidence: acceptedW1Result(),
      ux_game_feel_review: acceptedUxResult(),
    },
  });

  assert.equal(accepted.status, "candidate_owner_results_ready");
  assert.equal(accepted.summary.missingResultCount, 0);
  assert.equal(accepted.summary.acceptedResultCount, 2);
  assert.equal(accepted.summary.candidateEvidenceUpdateCount, 8);
  assert.equal(accepted.summary.canUpdateEvidenceIndexes, true);
  assert.equal(accepted.summary.canCloseGuiEvidenceRequirements, false);
  assert.equal(accepted.summary.stillNoGo, true);
  assert.deepEqual(accepted.summary.candidateRequirementIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.equal(
    accepted.requirements.every(
      (requirement) =>
        requirement.status === "candidate_ready_for_evidence_index_update",
    ),
    true,
  );
  assert.equal(accepted.updatePlan.updateGroups.length, 2);
  assert.equal(
    accepted.updatePlan.updateGroups.find(
      (group) => group.requirementId === "wave1_gui_evidence",
    ).candidateUpdates.length,
    6,
  );
  assert.equal(
    accepted.updatePlan.updateGroups.find(
      (group) => group.requirementId === "ux_game_feel_review",
    ).candidateUpdates.length,
    2,
  );
  assert.equal(accepted.updatePlan.canApplyAutomatically, false);
  assert.equal(accepted.updatePlan.requiresOwnerIndexWriteback, true);

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), readiness);

  const serialized = JSON.stringify(readiness);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/sid=/.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch GUI closure readiness passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
