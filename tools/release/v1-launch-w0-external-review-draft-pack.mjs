#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateW001CloudBaseLiveReview } from "./w0-01-cloudbase-live-review-intake.mjs";
import { validateLiveSmokeReport } from "./w0-01-live-smoke-report-intake.mjs";
import { validateW002DataSourceLiveReview } from "./w0-02-data-source-live-review-intake.mjs";
import { validateLiveSampleReport } from "./w0-02-live-sample-report-intake.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-w0-external-review-draft-pack.json";
const TEMPLATE_PACK_PATH = "ops/release/w4-02-owner-review-template-pack.json";
const W0_CLOSURE_READINESS_PATH =
  "ops/release/w0-external-closure-readiness.json";
const DEFAULT_DO_NOT_RECORD = [
  "raw CloudBase payload",
  "raw provider payload",
  "raw platform payload",
  "raw screenshot or recording",
  "local absolute evidence path",
  "credential values",
  "private identifiers",
  "database export",
  "full console screenshot",
  "provider account URL",
];
const DRAFT_SPECS = [
  {
    draftId: "cloudbase_live_smoke_report_dev",
    requirementId: "cloudbase_live_smoke",
    environmentAlias: "dev",
    templateReportPath: "ops/release/w0-01-cloudbase-live-smoke-report.<env>.json",
    closeFlag: "canUpdateEvidenceIndex",
    validator: ({ skeleton, reportPath, contract }) =>
      validateLiveSmokeReport({ report: skeleton, reportPath, contract }),
  },
  {
    draftId: "cloudbase_live_smoke_report_staging",
    requirementId: "cloudbase_live_smoke",
    environmentAlias: "staging",
    templateReportPath: "ops/release/w0-01-cloudbase-live-smoke-report.<env>.json",
    closeFlag: "canUpdateEvidenceIndex",
    validator: ({ skeleton, reportPath, contract }) =>
      validateLiveSmokeReport({ report: skeleton, reportPath, contract }),
  },
  {
    draftId: "cloudbase_live_review",
    requirementId: "cloudbase_live_smoke",
    templateReportPath: "ops/release/w0-01-cloudbase-live-review-intake-report.json",
    closeFlag: "canCloseCloudBaseLiveGate",
    validator: ({ skeleton, reportPath, contract }) =>
      validateW001CloudBaseLiveReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
  },
  {
    draftId: "data_source_live_sample_report",
    requirementId: "data_source_live_sample",
    templateReportPath: "ops/data-source/w0-02-live-sample-report.json",
    closeFlag: "canCloseProductionGate",
    validator: ({ skeleton, reportPath, contract }) =>
      validateLiveSampleReport({ report: skeleton, reportPath, contract }),
  },
  {
    draftId: "data_source_live_review",
    requirementId: "data_source_live_sample",
    templateReportPath:
      "ops/release/w0-02-data-source-live-review-intake-report.json",
    closeFlag: "canCloseDataSourceLiveGate",
    validator: ({ skeleton, reportPath, contract }) =>
      validateW002DataSourceLiveReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
  },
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

function actualizePath(value, environmentAlias) {
  return environmentAlias ? value.replaceAll("<env>", environmentAlias) : value;
}

function actualizeSkeleton(skeleton, environmentAlias) {
  if (!environmentAlias) {
    return skeleton;
  }

  return JSON.parse(
    JSON.stringify(skeleton)
      .replaceAll("<env>", environmentAlias)
      .replaceAll(
        "dev-or-staging or provider summary",
        `${environmentAlias} environment summary`,
      ),
  );
}

function resultReadiness(readiness, resultPath) {
  const reportResult = (readiness?.reportResults || []).find(
    (result) => result.path === resultPath,
  );

  if (reportResult) {
    return reportResult;
  }

  if (readiness?.reviewResult?.path === resultPath) {
    return readiness.reviewResult;
  }

  return undefined;
}

function requiredFlowIds(contract) {
  return (contract.flowMappings || []).map((flow) => flow.flowId);
}

function requiredEvidenceKeys(template, contract) {
  return unique([
    ...(template.requiredEvidenceKeys || []),
    ...(contract.flowMappings || []).flatMap(
      (flow) => flow.requiredEvidence || [],
    ),
  ]);
}

function requiredProviders(contract) {
  return unique(
    (contract.flowMappings || []).flatMap(
      (flow) => flow.requiredProviders || [],
    ),
  );
}

function requiredFields(contract) {
  return unique(
    (contract.flowMappings || []).flatMap((flow) => flow.requiredFields || []),
  );
}

function recordOnlyForDraft(template, readiness, contract) {
  return unique([
    ...(readiness?.recordOnly || []),
    ...(contract.ownerReviewChecklist || []),
    ...((template.skeletonValidation?.recordOnly) || []),
    "evidence id",
    "owner conclusion",
  ]);
}

function doNotRecordForDraft(template, readiness, contract) {
  return unique([
    ...DEFAULT_DO_NOT_RECORD,
    ...(template.privateInputBoundary?.doNotRecord || []),
    ...(readiness?.doNotRecord || []),
    ...(contract.flowMappings || []).flatMap((flow) => flow.doNotRecord || []),
  ]);
}

async function buildDraft({ repoRoot, spec, template, readiness }) {
  if (!template) {
    throw new Error(
      `Missing owner-review template for ${spec.templateReportPath}`,
    );
  }

  const reportPath = actualizePath(template.reportPath, spec.environmentAlias);
  const resultPath = actualizePath(template.outputPath, spec.environmentAlias);
  const validateCommand = actualizePath(
    template.commands?.[0] || readiness?.nextCommand || "",
    spec.environmentAlias,
  );
  const skeleton = actualizeSkeleton(template.skeleton, spec.environmentAlias);
  const contract = await readJson(repoRoot, template.contractPath);
  const intakeSimulation = spec.validator({
    skeleton,
    reportPath,
    contract,
  });
  const resultStatus = resultReadiness(readiness, resultPath)?.resultStatus;

  return {
    draftId: spec.draftId,
    requirementId: spec.requirementId,
    owner: template.owners || [readiness?.owner || "unknown"],
    environmentAlias: spec.environmentAlias || null,
    reportPath,
    resultPath,
    contractPath: template.contractPath,
    validateCommand,
    sourceReadinessStatus: readiness?.status || "unknown",
    sourceResultStatus: resultStatus || "missing",
    requiredTargetIds: template.requiredIds || [],
    requiredFlowIds: requiredFlowIds(contract),
    requiredEvidenceKeys: requiredEvidenceKeys(template, contract),
    requiredProviders: requiredProviders(contract),
    requiredFields: requiredFields(contract),
    recordOnly: recordOnlyForDraft(template, readiness, contract),
    doNotRecord: doNotRecordForDraft(template, readiness, contract),
    templateOnly: true,
    isEvidence: false,
    canUpdateTarget: false,
    skeleton,
    skeletonValidation: template.skeletonValidation,
    materializeInstructions: {
      targetReportPath: reportPath,
      replaceTemplateOnly: true,
      requiredStatusAfterReplacement: "redacted_owner_review",
      runValidateCommand: validateCommand,
      resultPath,
      doNotCommitRawEvidence: true,
      ownerAction:
        "Replace every placeholder with real redacted evidence ids, sanitized summaries, owner conclusions, and required environment/provider checks before running intake validation.",
    },
    intakeSimulation: {
      status: intakeSimulation.status,
      canUpdateEvidenceIndex: intakeSimulation.canUpdateEvidenceIndex,
      canCloseRequirement: intakeSimulation[spec.closeFlag] === true,
      blockingReasons: intakeSimulation.blockingReasons,
    },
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
    requiredFlowIdCount: drafts.reduce(
      (total, draft) => total + draft.requiredFlowIds.length,
      0,
    ),
    allDraftsHaveValidateCommands: drafts.every(
      (draft) =>
        typeof draft.validateCommand === "string" &&
        draft.validateCommand.length > 0,
    ),
    allDraftSkeletonsBlocked: drafts.every(
      (draft) =>
        draft.skeletonValidation?.canUpdateTarget === false &&
        draft.intakeSimulation?.canUpdateEvidenceIndex === false,
    ),
    allDraftsHaveCoverageTargets: drafts.every(
      (draft) =>
        draft.requiredTargetIds.length > 0 ||
        draft.requiredFlowIds.length > 0,
    ),
    allDraftsPreserveRecordBoundaries: drafts.every(
      (draft) =>
        draft.doNotRecord.includes("raw CloudBase payload") &&
        draft.doNotRecord.includes("raw provider payload") &&
        draft.doNotRecord.includes("raw platform payload") &&
        draft.doNotRecord.includes("credential values") &&
        draft.doNotRecord.includes("full console screenshot"),
    ),
    canUpdateEvidenceIndexes: false,
    canCloseExternalLiveRequirements: false,
    stillNoGo: true,
  };
}

export async function buildV1LaunchW0ExternalReviewDraftPack({
  repoRoot = repoRootDefault,
} = {}) {
  const templatePack = await readJson(repoRoot, TEMPLATE_PACK_PATH);
  const closureReadiness = await readJson(repoRoot, W0_CLOSURE_READINESS_PATH);
  const drafts = [];

  for (const spec of DRAFT_SPECS) {
    drafts.push(
      await buildDraft({
        repoRoot,
        spec,
        template: templateForReport(templatePack, spec.templateReportPath),
        readiness: requirementReadiness(closureReadiness, spec.requirementId),
      }),
    );
  }

  return {
    version: "v1-launch-w0-external-review-draft-pack-20260520",
    project: templatePack.project,
    releaseDate: templatePack.releaseDate,
    generatedAt: "2026-05-20T14:00:00.000+08:00",
    status: "drafts_need_real_w0_external_owner_evidence",
    owner: "C/D",
    policy: {
      redactedDraftsOnly: true,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      rawEvidenceCommitted: false,
      rawPayloadCommitted: false,
      materializedReportFiles: false,
    },
    generatedFrom: [TEMPLATE_PACK_PATH, W0_CLOSURE_READINESS_PATH],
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
  const draftPack = await buildV1LaunchW0ExternalReviewDraftPack({ repoRoot });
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
    ? await buildV1LaunchW0ExternalReviewDraftPack({ repoRoot: repoRootDefault })
    : await writeDraftPack(repoRootDefault, args.output);

  process.stdout.write(`${JSON.stringify(draftPack, null, 2)}\n`);
}
