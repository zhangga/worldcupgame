#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateUxGameFeelReview } from "./ux-game-feel-review-intake.mjs";
import { validateW1CoreFlowReview } from "./w1-core-flow-review-intake.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-gui-review-draft-pack.json";
const CHECKLIST_PATH = "ops/release/v1-launch-gui-owner-checklist.json";
const TEMPLATE_PACK_PATH = "ops/release/w4-02-owner-review-template-pack.json";
const REQUIRED_REQUIREMENT_IDS = [
  "wave1_gui_evidence",
  "ux_game_feel_review",
];
const DEFAULT_DO_NOT_RECORD = [
  "raw screenshot or recording",
  "raw SID URL",
  "local absolute evidence path",
  "credential values",
  "private identity data",
  "raw platform payload",
];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function templateForReport(templatePack, reportPath) {
  return (templatePack.templates || []).find(
    (template) => template.reportPath === reportPath,
  );
}

function requiredEvidenceKeysForGroup(group, template) {
  return unique([
    ...(template?.requiredEvidenceKeys || []),
    ...group.captureTasks.flatMap((task) => task.evidenceKeysToCollect || []),
  ]);
}

function requiredTargetIdsForGroup(group) {
  return group.captureTasks.map((task) => task.id);
}

function doNotRecordForGroup(group, template) {
  return unique([
    ...DEFAULT_DO_NOT_RECORD,
    ...(template?.privateInputBoundary?.doNotRecord || []),
    ...group.captureTasks.flatMap((task) => task.doNotRecord || []),
  ]);
}

async function simulateIntake({ repoRoot, requirementId, draft }) {
  const contract = await readJson(repoRoot, draft.contractPath);
  const validation =
    requirementId === "wave1_gui_evidence"
      ? validateW1CoreFlowReview({
          review: draft.skeleton,
          reviewPath: draft.reportPath,
          contract,
        })
      : validateUxGameFeelReview({
          review: draft.skeleton,
          reviewPath: draft.reportPath,
          contract,
        });

  return {
    status: validation.status,
    canUpdateEvidenceIndex: validation.canUpdateEvidenceIndex,
    canCloseRequirement:
      requirementId === "wave1_gui_evidence"
        ? validation.canCloseGuiGate
        : validation.canCloseUxGate,
    blockingReasons: validation.blockingReasons,
  };
}

async function buildDraft({ repoRoot, group, template }) {
  if (!template) {
    throw new Error(`Missing owner-review template for ${group.reportPath}`);
  }

  const draft = {
    requirementId: group.requirementId,
    owner: "E",
    reportPath: group.reportPath,
    resultPath: group.resultPath,
    contractPath: group.contractPath,
    validateCommand: group.validateCommand,
    freshReviewNotBefore: group.freshReviewNotBefore,
    requiredReviewFields: group.requiredReviewFields || [],
    reviewFreshness: group.reviewFreshness,
    captureTaskCount: group.captureTaskCount,
    requiredTargetIds: requiredTargetIdsForGroup(group),
    requiredEvidenceKeys: requiredEvidenceKeysForGroup(group, template),
    recordOnly: unique(group.captureTasks.flatMap((task) => task.recordOnly || [])),
    doNotRecord: doNotRecordForGroup(group, template),
    templateOnly: true,
    isEvidence: false,
    canUpdateTarget: false,
    skeleton: template.skeleton,
    skeletonValidation: template.skeletonValidation,
    materializeInstructions: {
      targetReportPath: group.reportPath,
      replaceTemplateOnly: true,
      requiredStatusAfterReplacement: "redacted_owner_review",
      runValidateCommand: group.validateCommand,
      resultPath: group.resultPath,
      doNotCommitRawEvidence: true,
      reviewFreshness: {
        reviewedAtField: "reviewedAt",
        notBefore: group.freshReviewNotBefore,
        staleResultStatus: "blocked_unsafe_review_record",
      },
      ownerAction:
        "Replace every placeholder with real redacted evidence ids, owner conclusions, viewport values, and boolean checks before running intake validation.",
    },
  };

  return {
    ...draft,
    intakeSimulation: await simulateIntake({
      repoRoot,
      requirementId: group.requirementId,
      draft,
    }),
  };
}

function summarizeDrafts({ checklist, drafts }) {
  return {
    draftCount: drafts.length,
    captureGroupCount: checklist.summary.captureGroupCount,
    captureTaskCount: checklist.summary.captureTaskCount,
    requiredEvidenceKeyCount: checklist.summary.requiredEvidenceKeyCount,
    allDraftsHaveValidateCommands: drafts.every(
      (draft) => typeof draft.validateCommand === "string" && draft.validateCommand.length > 0,
    ),
    allDraftSkeletonsBlocked: drafts.every(
      (draft) =>
        draft.skeletonValidation?.canUpdateTarget === false &&
        draft.intakeSimulation?.status === "blocked_unsafe_review_record" &&
        draft.intakeSimulation?.canUpdateEvidenceIndex === false,
    ),
    allDraftsHaveRequiredEvidenceKeys: drafts.every(
      (draft) => draft.requiredEvidenceKeys.length > 0,
    ),
    allDraftsPreserveRecordBoundaries: drafts.every(
      (draft) =>
        draft.doNotRecord.includes("raw screenshot or recording") &&
        draft.doNotRecord.includes("raw SID URL") &&
        draft.doNotRecord.includes("local absolute evidence path"),
    ),
    allDraftsDeclareFreshReviewCutoff: drafts.every(
      (draft) =>
        typeof draft.freshReviewNotBefore === "string" &&
        draft.reviewFreshness?.notBefore === draft.freshReviewNotBefore,
    ),
    allDraftsRequireReviewedAt: drafts.every(
      (draft) =>
        (draft.requiredReviewFields || []).includes("reviewedAt") &&
        draft.reviewFreshness?.reviewedAtField === "reviewedAt",
    ),
    canUpdateEvidenceIndexes: false,
    stillNoGo: true,
  };
}

export async function buildV1LaunchGuiReviewDraftPack({
  repoRoot = repoRootDefault,
} = {}) {
  const checklist = await readJson(repoRoot, CHECKLIST_PATH);
  const templatePack = await readJson(repoRoot, TEMPLATE_PACK_PATH);
  const groups = REQUIRED_REQUIREMENT_IDS.map((requirementId) =>
    checklist.captureGroups.find((group) => group.requirementId === requirementId),
  );

  if (groups.some((group) => !group)) {
    throw new Error("GUI owner checklist is missing a required capture group");
  }

  const drafts = [];

  for (const group of groups) {
    drafts.push(
      await buildDraft({
        repoRoot,
        group,
        template: templateForReport(templatePack, group.reportPath),
      }),
    );
  }

  return {
    version: "v1-launch-gui-review-draft-pack-20260520",
    project: checklist.project,
    releaseDate: checklist.releaseDate,
    generatedAt: "2026-05-20T10:00:00.000+08:00",
    status: "drafts_need_real_owner_evidence",
    owner: "E",
    policy: {
      redactedDraftsOnly: true,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      rawEvidenceCommitted: false,
      materializedReportFiles: false,
    },
    generatedFrom: [CHECKLIST_PATH, TEMPLATE_PACK_PATH],
    sourceChecklist: {
      version: checklist.version,
      status: checklist.status,
      captureTaskCount: checklist.summary.captureTaskCount,
      stillNoGo: checklist.summary.stillNoGo,
    },
    sourceTemplatePack: {
      version: templatePack.version,
      status: templatePack.status,
      templateOnly: templatePack.policy.templateOnly,
      skeletonsMustFailIntakeValidation:
        templatePack.policy.skeletonsMustFailIntakeValidation,
    },
    readyRequirementIds: checklist.readyRequirementIds,
    summary: summarizeDrafts({ checklist, drafts }),
    nextCommands: unique(drafts.map((draft) => draft.validateCommand)),
    drafts,
  };
}

async function writeDraftPack(repoRoot, outputPath = OUTPUT_PATH) {
  const draftPack = await buildV1LaunchGuiReviewDraftPack({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(draftPack, null, 2)}\n`);

  return draftPack;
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
  const draftPack = args.print
    ? await buildV1LaunchGuiReviewDraftPack({ repoRoot: repoRootDefault })
    : await writeDraftPack(repoRootDefault, args.output);

  process.stdout.write(`${JSON.stringify(draftPack, null, 2)}\n`);
}
