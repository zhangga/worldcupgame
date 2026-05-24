#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateW302TelemetryLiveReview } from "./w3-02-telemetry-live-review-intake.mjs";
import { validateW304StagingLoadReview } from "./w3-04-staging-load-review-intake.mjs";
import { validateW402PlatformEvidenceReview } from "./w4-02-platform-evidence-review-intake.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-ops-review-draft-pack.json";
const TEMPLATE_PACK_PATH = "ops/release/w4-02-owner-review-template-pack.json";
const OPS_CLOSURE_READINESS_PATH =
  "ops/release/v1-launch-ops-closure-readiness.json";
const REQUIREMENTS = [
  {
    requirementId: "telemetry_live",
    reportPath: "ops/release/w3-02-telemetry-live-review-intake-report.json",
    validator: validateW302TelemetryLiveReview,
    closeFlag: "canCloseTelemetryLiveGate",
  },
  {
    requirementId: "staging_load_test",
    reportPath: "ops/release/w3-04-staging-load-review-intake-report.json",
    validator: validateW304StagingLoadReview,
    closeFlag: "canCloseStagingLoadGate",
  },
  {
    requirementId: "required_platform_flows",
    reportPath: "ops/release/w4-02-platform-evidence-review-intake-report.json",
    validator: validateW402PlatformEvidenceReview,
    closeFlag: "canCloseRequiredProductionFlows",
  },
];
const DEFAULT_DO_NOT_RECORD = [
  "raw telemetry payload",
  "raw load metrics",
  "raw platform payload",
  "raw screenshot or recording",
  "local absolute evidence path",
  "credential values",
  "private identifiers",
  "database export",
  "full console screenshot",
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

function requirementReadiness(closureReadiness, requirementId) {
  return (closureReadiness.requirements || []).find(
    (requirement) => requirement.requirementId === requirementId,
  );
}

function doNotRecordForTemplate(template, readiness) {
  return unique([
    ...DEFAULT_DO_NOT_RECORD,
    ...(template?.privateInputBoundary?.doNotRecord || []),
    ...(readiness?.doNotRecord || []),
  ]);
}

function recordOnlyForTemplate(template, readiness) {
  return unique([
    ...(readiness?.recordOnly || []),
    ...((template?.skeletonValidation?.recordOnly) || []),
    "evidence id",
    "owner conclusion",
  ]);
}

async function simulateIntake({ repoRoot, requirement, template }) {
  const contract = await readJson(repoRoot, template.contractPath);
  const validation = requirement.validator({
    review: template.skeleton,
    reviewPath: template.reportPath,
    contract,
  });

  return {
    status: validation.status,
    canUpdateEvidenceIndex: validation.canUpdateEvidenceIndex,
    canCloseRequirement: validation[requirement.closeFlag] === true,
    blockingReasons: validation.blockingReasons,
  };
}

async function buildDraft({ repoRoot, requirement, template, readiness }) {
  if (!template) {
    throw new Error(`Missing owner-review template for ${requirement.reportPath}`);
  }

  const draft = {
    requirementId: requirement.requirementId,
    owner: template.owners || [readiness?.owner || "unknown"],
    reportPath: template.reportPath,
    resultPath: template.outputPath,
    contractPath: template.contractPath,
    validateCommand: template.commands?.[0] || readiness?.nextCommand || "",
    sourceReadinessStatus: readiness?.status || "unknown",
    requiredTargetIds: template.requiredIds || [],
    requiredEvidenceKeys: template.requiredEvidenceKeys || [],
    recordOnly: recordOnlyForTemplate(template, readiness),
    doNotRecord: doNotRecordForTemplate(template, readiness),
    templateOnly: true,
    isEvidence: false,
    canUpdateTarget: false,
    skeleton: template.skeleton,
    skeletonValidation: template.skeletonValidation,
    materializeInstructions: {
      targetReportPath: template.reportPath,
      replaceTemplateOnly: true,
      requiredStatusAfterReplacement: "redacted_owner_review",
      runValidateCommand: template.commands?.[0] || readiness?.nextCommand || "",
      resultPath: template.outputPath,
      doNotCommitRawEvidence: true,
      ownerAction:
        "Replace every placeholder with real redacted evidence ids, owner conclusions, environment summaries, and boolean checks before running intake validation.",
    },
  };

  return {
    ...draft,
    intakeSimulation: await simulateIntake({
      repoRoot,
      requirement,
      template,
    }),
  };
}

function summarizeDrafts({ closureReadiness, drafts }) {
  return {
    draftCount: drafts.length,
    requirementCount: closureReadiness.summary.requirementCount,
    requiredTargetIdCount: drafts.reduce(
      (total, draft) => total + draft.requiredTargetIds.length,
      0,
    ),
    requiredEvidenceKeyCount: drafts.reduce(
      (total, draft) => total + draft.requiredEvidenceKeys.length,
      0,
    ),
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
        draft.doNotRecord.includes("raw telemetry payload") &&
        draft.doNotRecord.includes("raw load metrics") &&
        draft.doNotRecord.includes("raw platform payload") &&
        draft.doNotRecord.includes("raw screenshot or recording") &&
        draft.doNotRecord.includes("local absolute evidence path"),
    ),
    canUpdateEvidenceIndexes: false,
    stillNoGo: true,
  };
}

export async function buildV1LaunchOpsReviewDraftPack({
  repoRoot = repoRootDefault,
} = {}) {
  const templatePack = await readJson(repoRoot, TEMPLATE_PACK_PATH);
  const closureReadiness = await readJson(repoRoot, OPS_CLOSURE_READINESS_PATH);
  const drafts = [];

  for (const requirement of REQUIREMENTS) {
    drafts.push(
      await buildDraft({
        repoRoot,
        requirement,
        template: templateForReport(templatePack, requirement.reportPath),
        readiness: requirementReadiness(
          closureReadiness,
          requirement.requirementId,
        ),
      }),
    );
  }

  return {
    version: "v1-launch-ops-review-draft-pack-20260520",
    project: templatePack.project,
    releaseDate: templatePack.releaseDate,
    generatedAt: "2026-05-20T13:00:00.000+08:00",
    status: "drafts_need_real_ops_owner_evidence",
    owner: "观测负责人/压测负责人/社交传播负责人",
    policy: {
      redactedDraftsOnly: true,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      rawEvidenceCommitted: false,
      rawPayloadCommitted: false,
      rawMetricsCommitted: false,
      materializedReportFiles: false,
    },
    generatedFrom: [TEMPLATE_PACK_PATH, OPS_CLOSURE_READINESS_PATH],
    sourceTemplatePack: {
      version: templatePack.version,
      status: templatePack.status,
      templateOnly: templatePack.policy.templateOnly,
      skeletonsMustFailIntakeValidation:
        templatePack.policy.skeletonsMustFailIntakeValidation,
    },
    sourceClosureReadiness: {
      version: closureReadiness.version,
      status: closureReadiness.status,
      blockedRequirementIds: closureReadiness.summary.blockedRequirementIds,
      stillNoGo: closureReadiness.summary.stillNoGo,
    },
    summary: summarizeDrafts({ closureReadiness, drafts }),
    nextCommands: unique(drafts.map((draft) => draft.validateCommand)),
    drafts,
  };
}

async function writeDraftPack(repoRoot, outputPath = OUTPUT_PATH) {
  const draftPack = await buildV1LaunchOpsReviewDraftPack({ repoRoot });
  const absoluteOutputPath = path.isAbsolute(outputPath)
    ? outputPath
    : path.join(repoRoot, outputPath);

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
    ? await buildV1LaunchOpsReviewDraftPack({ repoRoot: repoRootDefault })
    : await writeDraftPack(repoRootDefault, args.output);

  process.stdout.write(`${JSON.stringify(draftPack, null, 2)}\n`);
}
