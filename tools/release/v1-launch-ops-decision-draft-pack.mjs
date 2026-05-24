#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateM17MappingReview } from "./m17-mapping-review-intake.mjs";
import { validateW402ReleaseOwnerDowngradeReview } from "./w4-02-release-owner-downgrade-intake.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-ops-decision-draft-pack.json";
const TEMPLATE_PACK_PATH = "ops/release/w4-02-owner-review-template-pack.json";
const M17_OPS_CLOSURE_READINESS_PATH =
  "ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json";
const RELEASE_DECISION_GUARD_PATH =
  "ops/release/w4-02-release-decision-guard.json";
const DEFAULT_DO_NOT_RECORD = [
  "phone number",
  "private mapping table",
  "private contact fields",
  "raw evidence file",
  "raw screenshot or recording",
  "local evidence path",
  "credential values",
  "private identifiers",
  "raw platform payload",
  "raw user data",
  "session material",
];
const DRAFT_SPECS = [
  {
    draftId: "m17_mapping_review",
    requirementId: "ops_m17_mapping_review",
    templateReportPath:
      "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    sourceKind: "m17",
    validator: ({ skeleton, reportPath, contract }) =>
      validateM17MappingReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    closeFlag: "canCloseMappingBlocker",
    updateFlag: "canUpdateDryRunReports",
  },
  {
    draftId: "release_owner_downgrade",
    requirementId: "release_decision_guard",
    templateReportPath:
      "ops/release/w4-02-release-owner-downgrade-intake-report.json",
    sourceKind: "releaseDecision",
    validator: ({ skeleton, reportPath, contract }) =>
      validateW402ReleaseOwnerDowngradeReview({
        review: skeleton,
        reviewPath: reportPath,
        contract,
      }),
    closeFlag: "canSatisfyReleaseGuardDowngradePath",
    updateFlag: "canUpdateReleaseArtifacts",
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

function requiredFlowIds(contract) {
  return (contract.flowTargets || []).map((target) => target.targetId);
}

function requiredEvidenceKeys(contract) {
  return unique(
    (contract.flowTargets || []).flatMap(
      (target) => target.requiredEvidenceKeys || [],
    ),
  );
}

function requiredDowngradeTargetIds(contract) {
  return (contract.downgradeTargets || []).map((target) => target.targetId);
}

function recordOnlyForDraft(template, contract) {
  return unique([
    ...(template.privateInputBoundary?.allowedRecordOnly || []),
    ...(template.skeleton?.privateInputBoundary?.allowedRecordOnly || []),
    ...(contract.ownerReviewChecklist || []),
    "evidence id",
    "owner conclusion",
    "gate status",
  ]);
}

function doNotRecordForDraft(template, contract, m17ClosureReadiness) {
  return unique([
    ...DEFAULT_DO_NOT_RECORD,
    ...(template.privateInputBoundary?.doNotRecord || []),
    ...(template.skeleton?.privateInputBoundary?.doNotRecord || []),
    ...(m17ClosureReadiness.privateInputBoundary?.doNotRecord || []),
    ...(contract.releaseGateRefs?.doNotRecord || []),
  ]);
}

function privateInputBoundaryForDraft(template, m17ClosureReadiness) {
  return {
    requiredSource:
      template.privateInputBoundary?.requiredSource ||
      template.skeleton?.privateInputBoundary?.requiredSource ||
      m17ClosureReadiness.privateInputBoundary?.requiredSource ||
      "private owner source outside the repository",
    allowedRecordOnly: unique([
      ...(template.privateInputBoundary?.allowedRecordOnly || []),
      ...(template.skeleton?.privateInputBoundary?.allowedRecordOnly || []),
      ...(m17ClosureReadiness.privateInputBoundary?.allowedRecordOnly || []),
    ]),
    doNotRecord: unique([
      ...(template.privateInputBoundary?.doNotRecord || []),
      ...(template.skeleton?.privateInputBoundary?.doNotRecord || []),
      ...(m17ClosureReadiness.privateInputBoundary?.doNotRecord || []),
    ]),
  };
}

function sourceStatus({ spec, m17ClosureReadiness, releaseDecisionGuard }) {
  if (spec.sourceKind === "m17") {
    return {
      sourceReadinessStatus: m17ClosureReadiness.status,
      sourceResultStatus: m17ClosureReadiness.mappingResult?.resultStatus || "missing",
    };
  }

  return {
    sourceReadinessStatus:
      releaseDecisionGuard.releaseOwnerDowngradeGuard?.status || "unknown",
    sourceResultStatus:
      releaseDecisionGuard.releaseOwnerDowngradeGuard?.resultPresent === true
        ? "present"
        : "missing",
  };
}

function additionalReleaseDecisionFields({ spec, contract, releaseDecisionGuard }) {
  if (spec.sourceKind !== "releaseDecision") {
    return {};
  }

  return {
    requiredOpenItemIds: releaseDecisionGuard.requiredOpenItemIds || [],
    requiredOpenEvidenceIndexPaths:
      releaseDecisionGuard.evidenceIndexGuard?.openIndexPaths || [],
    requiredDowngradeTargetIds: requiredDowngradeTargetIds(contract),
    releaseSafetyScanGuard: releaseDecisionGuard.releaseSafetyScanGuard,
    blockingInputRequestFreshnessGuard:
      releaseDecisionGuard.blockingInputRequestFreshnessGuard,
    releaseOwnerDowngradeGuard:
      releaseDecisionGuard.releaseOwnerDowngradeGuard,
  };
}

function requiredPreflightGuardIdsForDraft(spec) {
  if (spec.sourceKind !== "releaseDecision") {
    return [];
  }

  return [
    "release_artifact_safety_scan",
    "blocking_input_request_freshness",
  ];
}

async function buildDraft({
  repoRoot,
  spec,
  template,
  m17ClosureReadiness,
  releaseDecisionGuard,
}) {
  if (!template) {
    throw new Error(
      `Missing owner-review template for ${spec.templateReportPath}`,
    );
  }

  const contract = await readJson(repoRoot, template.contractPath);
  const intakeSimulation = spec.validator({
    skeleton: template.skeleton,
    reportPath: template.reportPath,
    contract,
  });
  const privateInputBoundary = privateInputBoundaryForDraft(
    template,
    m17ClosureReadiness,
  );

  return {
    draftId: spec.draftId,
    requirementId: spec.requirementId,
    owner: template.owners || [],
    reportPath: template.reportPath,
    resultPath: template.outputPath,
    contractPath: template.contractPath,
    validateCommand: template.commands?.[0] || "",
    ...sourceStatus({ spec, m17ClosureReadiness, releaseDecisionGuard }),
    requiredTargetIds: template.requiredIds || [],
    requiredReviewIds: contract.requiredReviewIds || [],
    requiredAnonymousIds: contract.requiredAnonymousIds || [],
    requiredFlowIds: requiredFlowIds(contract),
    requiredEvidenceKeys: requiredEvidenceKeys(contract),
    ...additionalReleaseDecisionFields({
      spec,
      contract,
      releaseDecisionGuard,
    }),
    privateInputBoundary,
    recordOnly: recordOnlyForDraft(template, contract),
    doNotRecord: doNotRecordForDraft(
      template,
      contract,
      m17ClosureReadiness,
    ),
    templateOnly: true,
    isEvidence: false,
    canUpdateTarget: false,
    skeleton: template.skeleton,
    skeletonValidation: template.skeletonValidation,
    materializeInstructions: {
      targetReportPath: template.reportPath,
      replaceTemplateOnly: true,
      requiredStatusAfterReplacement:
        spec.sourceKind === "releaseDecision"
          ? "redacted_release_owner_downgrade_review"
          : "redacted_owner_review",
      requiredPreflightGuardIds: requiredPreflightGuardIdsForDraft(spec),
      runValidateCommand: template.commands?.[0] || "",
      resultPath: template.outputPath,
      doNotCommitRawEvidence: true,
      ownerAction:
        "Replace every placeholder with real redacted evidence ids, owner conclusions, accepted decisions, expiry and rollback summaries before running intake validation.",
    },
    intakeSimulation: {
      status: intakeSimulation.status,
      canUpdateDryRunReports:
        intakeSimulation.canUpdateDryRunReports === true,
      canUpdateReleaseArtifacts:
        intakeSimulation.canUpdateReleaseArtifacts === true,
      canCloseRequirement: intakeSimulation[spec.closeFlag] === true,
      blockingReasons: intakeSimulation.blockingReasons,
    },
  };
}

function summarizeDrafts({ drafts }) {
  return {
    draftCount: drafts.length,
    requiredTargetIdCount: drafts.reduce(
      (total, draft) => total + draft.requiredTargetIds.length,
      0,
    ),
    requiredReviewIdCount: drafts.reduce(
      (total, draft) => total + draft.requiredReviewIds.length,
      0,
    ),
    requiredAnonymousIdCount: drafts.reduce(
      (total, draft) => total + draft.requiredAnonymousIds.length,
      0,
    ),
    requiredFlowIdCount: drafts.reduce(
      (total, draft) => total + draft.requiredFlowIds.length,
      0,
    ),
    requiredEvidenceKeyCount: drafts.reduce(
      (total, draft) => total + draft.requiredEvidenceKeys.length,
      0,
    ),
    requiredDowngradeTargetCount: drafts.reduce(
      (total, draft) => total + (draft.requiredDowngradeTargetIds || []).length,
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
        draft.intakeSimulation?.canCloseRequirement === false &&
        draft.intakeSimulation?.canUpdateDryRunReports === false &&
        draft.intakeSimulation?.canUpdateReleaseArtifacts === false,
    ),
    allDraftsHavePrivateInputBoundary: drafts.every(
      (draft) =>
        draft.privateInputBoundary?.requiredSource ===
        "private M17 mapping source outside the repository",
    ),
    allDraftsPreserveRecordBoundaries: drafts.every(
      (draft) =>
        draft.doNotRecord.includes("phone number") &&
        draft.doNotRecord.includes("private mapping table") &&
        draft.doNotRecord.includes("local evidence path") &&
        draft.doNotRecord.includes("raw platform payload"),
    ),
    canUpdateDryRunReports: false,
    canUpdateReleaseArtifacts: false,
    canCloseOpsOrReleaseDecisionRequirements: false,
    stillNoGo: true,
  };
}

export async function buildV1LaunchOpsDecisionDraftPack({
  repoRoot = repoRootDefault,
} = {}) {
  const templatePack = await readJson(repoRoot, TEMPLATE_PACK_PATH);
  const m17ClosureReadiness = await readJson(
    repoRoot,
    M17_OPS_CLOSURE_READINESS_PATH,
  );
  const releaseDecisionGuard = await readJson(
    repoRoot,
    RELEASE_DECISION_GUARD_PATH,
  );
  const drafts = [];

  for (const spec of DRAFT_SPECS) {
    drafts.push(
      await buildDraft({
        repoRoot,
        spec,
        template: templateForReport(templatePack, spec.templateReportPath),
        m17ClosureReadiness,
        releaseDecisionGuard,
      }),
    );
  }

  return {
    version: "v1-launch-ops-decision-draft-pack-20260520",
    project: templatePack.project,
    releaseDate: templatePack.releaseDate,
    generatedAt: "2026-05-20T15:00:00.000+08:00",
    status: "drafts_need_private_ops_or_release_owner_input",
    owner: "A/release owner",
    policy: {
      redactedDraftsOnly: true,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      rawEvidenceCommitted: false,
      rawPrivateMappingCommitted: false,
      materializedReportFiles: false,
    },
    generatedFrom: [
      TEMPLATE_PACK_PATH,
      M17_OPS_CLOSURE_READINESS_PATH,
      RELEASE_DECISION_GUARD_PATH,
    ],
    sourceTemplatePack: {
      version: templatePack.version,
      status: templatePack.status,
      templateOnly: templatePack.policy.templateOnly,
      skeletonsMustFailIntakeValidation:
        templatePack.policy.skeletonsMustFailIntakeValidation,
    },
    sourceM17ClosureReadiness: {
      version: m17ClosureReadiness.version,
      status: m17ClosureReadiness.status,
      stillNoGo: m17ClosureReadiness.summary.stillNoGo,
    },
    sourceReleaseDecisionGuard: {
      version: releaseDecisionGuard.version,
      status: releaseDecisionGuard.recordedDecision.status,
      releaseOwnerDowngradeStatus:
        releaseDecisionGuard.releaseOwnerDowngradeGuard.status,
      canEnterProductionRc: releaseDecisionGuard.canEnterProductionRc,
      releaseSafetyScanGuard: releaseDecisionGuard.releaseSafetyScanGuard,
      blockingInputRequestFreshnessGuard:
        releaseDecisionGuard.blockingInputRequestFreshnessGuard,
      releaseOwnerDowngradeGuard:
        releaseDecisionGuard.releaseOwnerDowngradeGuard,
    },
    summary: summarizeDrafts({ drafts }),
    nextCommands: unique(drafts.map((draft) => draft.validateCommand)),
    drafts,
  };
}

async function writeDraftPack(repoRoot, outputPath = OUTPUT_PATH) {
  const draftPack = await buildV1LaunchOpsDecisionDraftPack({ repoRoot });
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
    ? await buildV1LaunchOpsDecisionDraftPack({ repoRoot: repoRootDefault })
    : await writeDraftPack(repoRootDefault, args.output);

  process.stdout.write(`${JSON.stringify(draftPack, null, 2)}\n`);
}
