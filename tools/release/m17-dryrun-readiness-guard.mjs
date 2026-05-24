#!/usr/bin/env node

import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const GUARD_PATH =
  "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json";
const CONTRACT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json";
const RESULT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json";
const DRYRUN_REPORT_PATH =
  "ops/playtest/m17-gray-rollout/m17-dryrun-report.md";
const GRAY_ROLLOUT_REPORT_PATH =
  "ops/playtest/m17-gray-rollout/m17-gray-rollout-report.md";
const COMMAND_CENTER_PATH =
  "ops/playtest/m17-gray-rollout/m17-gray-rollout-command-center.md";

const MAPPING_REVIEW_COMMAND =
  "node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json";
const ACCEPTED_MAPPING_REVIEW_RESULT_VERSION =
  "m17-mapping-review-intake-result-20260519";
const TEMPLATE_PLACEHOLDER_PATTERNS = [
  /<[^>]+>/,
];

const FULL_GRAY_THRESHOLDS = {
  entered: 100,
  firstPrediction: 50,
  settlementClaimUpgradeClosedLoop: 30,
  shareActions: 20,
  pkActions: 20,
  adActions: 20,
};

function absolutePath(repoRoot, inputPath) {
  return path.isAbsolute(inputPath) ? inputPath : path.join(repoRoot, inputPath);
}

function readText(repoRoot, relativePath) {
  return readFileSync(path.join(repoRoot, relativePath), "utf8");
}

function readJson(repoRoot, relativePath) {
  return JSON.parse(readText(repoRoot, relativePath));
}

function readOptionalJson(repoRoot, inputPath) {
  const resolvedPath = absolutePath(repoRoot, inputPath);

  if (!existsSync(resolvedPath)) {
    return undefined;
  }

  return JSON.parse(readFileSync(resolvedPath, "utf8"));
}

function tableRows(markdown) {
  return markdown
    .split("\n")
    .filter((line) => line.trim().startsWith("|"))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
    .filter((cells) => cells.length > 0 && !cells.every((cell) => /^:?-+:?$/.test(cell)));
}

function numberFromCell(cell) {
  const match = String(cell || "").match(/\d+/);
  return match ? Number.parseInt(match[0], 10) : 0;
}

function tableMetric(markdown, label, valueIndex = 2) {
  const row = tableRows(markdown).find((cells) => cells[0] === label);

  return numberFromCell(row?.[valueIndex]);
}

function dryRunMetrics(markdown) {
  return {
    invited: tableMetric(markdown, "Dry Run", 1),
    entered: tableMetric(markdown, "进入人数"),
    firstPrediction: tableMetric(markdown, "首预测完成数"),
    settlementClaimUpgradeClosedLoop: tableMetric(markdown, "结算/领奖/升级闭环"),
    shareActions: tableMetric(markdown, "分享入口操作"),
    pkActions: tableMetric(markdown, "PK 入口操作"),
    adActions: tableMetric(markdown, "广告入口操作"),
    unresolvedProductP0: tableMetric(markdown, "未解决产品 P0"),
    executionBlockerP0: tableMetric(markdown, "执行前置 P0"),
  };
}

function fullGrayMetrics(markdown) {
  return {
    entered: tableMetric(markdown, "进入人数"),
    firstPrediction: tableMetric(markdown, "首预测完成数"),
    settlementClaimUpgradeClosedLoop: tableMetric(markdown, "结算/领奖/升级闭环"),
    shareActions: tableMetric(markdown, "分享入口有效操作"),
    pkActions: tableMetric(markdown, "PK 入口有效操作"),
    adActions: tableMetric(markdown, "广告入口有效操作"),
  };
}

function dryRunEvidenceMet(metrics) {
  return (
    metrics.entered >= 10 &&
    metrics.entered <= 20 &&
    metrics.firstPrediction >= 8 &&
    metrics.settlementClaimUpgradeClosedLoop >= 5 &&
    metrics.shareActions > 0 &&
    metrics.pkActions > 0 &&
    metrics.adActions > 0 &&
    metrics.unresolvedProductP0 === 0 &&
    metrics.executionBlockerP0 === 0
  );
}

function fullGrayEvidenceMet(metrics) {
  return Object.entries(FULL_GRAY_THRESHOLDS).every(
    ([key, threshold]) => metrics[key] >= threshold,
  );
}

function resultHasTemplatePlaceholders(result) {
  const serializedResult = JSON.stringify(result || {});
  return TEMPLATE_PLACEHOLDER_PATTERNS.some((pattern) =>
    pattern.test(serializedResult),
  );
}

function resultIsTemplateSkeleton(result) {
  return (
    result?.templateOnly === true ||
    result?.status === "draft_template_not_evidence"
  );
}

function missingReadyFlowIds(result, contract) {
  const readyFlowIds = result?.evidenceSummary?.readyFlowIds || [];
  return (contract.flowTargets || [])
    .map((target) => target.targetId)
    .filter((targetId) => !readyFlowIds.includes(targetId));
}

function mappingResultValidationReasons({ result, contract, resultPresent }) {
  const reasons = [];

  if (!resultPresent) {
    return ["OPS-01 mapping review intake result is missing"];
  }

  if (result.version !== ACCEPTED_MAPPING_REVIEW_RESULT_VERSION) {
    reasons.push(
      `unexpected OPS-01 result version: ${result.version || "missing"}`,
    );
  }

  if (result.taskId !== "OPS-01") {
    reasons.push(`unexpected OPS-01 result taskId: ${result.taskId || "missing"}`);
  }

  if (result.sourceTaskId !== "M17-DryRun") {
    reasons.push(
      `unexpected OPS-01 result sourceTaskId: ${result.sourceTaskId || "missing"}`,
    );
  }

  if (result.reviewVersion !== contract.acceptedReviewVersion) {
    reasons.push(
      `unexpected OPS-01 review version: ${result.reviewVersion || "missing"}`,
    );
  }

  if (resultIsTemplateSkeleton(result)) {
    reasons.push("OPS-01 mapping review result is a template skeleton");
  }

  if (resultHasTemplatePlaceholders(result)) {
    reasons.push(
      "OPS-01 mapping review result contains unresolved template placeholders",
    );
  }

  if (result.releaseGateRefs?.rawContactCommitted !== false) {
    reasons.push("OPS-01 result raw contact committed flag is not false");
  }

  if (result.releaseGateRefs?.rawEvidenceCommitted !== false) {
    reasons.push("OPS-01 result raw evidence committed flag is not false");
  }

  if (result.releaseGateRefs?.redactedReviewOnly !== true) {
    reasons.push("OPS-01 result redacted review flag is not true");
  }

  for (const targetId of missingReadyFlowIds(result, contract)) {
    reasons.push(`OPS-01 result missing ready flow: ${targetId}`);
  }

  return reasons;
}

function resultAccepted(result, contract, resultPresent) {
  return (
    mappingResultValidationReasons({ result, contract, resultPresent }).length === 0 &&
    result?.status === "accepted_for_dryrun_review" &&
    result?.canCloseMappingBlocker === true &&
    result?.canUpdateDryRunReports === true &&
    result?.mappingSummary?.totalRows === 20 &&
    result?.mappingSummary?.mappedRows === 20 &&
    (result?.mappingSummary?.missingAnonymousIds || []).length === 0 &&
    (result?.mappingSummary?.duplicateAnonymousIds || []).length === 0 &&
    (result?.blockingReasons || []).length === 0
  );
}

function buildMappingSummary({
  contract,
  result,
  resultPath,
  resultPresent,
  resultValidationReasons,
}) {
  return {
    resultPath,
    resultPresent,
    status: result?.status || "missing",
    resultVersion: result?.version || "missing",
    acceptedResultVersion: ACCEPTED_MAPPING_REVIEW_RESULT_VERSION,
    reviewVersion: result?.reviewVersion || "missing",
    canCloseMappingBlocker: resultAccepted(result, contract, resultPresent),
    requiredAnonymousCount: contract.requiredAnonymousIds.length,
    mappedRows: result?.mappingSummary?.mappedRows || 0,
    missingAnonymousIds: result?.mappingSummary?.missingAnonymousIds || [],
    duplicateAnonymousIds: result?.mappingSummary?.duplicateAnonymousIds || [],
    acceptedReviewVersion: contract.acceptedReviewVersion,
    resultValidationReasons,
  };
}

function buildBlockingReasons({
  mappingAccepted,
  mappingResultValidationReasons,
  dryRunReady,
  fullGrayReady,
}) {
  const reasons = [];

  if (!mappingAccepted) {
    reasons.push(
      "OPS-01 mapping review intake result is missing; do not invite Dry Run users",
    );
    reasons.push(
      ...mappingResultValidationReasons.filter(
        (reason) => reason !== "OPS-01 mapping review intake result is missing",
      ),
    );
  }

  if (!dryRunReady) {
    reasons.push(
      "10-20 person Dry Run has not produced entry, first-prediction, closed-loop, and entry-operation evidence",
    );
  }

  if (!fullGrayReady) {
    reasons.push("100+ gray expansion metrics are still below M17 thresholds");
  }

  return reasons;
}

function buildOpenBlockers({ mappingAccepted, dryRunReady, fullGrayReady }) {
  return [
    ...(mappingAccepted
      ? []
      : [
          {
            id: "m17_mapping_review_result",
            status: "blocked",
            owner: "A",
            action: "run_ops01_mapping_review_intake_before_invites",
            sourceRefs: [CONTRACT_PATH, RESULT_PATH],
          },
        ]),
    ...(dryRunReady
      ? []
      : [
          {
            id: "m17_dryrun_not_executed",
            status: "blocked",
            owner: "A",
            action: "invite_10_20_users_after_mapping_review_and_record_anonymous_metrics",
            sourceRefs: [DRYRUN_REPORT_PATH, COMMAND_CENTER_PATH],
          },
        ]),
    ...(fullGrayReady
      ? []
      : [
          {
            id: "m17_100_plus_metrics_not_met",
            status: "blocked",
            owner: "A",
            action: "keep_100_plus_gray_expansion_blocked_until_m17_thresholds_are_met",
            sourceRefs: [GRAY_ROLLOUT_REPORT_PATH, COMMAND_CENTER_PATH],
          },
        ]),
  ];
}

export function buildM17DryRunReadinessGuard({
  repoRoot = repoRootDefault,
  mappingResultPath = RESULT_PATH,
} = {}) {
  const contract = readJson(repoRoot, CONTRACT_PATH);
  const dryRunReport = readText(repoRoot, DRYRUN_REPORT_PATH);
  const grayRolloutReport = readText(repoRoot, GRAY_ROLLOUT_REPORT_PATH);
  const mappingResult = readOptionalJson(repoRoot, mappingResultPath);
  const mappingResultPresent = mappingResult !== undefined;
  const resultValidationReasons = mappingResultValidationReasons({
    result: mappingResult,
    contract,
    resultPresent: mappingResultPresent,
  });
  const mappingAccepted = resultAccepted(mappingResult, contract, mappingResultPresent);
  const dryRun = dryRunMetrics(dryRunReport);
  const fullGray = fullGrayMetrics(grayRolloutReport);
  const dryRunReady = mappingAccepted && dryRunEvidenceMet(dryRun);
  const fullGrayReady = mappingAccepted && dryRunReady && fullGrayEvidenceMet(fullGray);
  const canInviteDryRun = mappingAccepted && !dryRunReady;
  const blockingReasons = buildBlockingReasons({
    mappingAccepted,
    mappingResultValidationReasons: resultValidationReasons,
    dryRunReady,
    fullGrayReady,
  });
  const openBlockers = buildOpenBlockers({
    mappingAccepted,
    dryRunReady,
    fullGrayReady,
  });

  return {
    version: "m17-dryrun-readiness-guard-20260519",
    project: contract.project,
    taskId: "OPS-02",
    sourceTaskIds: ["OPS-01", "M17-DryRun", "M17"],
    reviewedAt: "2026-05-19T12:00:00.000Z",
    status: mappingAccepted
      ? fullGrayReady
        ? "ready_for_100_plus_gray_review"
        : "ready_for_10_20_dryrun_review"
      : "blocked_awaiting_ops01_review",
    canInviteDryRun,
    canExpand100Plus: fullGrayReady,
    policy: {
      redactedGuardOnly: true,
      rawContactCommitted: false,
      rawEvidenceCommitted: false,
      rawFeishuUrlCommitted: false,
      noFullGrayFromMappingIntake: true,
      sourceOfTruth: RESULT_PATH,
    },
    mappingReview: buildMappingSummary({
      contract,
      result: mappingResult,
      resultPath: mappingResultPath,
      resultPresent: mappingResultPresent,
      resultValidationReasons,
    }),
    dryRunMetrics: dryRun,
    dryRunRequirements: {
      enteredMin: 10,
      enteredMax: 20,
      firstPredictionMin: 8,
      settlementClaimUpgradeClosedLoopMin: 5,
      entryOperationsRequired: ["shareActions", "pkActions", "adActions"],
      unresolvedProductP0: 0,
      executionBlockerP0: 0,
    },
    fullGrayMetrics: fullGray,
    fullGrayThresholds: FULL_GRAY_THRESHOLDS,
    openBlockerIds: openBlockers.map((item) => item.id),
    openBlockers,
    blockingReasons,
    decisions: {
      dryRunInvite: canInviteDryRun
        ? "conditional_go_to_10_20_dryrun_review"
        : dryRunReady
          ? "dryrun_metrics_ready_for_owner_review"
          : "no_go_to_dryrun_invite",
      fullGray: fullGrayReady ? "ready_for_100_plus_gray_review" : "no_go_to_100_plus",
    },
    nextCommands: [MAPPING_REVIEW_COMMAND],
    generatedFrom: [
      CONTRACT_PATH,
      mappingResultPath,
      DRYRUN_REPORT_PATH,
      GRAY_ROLLOUT_REPORT_PATH,
      COMMAND_CENTER_PATH,
    ],
  };
}

function writeGuard(repoRoot, outputPath = GUARD_PATH) {
  const guard = buildM17DryRunReadinessGuard({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  mkdirSync(path.dirname(absoluteOutputPath), { recursive: true });
  writeFileSync(absoluteOutputPath, `${JSON.stringify(guard, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : GUARD_PATH;

  writeGuard(repoRootDefault, outputPath);
}
