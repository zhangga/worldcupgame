#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const PREFLIGHT_PATH = "ops/release/v1-launch-gui-evidence-preflight.json";
const OUTPUT_PATH = "ops/release/v1-launch-gui-owner-checklist.json";

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function platformNamesForEvidenceKeys(evidenceKeys) {
  const platforms = [];

  if (evidenceKeys.some((key) => /fresh_cocos_720x1280/.test(key))) {
    platforms.push("Cocos Preview");
  }

  if (evidenceKeys.some((key) => /fresh_wdt_720x1280/.test(key))) {
    platforms.push("WDT");
  }

  return platforms;
}

function ownerConclusionKeyFor(evidenceKeys) {
  return evidenceKeys.find(
    (key) =>
      /^owner_conclusion_/.test(key) ||
      key === "ux_owner_signoff" ||
      key === "cocos_information_json_release_owner_confirmation",
  );
}

function itemForReport({ item, report }) {
  const evidenceKeysToCollect = (item.missingEvidence || []).filter((key) =>
    report.requiredEvidenceKeys.includes(key),
  );

  const checklistItem = {
    id: item.id,
    type: item.type,
    status: item.status,
    evidenceIndexPath: item.evidenceIndexPath,
    evidenceKeysToCollect,
    platforms: platformNamesForEvidenceKeys(evidenceKeysToCollect),
    ownerConclusionKey: ownerConclusionKeyFor(evidenceKeysToCollect),
    itemAcceptanceChecks: item.acceptanceChecks || [],
    recordOnly: item.recordOnly || [],
    doNotRecord: item.doNotRecord || [],
    outputRefs: item.outputRefs || [],
    fallbackDecision: item.fallbackDecision || "",
  };

  if (item.cocosInformation) {
    checklistItem.cocosInformation = item.cocosInformation;
  }

  return checklistItem;
}

function buildCaptureGroup({ report, captureQueue }) {
  const captureTasks = captureQueue
    .filter((item) => report.captureItemIds.includes(item.id))
    .map((item) => itemForReport({ item, report }));

  return {
    requirementId: report.requirementId,
    reportPath: report.reportPath,
    resultPath: report.resultPath,
    contractPath: report.contractPath,
    validateCommand: report.validateCommand,
    acceptedReviewVersion: report.acceptedReviewVersion,
    freshReviewNotBefore: report.freshReviewNotBefore,
    requiredReviewFields: report.requiredReviewFields || [],
    reviewFreshness: report.reviewFreshness,
    requiredOrientation: report.requiredOrientation,
    requiredViewport: report.requiredViewport,
    reportRequiredChecks: report.requiredChecks,
    captureTaskCount: captureTasks.length,
    requiredEvidenceKeyCount: report.requiredEvidenceKeys.length,
    rawEvidenceCommittedRequired: report.rawEvidenceCommittedRequired,
    resultMustBeGeneratedByValidateCommand:
      report.resultMustBeGeneratedByValidateCommand,
    templateSkeletonBlocked: report.templateSkeletonBlocked,
    captureTasks,
  };
}

function summarizeChecklist(captureGroups) {
  const captureTasks = captureGroups.flatMap((group) => group.captureTasks);

  return {
    captureGroupCount: captureGroups.length,
    captureTaskCount: captureTasks.length,
    requiredEvidenceKeyCount: captureGroups.reduce(
      (total, group) => total + group.requiredEvidenceKeyCount,
      0,
    ),
    allGroupsHaveValidateCommands: captureGroups.every(
      (group) => typeof group.validateCommand === "string" && group.validateCommand.length > 0,
    ),
    allTasksHaveFallbackDecisions: captureTasks.every(
      (task) => typeof task.fallbackDecision === "string" && task.fallbackDecision.length > 0,
    ),
    allTasksBlockRawEvidence: captureTasks.every((task) =>
      (task.doNotRecord || []).some((rule) => /raw screenshot or recording|raw SID URL/i.test(rule)),
    ),
    allGroupsDeclareFreshReviewCutoff: captureGroups.every(
      (group) =>
        typeof group.freshReviewNotBefore === "string" &&
        group.reviewFreshness?.notBefore === group.freshReviewNotBefore,
    ),
    allGroupsRequireReviewedAt: captureGroups.every(
      (group) =>
        (group.requiredReviewFields || []).includes("reviewedAt") &&
        group.reviewFreshness?.reviewedAtField === "reviewedAt",
    ),
    stillNoGo: true,
  };
}

export async function buildV1LaunchGuiOwnerChecklist({
  repoRoot = repoRootDefault,
} = {}) {
  const preflight = await readJson(repoRoot, PREFLIGHT_PATH);
  const captureGroups = preflight.reportAssemblyPlan.reports.map((report) =>
    buildCaptureGroup({
      report,
      captureQueue: preflight.captureQueue,
    }),
  );

  return {
    version: "v1-launch-gui-owner-checklist-20260520",
    project: preflight.project,
    releaseDate: preflight.releaseDate,
    generatedAt: "2026-05-20T07:00:00.000+08:00",
    status: "manual_gui_owner_capture_needed",
    owner: preflight.owner,
    policy: {
      redactedChecklistOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
    },
    generatedFrom: [PREFLIGHT_PATH],
    sourcePreflight: {
      version: preflight.version,
      status: preflight.status,
      reportAssemblyPlanStillNoGo:
        preflight.reportAssemblyPlan?.stillNoGo === true,
      sourceCompletionAuditStatus: preflight.sourceCompletionAudit?.status,
      canEnterProductionRc:
        preflight.sourceCompletionAudit?.canEnterProductionRc === true,
    },
    readyRequirementIds: preflight.readyRequirementIds,
    summary: summarizeChecklist(captureGroups),
    validationCommands: unique(
      captureGroups.map((group) => group.validateCommand),
    ),
    minimumEvidenceOutputs: preflight.minimumEvidenceOutputs,
    captureGroups,
  };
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

async function writeJson(relativePath, value) {
  const outputPath = path.join(repoRootDefault, relativePath);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(value, null, 2)}\n`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const checklist = await buildV1LaunchGuiOwnerChecklist();

  if (args.print) {
    console.log(JSON.stringify(checklist, null, 2));
    return;
  }

  await writeJson(args.output, checklist);
  console.log(`Wrote ${args.output}`);
}

if (process.argv[1] === __filename) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
