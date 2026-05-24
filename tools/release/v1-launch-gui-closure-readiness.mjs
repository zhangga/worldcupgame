#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-gui-closure-readiness.json";
const CHECKLIST_PATH = "ops/release/v1-launch-gui-owner-checklist.json";
const W1_INDEX_PATH = "ops/release/w1-core-flow-gui-evidence-index.json";
const UX_INDEX_PATH = "ops/release/ux-game-feel-evidence-index.json";
const W1_RESULT_PATH = "ops/release/w1-core-flow-review-intake-result.json";
const UX_RESULT_PATH = "ops/release/ux-game-feel-review-intake-result.json";

const REQUIREMENTS = [
  {
    requirementId: "wave1_gui_evidence",
    label: "Wave 1 core-flow GUI evidence",
    resultPath: W1_RESULT_PATH,
    evidenceIndexPath: W1_INDEX_PATH,
    closeFlag: "canCloseGuiGate",
    nextCommand:
      "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json",
  },
  {
    requirementId: "ux_game_feel_review",
    label: "UX game-feel Player Home evidence",
    resultPath: UX_RESULT_PATH,
    evidenceIndexPath: UX_INDEX_PATH,
    closeFlag: "canCloseUxGate",
    nextCommand:
      "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
  },
];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

async function readOptionalJson(repoRoot, relativePath) {
  try {
    return {
      exists: true,
      value: await readJson(repoRoot, relativePath),
    };
  } catch (error) {
    if (error?.code === "ENOENT") {
      return {
        exists: false,
        value: null,
      };
    }

    throw error;
  }
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function openItemsFromIndex(requirementId, index) {
  if (requirementId === "wave1_gui_evidence") {
    return (index.surfaces || [])
      .filter((surface) => surface.status !== "pass")
      .map((surface) => surface.id);
  }

  const openSurfaceIds = (index.surfaces || [])
    .filter((surface) => surface.status !== "pass")
    .map((surface) => surface.id);

  if (index.clientSettingsReview?.status && index.clientSettingsReview.status !== "pass") {
    openSurfaceIds.push("client/settings/v2/packages/information.json");
  }

  return openSurfaceIds;
}

function evidenceIndexSummary(requirementId, index, evidenceIndexPath) {
  const openItemIds = openItemsFromIndex(requirementId, index);

  return {
    path: evidenceIndexPath,
    currentStatus: index.status,
    productionStatus: index.productionStatus || index.status,
    openItemCount: openItemIds.length,
    openItemIds,
  };
}

function safeCandidateUpdates(result) {
  return (result?.indexUpdates || []).filter(
    (update) => update.status === "candidate_evidence_ready",
  );
}

function resultStatus({
  resultExists,
  result,
  canCloseRequirement,
  candidateUpdates,
}) {
  if (!resultExists) {
    return "blocked_missing_intake_result";
  }

  if (result?.canUpdateEvidenceIndex !== true) {
    return "blocked_intake_result_not_accepted";
  }

  if (!canCloseRequirement) {
    return "blocked_partial_owner_result";
  }

  if (candidateUpdates.length === 0) {
    return "blocked_no_candidate_index_updates";
  }

  return "candidate_ready_for_evidence_index_update";
}

function buildRequirementReadiness({
  requirement,
  index,
  resultExists,
  result,
}) {
  const evidenceIndex = evidenceIndexSummary(
    requirement.requirementId,
    index,
    requirement.evidenceIndexPath,
  );
  const candidateUpdates = safeCandidateUpdates(result);
  const canCloseRequirement =
    result?.canUpdateEvidenceIndex === true &&
    result?.[requirement.closeFlag] === true &&
    result?.status === "accepted_for_owner_review";
  const status = resultStatus({
    resultExists,
    result,
    canCloseRequirement,
    candidateUpdates,
  });

  return {
    requirementId: requirement.requirementId,
    label: requirement.label,
    status,
    resultPath: requirement.resultPath,
    resultExists,
    resultStatus: result?.status || "missing",
    canUpdateEvidenceIndex: result?.canUpdateEvidenceIndex === true,
    canCloseRequirement,
    candidateEvidenceUpdateCount: candidateUpdates.length,
    evidenceIndex,
    openItemIds: evidenceIndex.openItemIds,
    candidateUpdates: candidateUpdates.map((update) => ({
      targetId: update.targetId,
      type: update.type,
      status: update.status,
      requiredEvidenceKeys: update.requiredEvidenceKeys || [],
      candidateEvidenceRef: update.candidateEvidenceRef,
      outputRefs: unique([
        requirement.evidenceIndexPath,
        ...(update.outputRefs || []),
      ]),
      recordOnly: update.recordOnly || [],
    })),
    blockingReasons: resultExists
      ? result?.blockingReasons || []
      : [`missing intake result: ${requirement.resultPath}`],
    nextCommand: requirement.nextCommand,
    recordOnly: [
      "evidence id",
      "owner conclusion",
      "gate status",
      "platform",
      "viewport",
    ],
    doNotRecord: [
      "raw evidence file",
      "raw screenshot or recording",
      "private contact fields",
      "credential values",
      "database export",
      "raw platform payload",
      "raw device identifier",
      "local absolute evidence path",
      "raw SID URL",
      "local profile cache",
    ],
  };
}

function buildUpdatePlan(requirements) {
  const updateGroups = requirements
    .filter(
      (requirement) =>
        requirement.status === "candidate_ready_for_evidence_index_update",
    )
    .map((requirement) => ({
      requirementId: requirement.requirementId,
      evidenceIndexPath: requirement.evidenceIndex.path,
      currentIndexStatus: requirement.evidenceIndex.currentStatus,
      openItemIds: requirement.openItemIds,
      candidateUpdates: requirement.candidateUpdates,
      requiredOwnerAction:
        "Owner must manually update the redacted evidence index with accepted evidence ids and conclusions; this generated plan must not write evidence indexes automatically.",
    }));

  return {
    canApplyAutomatically: false,
    requiresOwnerIndexWriteback: updateGroups.length > 0,
    updateGroups,
  };
}

function buildSummary(requirements) {
  const missingResultCount = requirements.filter(
    (requirement) => requirement.resultExists === false,
  ).length;
  const candidateRequirementIds = requirements
    .filter(
      (requirement) =>
        requirement.status === "candidate_ready_for_evidence_index_update",
    )
    .map((requirement) => requirement.requirementId);
  const blockedRequirementIds = requirements
    .filter(
      (requirement) =>
        requirement.status !== "candidate_ready_for_evidence_index_update",
    )
    .map((requirement) => requirement.requirementId);
  const acceptedResultCount = candidateRequirementIds.length;
  const candidateEvidenceUpdateCount = requirements.reduce(
    (total, requirement) => total + requirement.candidateEvidenceUpdateCount,
    0,
  );

  return {
    requirementCount: requirements.length,
    missingResultCount,
    acceptedResultCount,
    candidateEvidenceUpdateCount,
    blockedRequirementIds,
    candidateRequirementIds,
    canUpdateEvidenceIndexes:
      requirements.length > 0 &&
      requirements.every(
        (requirement) =>
          requirement.status === "candidate_ready_for_evidence_index_update",
      ),
    canCloseGuiEvidenceRequirements: false,
    stillNoGo: true,
  };
}

function statusFromSummary(summary) {
  if (summary.missingResultCount > 0) {
    return "blocked_missing_owner_results";
  }

  if (summary.canUpdateEvidenceIndexes) {
    return "candidate_owner_results_ready";
  }

  return "blocked_owner_results_not_ready";
}

export async function buildV1LaunchGuiClosureReadiness({
  repoRoot = repoRootDefault,
  resultOverrides = {},
} = {}) {
  const checklist = await readJson(repoRoot, CHECKLIST_PATH);
  const w1Index = await readJson(repoRoot, W1_INDEX_PATH);
  const uxIndex = await readJson(repoRoot, UX_INDEX_PATH);
  const resultReads = {};

  for (const requirement of REQUIREMENTS) {
    if (Object.hasOwn(resultOverrides, requirement.requirementId)) {
      resultReads[requirement.requirementId] = {
        exists: true,
        value: resultOverrides[requirement.requirementId],
      };
    } else {
      resultReads[requirement.requirementId] = await readOptionalJson(
        repoRoot,
        requirement.resultPath,
      );
    }
  }

  const indexes = {
    wave1_gui_evidence: w1Index,
    ux_game_feel_review: uxIndex,
  };
  const requirements = REQUIREMENTS.map((requirement) =>
    buildRequirementReadiness({
      requirement,
      index: indexes[requirement.requirementId],
      resultExists: resultReads[requirement.requirementId].exists,
      result: resultReads[requirement.requirementId].value,
    }),
  );
  const summary = buildSummary(requirements);

  return {
    version: "v1-launch-gui-closure-readiness-20260520",
    project: checklist.project,
    releaseDate: checklist.releaseDate,
    generatedAt: "2026-05-20T08:00:00.000+08:00",
    status: statusFromSummary(summary),
    owner: "E",
    policy: {
      redactedReadinessOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      stillNoGoUntilEvidenceIndexesUpdated: true,
    },
    generatedFrom: [
      CHECKLIST_PATH,
      W1_INDEX_PATH,
      UX_INDEX_PATH,
      W1_RESULT_PATH,
      UX_RESULT_PATH,
    ],
    sourceChecklist: {
      version: checklist.version,
      status: checklist.status,
      readyRequirementIds: checklist.readyRequirementIds,
      generatedReportsAreNotEvidence:
        checklist.policy?.generatedReportsAreNotEvidence === true,
    },
    summary,
    requirements,
    updatePlan: buildUpdatePlan(requirements),
    nextCommands: [
      "node tools/release/v1-launch-gui-owner-checklist.mjs --print",
      ...REQUIREMENTS.map((requirement) => requirement.nextCommand),
      "node tools/release/v1-launch-gui-closure-readiness.mjs --print",
      "node tools/release/v1-launch-completion-audit.mjs --print",
    ],
  };
}

async function writeReadiness(repoRoot, outputPath = OUTPUT_PATH) {
  const readiness = await buildV1LaunchGuiClosureReadiness({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(readiness, null, 2)}\n`);

  return readiness;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const print = process.argv.includes("--print");
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : OUTPUT_PATH;
  const readiness = print
    ? await buildV1LaunchGuiClosureReadiness({ repoRoot: repoRootDefault })
    : await writeReadiness(repoRootDefault, outputPath);

  process.stdout.write(`${JSON.stringify(readiness, null, 2)}\n`);
}
