import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchGuiSubmissionIntegrity,
} from "./v1-launch-gui-submission-integrity.mjs";
import {
  buildUxGameFeelReviewIntakeContract,
  validateUxGameFeelReview,
} from "./ux-game-feel-review-intake.mjs";
import {
  buildW1CoreFlowReviewIntakeContract,
  validateW1CoreFlowReview,
} from "./w1-core-flow-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-gui-submission-integrity.json",
);
const scriptPath = path.join(__dirname, "v1-launch-gui-submission-integrity.mjs");
const execFileAsync = promisify(execFile);

const W1_REPORT_PATH = "ops/release/w1-core-flow-review-intake-report.json";
const W1_RESULT_PATH = "ops/release/w1-core-flow-review-intake-result.json";
const UX_REPORT_PATH = "ops/release/ux-game-feel-review-intake-report.json";
const UX_RESULT_PATH = "ops/release/ux-game-feel-review-intake-result.json";

const W1_SURFACE_IDS = [
  "onboarding_first_session",
  "match_center_scan",
  "match_detail_prediction_states",
  "settlement_claim_reveal",
  "growth_upgrade_flow",
  "post_match_share_band",
];

function evidenceRef(evidenceKey, platform = "owner") {
  const sourceType = evidenceKey.startsWith("fresh_cocos_720x1280_")
    ? "cocos_preview"
    : evidenceKey.startsWith("fresh_wdt_720x1280_")
      ? "wdt"
      : "owner_signoff";

  return {
    evidenceKey,
    evidenceId: `redacted-${evidenceKey}`,
    platform,
    sourceType,
    viewport: "720x1280",
    result: "accepted",
    rawMediaCommitted: false,
  };
}

function acceptedW1Report() {
  return {
    version: "w1-core-flow-manual-review-report-20260519",
    status: "redacted_owner_review",
    reviewedAt: "2026-05-22T10:30:00+08:00",
    orientation: "portrait",
    viewport: "720x1280",
    rawMediaCommitted: false,
    surfaces: W1_SURFACE_IDS.map((surfaceId) => ({
      surfaceId,
      evidenceRefs: [
        evidenceRef(`fresh_cocos_720x1280_${surfaceId}`, "Cocos Preview"),
        evidenceRef(`fresh_wdt_720x1280_${surfaceId}`, "WDT"),
        evidenceRef(`owner_conclusion_${surfaceId}`),
      ],
      acceptanceChecks: {
        noOverlap: true,
        tapTargetsUsable: true,
        productionCopyOnly: true,
      },
      ownerConclusion: "accepted",
      rawMediaCommitted: false,
    })),
  };
}

function acceptedUxReport() {
  return {
    version: "ux-game-feel-manual-review-report-20260519",
    status: "redacted_owner_review",
    reviewedAt: "2026-05-22T10:30:00+08:00",
    surfaceId: "player_home_game_feel",
    orientation: "portrait",
    viewport: "720x1280",
    rawMediaCommitted: false,
    evidenceRefs: [
      evidenceRef(
        "fresh_cocos_720x1280_player_home_game_feel",
        "Cocos Preview",
      ),
      evidenceRef("fresh_wdt_720x1280_player_home_game_feel", "WDT"),
      evidenceRef("ux_owner_signoff"),
      evidenceRef("cocos_information_json_release_owner_confirmation"),
    ],
    visualChecks: {
      playerHomeVisible: true,
      promotionMomentVisible: true,
      attributeUpgradeFeedbackVisible: true,
      noOverlap: true,
      tapTargetsUsable: true,
      productionCopyOnly: true,
    },
    cocosInformationProfile: {
      releaseOwnerConfirmed: true,
      customSplash: {
        formSidRedacted: true,
      },
      removeSplash: {
        formSidRedacted: true,
      },
    },
  };
}

async function acceptedResults({ w1Report, uxReport }) {
  const w1Contract = await buildW1CoreFlowReviewIntakeContract({ repoRoot });
  const uxContract = await buildUxGameFeelReviewIntakeContract({ repoRoot });

  return {
    w1: validateW1CoreFlowReview({
      review: w1Report,
      reviewPath: W1_REPORT_PATH,
      contract: w1Contract,
    }),
    ux: validateUxGameFeelReview({
      review: uxReport,
      reviewPath: UX_REPORT_PATH,
      contract: uxContract,
    }),
  };
}

async function main() {
  const current = await buildV1LaunchGuiSubmissionIntegrity({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, current);
  assert.equal(current.version, "v1-launch-gui-submission-integrity-20260520");
  assert.equal(current.project, "夏日足球杯");
  assert.equal(current.releaseDate, "2026-06-11");
  assert.equal(current.generatedAt, "2026-05-20T17:00:00.000+08:00");
  assert.equal(current.status, "blocked_missing_owner_reports");
  assert.equal(current.owner, "E");
  assert.equal(current.policy.redactedSubmissionGuardOnly, true);
  assert.equal(current.policy.rawEvidenceCommitted, false);
  assert.equal(current.policy.generatedReportsAreNotEvidence, true);
  assert.equal(current.policy.doesNotCloseRequirements, true);
  assert.equal(current.policy.validatesResultMatchesReport, true);
  assert.equal(current.policy.canApplyAutomatically, false);
  assert.deepEqual(current.generatedFrom, [
    "ops/release/v1-launch-gui-review-draft-pack.json",
    "ops/release/v1-launch-gui-closure-readiness.json",
    "ops/release/w1-core-flow-review-intake-contract.json",
    "ops/release/ux-game-feel-review-intake-contract.json",
    W1_REPORT_PATH,
    W1_RESULT_PATH,
    UX_REPORT_PATH,
    UX_RESULT_PATH,
  ]);
  assert.deepEqual(current.summary, {
    submissionCount: 2,
    missingReportCount: 2,
    missingResultCount: 2,
    resultMismatchCount: 0,
    unsafeReportCount: 0,
    acceptedSubmissionCount: 0,
    candidateRequirementIds: [],
    blockedRequirementIds: [
      "wave1_gui_evidence",
      "ux_game_feel_review",
    ],
    canProceedToClosureReadiness: false,
    canProceedToEvidenceIndexWriteback: false,
    stillNoGo: true,
  });
  assert.deepEqual(
    current.submissions.map((submission) => submission.status),
    ["blocked_missing_owner_report", "blocked_missing_owner_report"],
  );
  assert.deepEqual(
    current.submissions.map((submission) => submission.reportPath),
    [W1_REPORT_PATH, UX_REPORT_PATH],
  );
  assert.deepEqual(
    current.submissions.map((submission) => submission.resultPath),
    [W1_RESULT_PATH, UX_RESULT_PATH],
  );

  const w1Report = acceptedW1Report();
  const uxReport = acceptedUxReport();
  const results = await acceptedResults({ w1Report, uxReport });

  assert.equal(results.w1.status, "accepted_for_owner_review");
  assert.equal(results.ux.status, "accepted_for_owner_review");

  const accepted = await buildV1LaunchGuiSubmissionIntegrity({
    repoRoot,
    reportOverrides: {
      wave1_gui_evidence: w1Report,
      ux_game_feel_review: uxReport,
    },
    resultOverrides: {
      wave1_gui_evidence: results.w1,
      ux_game_feel_review: results.ux,
    },
  });

  assert.equal(accepted.status, "candidate_submissions_ready_for_closure_readiness");
  assert.equal(accepted.summary.missingReportCount, 0);
  assert.equal(accepted.summary.missingResultCount, 0);
  assert.equal(accepted.summary.resultMismatchCount, 0);
  assert.equal(accepted.summary.unsafeReportCount, 0);
  assert.equal(accepted.summary.acceptedSubmissionCount, 2);
  assert.deepEqual(accepted.summary.candidateRequirementIds, [
    "wave1_gui_evidence",
    "ux_game_feel_review",
  ]);
  assert.equal(accepted.summary.canProceedToClosureReadiness, true);
  assert.equal(accepted.summary.canProceedToEvidenceIndexWriteback, false);
  assert.equal(accepted.summary.stillNoGo, true);
  assert.equal(
    accepted.submissions.every(
      (submission) =>
        submission.status === "candidate_report_and_result_match" &&
        submission.resultMatchesReport === true &&
        submission.canCloseRequirement === true,
    ),
    true,
  );

  const mismatched = await buildV1LaunchGuiSubmissionIntegrity({
    repoRoot,
    reportOverrides: {
      wave1_gui_evidence: w1Report,
      ux_game_feel_review: uxReport,
    },
    resultOverrides: {
      wave1_gui_evidence: {
        ...results.w1,
        status: "accepted_for_owner_review",
        blockingReasons: ["hand-edited fake pass"],
      },
      ux_game_feel_review: results.ux,
    },
  });
  const mismatchedW1 = mismatched.submissions.find(
    (submission) => submission.requirementId === "wave1_gui_evidence",
  );
  assert.equal(mismatched.status, "blocked_submission_integrity_failed");
  assert.equal(mismatched.summary.resultMismatchCount, 1);
  assert.equal(mismatchedW1.status, "blocked_result_mismatch");
  assert.equal(mismatchedW1.resultMatchesReport, false);
  assert.equal(mismatchedW1.blockingReasons.includes("intake result does not match validator output for report"), true);

  const resultWithoutReport = await buildV1LaunchGuiSubmissionIntegrity({
    repoRoot,
    resultOverrides: {
      wave1_gui_evidence: results.w1,
    },
  });
  const orphan = resultWithoutReport.submissions.find(
    (submission) => submission.requirementId === "wave1_gui_evidence",
  );
  assert.equal(orphan.status, "blocked_missing_owner_report");
  assert.equal(orphan.resultExists, true);
  assert.equal(
    orphan.blockingReasons.includes("missing owner report blocks result trust"),
    true,
  );

  const staleW1Report = acceptedW1Report();
  staleW1Report.reviewedAt = "2026-05-19T14:30:00.000Z";
  const staleResults = await acceptedResults({
    w1Report: staleW1Report,
    uxReport,
  });
  const stale = await buildV1LaunchGuiSubmissionIntegrity({
    repoRoot,
    reportOverrides: {
      wave1_gui_evidence: staleW1Report,
      ux_game_feel_review: uxReport,
    },
    resultOverrides: {
      wave1_gui_evidence: staleResults.w1,
      ux_game_feel_review: results.ux,
    },
  });
  const staleW1 = stale.submissions.find(
    (submission) => submission.requirementId === "wave1_gui_evidence",
  );
  assert.equal(stale.status, "blocked_submission_integrity_failed");
  assert.equal(stale.summary.unsafeReportCount, 1);
  assert.equal(staleW1.status, "blocked_unsafe_owner_report");
  assert.equal(
    staleW1.blockingReasons.includes(
      "reviewedAt is before fresh review cutoff 2026-05-22T00:00:00+08:00",
    ),
    true,
  );

  const unsafeW1Report = acceptedW1Report();
  unsafeW1Report.surfaces[0].evidenceRefs.push({
    evidenceKey: "fresh_cocos_720x1280_onboarding_first_session",
    evidenceId: "/Users/private/raw/evidence/onboarding.png",
    platform: "Cocos Preview",
    viewport: "720x1280",
  });
  const unsafeResults = await acceptedResults({
    w1Report: unsafeW1Report,
    uxReport,
  });
  const unsafe = await buildV1LaunchGuiSubmissionIntegrity({
    repoRoot,
    reportOverrides: {
      wave1_gui_evidence: unsafeW1Report,
      ux_game_feel_review: uxReport,
    },
    resultOverrides: {
      wave1_gui_evidence: unsafeResults.w1,
      ux_game_feel_review: results.ux,
    },
  });
  const unsafeW1 = unsafe.submissions.find(
    (submission) => submission.requirementId === "wave1_gui_evidence",
  );
  assert.equal(unsafe.status, "blocked_submission_integrity_failed");
  assert.equal(unsafe.summary.unsafeReportCount, 1);
  assert.equal(unsafeW1.status, "blocked_unsafe_owner_report");
  assert.equal(
    unsafeW1.blockingReasons.includes("review contains raw media path or sensitive content"),
    true,
  );

  const { stdout } = await execFileAsync(process.execPath, [scriptPath, "--print"], {
    cwd: repoRoot,
    maxBuffer: 1024 * 1024 * 4,
  });
  assert.deepEqual(JSON.parse(stdout), current);

  const serialized = JSON.stringify(current);
  assert.equal(/ops\/playtest\/.*\/evidence\//.test(serialized), false);
  assert.equal(/(?:^|["'\s])\/(?:Users|private|var|tmp)\//.test(serialized), false);
  assert.equal(/sid=/i.test(serialized), false);
  assert.equal(/API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|openid|unionid/i.test(serialized), false);
  assert.equal(/1[3-9][0-9]{9}/.test(serialized), false);
  assert.equal(/FIFA|World Cup|投注|下注|博彩/.test(serialized), false);

  console.log("V1 launch GUI submission integrity passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
