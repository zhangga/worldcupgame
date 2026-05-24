#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-closure-readiness-index.json";
const SUBMISSION_READINESS_INDEX_PATH =
  "ops/release/v1-launch-submission-readiness-index.json";
const GUARD_SPECS = [
  {
    guardId: "gui_closure_readiness",
    sourcePath: "ops/release/v1-launch-gui-closure-readiness.json",
    owner: "E",
    writebackTarget: "evidence_index",
    nextCommand:
      "node tools/release/v1-launch-gui-closure-readiness.mjs --print",
  },
  {
    guardId: "w0_external_closure_readiness",
    sourcePath: "ops/release/w0-external-closure-readiness.json",
    owner: "C/D",
    writebackTarget: "evidence_index",
    nextCommand: "node tools/release/w0-external-closure-readiness.mjs --print",
  },
  {
    guardId: "ops_closure_readiness",
    sourcePath: "ops/release/v1-launch-ops-closure-readiness.json",
    owner: "观测负责人/压测负责人/社交传播负责人",
    writebackTarget: "evidence_index",
    nextCommand:
      "node tools/release/v1-launch-ops-closure-readiness.mjs --print",
  },
  {
    guardId: "m17_ops_closure_readiness",
    sourcePath: "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json",
    owner: "A",
    writebackTarget: "dryrun_reports",
    nextCommand: "node tools/release/m17-ops-closure-readiness.mjs --print",
  },
];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function asBoolean(value) {
  return value === true;
}

function countMissingResultInputs(requirement) {
  if (Array.isArray(requirement.reportResults) || requirement.reviewResult) {
    const reportResults = requirement.reportResults || [];
    const reviewResult = requirement.reviewResult ? [requirement.reviewResult] : [];

    return [...reportResults, ...reviewResult].filter(
      (result) => result.resultExists !== true,
    ).length;
  }

  return requirement.resultExists === true ? 0 : 1;
}

function candidateEvidenceUpdateCount(requirement) {
  if (Number.isFinite(requirement.candidateEvidenceUpdateCount)) {
    return Number(requirement.candidateEvidenceUpdateCount);
  }

  return Number(requirement.reportCandidateUpdateCount || 0) +
    Number(requirement.reviewCandidateUpdateCount || 0);
}

function collectResultPaths(requirement) {
  const reportPaths = (requirement.reportResults || []).map((result) => result.path);
  const reviewPath = requirement.reviewResult?.path;

  return unique([
    requirement.resultPath,
    ...reportPaths,
    reviewPath,
  ]);
}

function collectCandidateUpdates(requirement) {
  const updates = [];

  updates.push(...(requirement.candidateUpdates || []));

  for (const reportResult of requirement.reportResults || []) {
    updates.push(...(reportResult.candidateUpdates || []));
  }

  if (requirement.reviewResult) {
    updates.push(...(requirement.reviewResult.candidateUpdates || []));
  }

  return updates;
}

function evidenceRequirementIsCandidate(requirement) {
  return (
    requirement.status === "candidate_ready_for_evidence_index_update" ||
    (asBoolean(requirement.canUpdateEvidenceIndex) &&
      asBoolean(requirement.canCloseRequirement) &&
      candidateEvidenceUpdateCount(requirement) > 0)
  );
}

function normalizeEvidenceRequirement({ spec, guard, requirement }) {
  const candidate = evidenceRequirementIsCandidate(requirement);
  const missingClosureResultCount = candidate ? 0 : countMissingResultInputs(requirement);
  const candidateUpdateCount = candidate ? candidateEvidenceUpdateCount(requirement) : 0;

  return {
    guardId: spec.guardId,
    guardPath: spec.sourcePath,
    guardStatus: guard.status,
    requirementId: requirement.requirementId,
    ...(requirement.taskId ? { taskId: requirement.taskId } : {}),
    owner: requirement.owner || guard.owner || spec.owner,
    label: requirement.label,
    writebackTarget: "evidence_index",
    status: candidate
      ? "candidate_ready_for_owner_index_writeback"
      : requirement.status || "blocked_closure_result_not_ready",
    sourceStatus: requirement.status || "missing",
    evidenceIndexPath: requirement.evidenceIndex?.path,
    resultPaths: collectResultPaths(requirement),
    missingClosureResultCount,
    blockedReasonCount: (requirement.blockingReasons || []).length,
    candidateEvidenceUpdateCount: candidateUpdateCount,
    candidateDryRunReportUpdateCount: 0,
    canUpdateEvidenceIndex: candidate,
    canRegenerateDryRunGuard: false,
    canCloseRequirement: candidate,
    canApplyAutomatically: false,
    candidateUpdates: candidate ? collectCandidateUpdates(requirement) : [],
    blockingReasons: requirement.blockingReasons || [],
    ...(requirement.nextCommand ? { nextCommand: requirement.nextCommand } : {}),
    nextCommands: requirement.nextCommands || [],
    recordOnly: requirement.recordOnly || [],
    doNotRecord: requirement.doNotRecord || [],
  };
}

function m17RequirementIsCandidate(guard) {
  return (
    guard.mappingResult?.status === "candidate_ready_for_dryrun_guard_regeneration" ||
    (asBoolean(guard.mappingResult?.canUpdateDryRunReports) &&
      asBoolean(guard.mappingResult?.canCloseMappingBlocker) &&
      asBoolean(guard.summary?.canRegenerateDryRunGuard))
  );
}

function normalizeM17Requirement({ spec, guard }) {
  const mappingResult = guard.mappingResult || {};
  const candidate = m17RequirementIsCandidate(guard);
  const candidateUpdateCount = candidate
    ? Number(mappingResult.acceptedReportUpdateCount || 0)
    : 0;

  return {
    guardId: spec.guardId,
    guardPath: spec.sourcePath,
    guardStatus: guard.status,
    requirementId: "ops_m17_mapping_review",
    taskId: "OPS-01",
    owner: guard.owner || spec.owner,
    label: "M17 mapping review and Dry Run report writeback",
    writebackTarget: "dryrun_reports",
    status: candidate
      ? "candidate_ready_for_owner_dryrun_report_writeback"
      : mappingResult.status || guard.status || "blocked_mapping_result_not_ready",
    sourceStatus: mappingResult.status || guard.status || "missing",
    resultPaths: unique([mappingResult.resultPath]),
    missingClosureResultCount: candidate
      ? 0
      : mappingResult.resultExists === true
        ? 0
        : 1,
    blockedReasonCount: (mappingResult.blockingReasons || []).length,
    candidateEvidenceUpdateCount: 0,
    candidateDryRunReportUpdateCount: candidateUpdateCount,
    canUpdateEvidenceIndex: false,
    canRegenerateDryRunGuard: candidate,
    canCloseRequirement: candidate,
    canApplyAutomatically: false,
    candidateUpdates: candidate
      ? (guard.updatePlan?.updateGroups || []).flatMap(
          (group) => group.candidateUpdates || [],
        )
      : [],
    blockingReasons: mappingResult.blockingReasons || [],
    nextCommand: guard.updatePlan?.nextGuardCommand,
    nextCommands: guard.nextCommands || [],
    recordOnly: guard.privateInputBoundary?.allowedRecordOnly || [],
    doNotRecord: guard.privateInputBoundary?.doNotRecord || [],
  };
}

function normalizeRequirements({ spec, guard }) {
  if (spec.writebackTarget === "dryrun_reports") {
    return [normalizeM17Requirement({ spec, guard })];
  }

  return (guard.requirements || []).map((requirement) =>
    normalizeEvidenceRequirement({ spec, guard, requirement }),
  );
}

function requirementIsCandidate(requirement) {
  return requirement.canCloseRequirement === true;
}

function buildGuardSummary(requirements, spec) {
  const candidateRequirements = requirements.filter(requirementIsCandidate);
  const blockedRequirements = requirements.filter(
    (requirement) => !requirementIsCandidate(requirement),
  );
  const candidateEvidenceRequirements = candidateRequirements.filter(
    (requirement) => requirement.writebackTarget === "evidence_index",
  );
  const candidateDryRunRequirements = candidateRequirements.filter(
    (requirement) => requirement.writebackTarget === "dryrun_reports",
  );
  const canProceedToEvidenceIndexWriteback =
    spec.writebackTarget === "evidence_index" &&
    requirements.length > 0 &&
    blockedRequirements.length === 0;
  const canProceedToM17DryRunWriteback =
    spec.writebackTarget === "dryrun_reports" &&
    requirements.length > 0 &&
    blockedRequirements.length === 0;

  return {
    requirementCount: requirements.length,
    missingClosureResultCount: requirements.reduce(
      (sum, requirement) => sum + requirement.missingClosureResultCount,
      0,
    ),
    blockedReasonCount: requirements.reduce(
      (sum, requirement) => sum + requirement.blockedReasonCount,
      0,
    ),
    acceptedRequirementCount: candidateRequirements.length,
    candidateEvidenceUpdateCount: requirements.reduce(
      (sum, requirement) => sum + requirement.candidateEvidenceUpdateCount,
      0,
    ),
    candidateDryRunReportUpdateCount: requirements.reduce(
      (sum, requirement) => sum + requirement.candidateDryRunReportUpdateCount,
      0,
    ),
    candidateRequirementIds: candidateRequirements.map(
      (requirement) => requirement.requirementId,
    ),
    candidateEvidenceRequirementIds: candidateEvidenceRequirements.map(
      (requirement) => requirement.requirementId,
    ),
    candidateDryRunRequirementIds: candidateDryRunRequirements.map(
      (requirement) => requirement.requirementId,
    ),
    blockedRequirementIds: blockedRequirements.map(
      (requirement) => requirement.requirementId,
    ),
    canProceedToEvidenceIndexWriteback,
    canProceedToM17DryRunWriteback,
    canProceedToOwnerWriteback:
      canProceedToEvidenceIndexWriteback || canProceedToM17DryRunWriteback,
    canApplyAutomatically: false,
    stillNoGo: true,
  };
}

function statusFromGuardSummary(summary) {
  if (summary.missingClosureResultCount > 0) {
    return "blocked_missing_closure_results";
  }

  if (
    summary.blockedReasonCount > 0 ||
    summary.blockedRequirementIds.length > 0
  ) {
    return "blocked_closure_readiness_failed";
  }

  return "candidate_closure_readiness_ready_for_owner_writeback";
}

function buildGuardView({ spec, guard }) {
  const requirements = normalizeRequirements({ spec, guard });
  const summary = buildGuardSummary(requirements, spec);

  return {
    guardId: spec.guardId,
    sourcePath: spec.sourcePath,
    owner: guard.owner || spec.owner,
    sourceVersion: guard.version,
    sourceStatus: guard.status,
    status: statusFromGuardSummary(summary),
    writebackTarget: spec.writebackTarget,
    nextCommand: spec.nextCommand,
    summary,
    sourceSummary: guard.summary || null,
    requirements,
  };
}

function buildSummary(guards, requirements) {
  const candidateRequirements = requirements.filter(requirementIsCandidate);
  const blockedRequirements = requirements.filter(
    (requirement) => !requirementIsCandidate(requirement),
  );
  const candidateEvidenceRequirements = candidateRequirements.filter(
    (requirement) => requirement.writebackTarget === "evidence_index",
  );
  const candidateDryRunRequirements = candidateRequirements.filter(
    (requirement) => requirement.writebackTarget === "dryrun_reports",
  );
  const evidenceRequirements = requirements.filter(
    (requirement) => requirement.writebackTarget === "evidence_index",
  );
  const candidateGuards = guards.filter(
    (guard) => guard.status === "candidate_closure_readiness_ready_for_owner_writeback",
  );
  const blockedGuards = guards.filter(
    (guard) => guard.status !== "candidate_closure_readiness_ready_for_owner_writeback",
  );

  return {
    guardCount: guards.length,
    requirementCount: requirements.length,
    missingClosureResultCount: requirements.reduce(
      (sum, requirement) => sum + requirement.missingClosureResultCount,
      0,
    ),
    blockedReasonCount: requirements.reduce(
      (sum, requirement) => sum + requirement.blockedReasonCount,
      0,
    ),
    acceptedRequirementCount: candidateRequirements.length,
    candidateEvidenceUpdateCount: requirements.reduce(
      (sum, requirement) => sum + requirement.candidateEvidenceUpdateCount,
      0,
    ),
    candidateDryRunReportUpdateCount: requirements.reduce(
      (sum, requirement) => sum + requirement.candidateDryRunReportUpdateCount,
      0,
    ),
    candidateRequirementIds: candidateRequirements.map(
      (requirement) => requirement.requirementId,
    ),
    candidateEvidenceRequirementIds: candidateEvidenceRequirements.map(
      (requirement) => requirement.requirementId,
    ),
    candidateDryRunRequirementIds: candidateDryRunRequirements.map(
      (requirement) => requirement.requirementId,
    ),
    blockedRequirementIds: blockedRequirements.map(
      (requirement) => requirement.requirementId,
    ),
    candidateGuardIds: candidateGuards.map((guard) => guard.guardId),
    blockedGuardIds: blockedGuards.map((guard) => guard.guardId),
    canProceedToAnyEvidenceIndexWriteback: candidateEvidenceRequirements.length > 0,
    canProceedToAllEvidenceIndexWriteback:
      evidenceRequirements.length > 0 &&
      candidateEvidenceRequirements.length === evidenceRequirements.length,
    canProceedToM17DryRunWriteback:
      candidateDryRunRequirements.includes(
        candidateDryRunRequirements.find(
          (requirement) =>
            requirement.requirementId === "ops_m17_mapping_review",
        ),
      ),
    canProceedToAllClosureWriteback:
      requirements.length > 0 && blockedRequirements.length === 0,
    canApplyAutomatically: false,
    stillNoGo: true,
  };
}

function statusFromSummary(summary) {
  if (summary.missingClosureResultCount > 0) {
    return "blocked_missing_closure_results";
  }

  if (
    summary.blockedReasonCount > 0 ||
    summary.blockedRequirementIds.length > 0
  ) {
    return "blocked_closure_readiness_failed";
  }

  return "candidate_all_closure_readiness_ready_for_owner_writeback";
}

function buildReleasePreflightGuards(submissionReadinessIndex) {
  const source = submissionReadinessIndex.releasePreflightGuards;

  if (!source) {
    return null;
  }

  return {
    sourceIndexPath: SUBMISSION_READINESS_INDEX_PATH,
    sourceGuardId: source.sourceGuardId,
    sourcePath: source.sourcePath,
    releaseSafetyScanGuard: source.releaseSafetyScanGuard,
    blockingInputRequestFreshnessGuard:
      source.blockingInputRequestFreshnessGuard,
    stillNoGo: true,
    canApplyAutomatically: false,
  };
}

export async function buildV1LaunchClosureReadinessIndex({
  repoRoot = repoRootDefault,
  guardOverrides = {},
  submissionReadinessIndexOverride = null,
} = {}) {
  const sourceGuards = await Promise.all(
    GUARD_SPECS.map(async (spec) =>
      Object.hasOwn(guardOverrides, spec.guardId)
        ? guardOverrides[spec.guardId]
        : readJson(repoRoot, spec.sourcePath),
    ),
  );
  const submissionReadinessIndex =
    submissionReadinessIndexOverride ||
    (await readJson(repoRoot, SUBMISSION_READINESS_INDEX_PATH));
  const guards = GUARD_SPECS.map((spec, index) =>
    buildGuardView({ spec, guard: sourceGuards[index] }),
  );
  const requirements = guards.flatMap((guard) => guard.requirements);
  const summary = buildSummary(guards, requirements);
  const releasePreflightGuards = buildReleasePreflightGuards(
    submissionReadinessIndex,
  );

  return {
    version: "v1-launch-closure-readiness-index-20260520",
    project: "夏日足球杯",
    releaseDate: "2026-06-11",
    generatedAt: "2026-05-20T22:30:00.000+08:00",
    status: statusFromSummary(summary),
    owner: "release owner",
    policy: {
      redactedReadinessIndexOnly: true,
      rawEvidenceCommitted: false,
      rawPayloadCommitted: false,
      rawMetricsCommitted: false,
      rawPrivateMappingCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      validatesClosureReadinessOnly: true,
      canApplyAutomatically: false,
    },
    generatedFrom: [
      ...GUARD_SPECS.map((spec) => spec.sourcePath),
      SUBMISSION_READINESS_INDEX_PATH,
    ],
    summary,
    ...(releasePreflightGuards ? { releasePreflightGuards } : {}),
    guards: guards.map((guard) => ({
      guardId: guard.guardId,
      sourcePath: guard.sourcePath,
      owner: guard.owner,
      sourceVersion: guard.sourceVersion,
      sourceStatus: guard.sourceStatus,
      status: guard.status,
      writebackTarget: guard.writebackTarget,
      nextCommand: guard.nextCommand,
      summary: guard.summary,
      sourceSummary: guard.sourceSummary,
    })),
    requirements,
    nextCommands: unique([
      ...GUARD_SPECS.map((spec) => spec.nextCommand),
      ...requirements.flatMap((requirement) => [
        requirement.nextCommand,
        ...(requirement.nextCommands || []),
      ]),
      "node tools/release/v1-launch-closure-readiness-index.mjs --print",
      "node tools/release/v1-launch-submission-readiness-index.mjs --print",
      "node tools/release/v1-launch-closure-readiness-index.test.mjs",
      "node tools/test/mvp-regression.mjs",
    ]),
  };
}

export async function writeV1LaunchClosureReadinessIndex({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
} = {}) {
  const index = await buildV1LaunchClosureReadinessIndex({ repoRoot });
  const absoluteOutputPath = path.isAbsolute(outputPath)
    ? outputPath
    : path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(index, null, 2)}\n`);

  return index;
}

function parseArgs(argv) {
  const args = {
    output: OUTPUT_PATH,
    print: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];

    if (value === "--output") {
      args.output = argv[index + 1];
      index += 1;
      continue;
    }

    if (value === "--print") {
      args.print = true;
      continue;
    }

    throw new Error(`Unknown argument: ${value}`);
  }

  return args;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const index = args.print
    ? await buildV1LaunchClosureReadinessIndex({
        repoRoot: repoRootDefault,
      })
    : await writeV1LaunchClosureReadinessIndex({
        repoRoot: repoRootDefault,
        outputPath: args.output,
      });

  process.stdout.write(`${JSON.stringify(index, null, 2)}\n`);
}
