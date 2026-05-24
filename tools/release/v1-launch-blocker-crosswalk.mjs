#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const CROSSWALK_PATH = "ops/release/v1-launch-blocker-crosswalk.json";
const AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const OWNER_HANDOFF_PATH = "ops/release/w4-02-owner-handoff.json";
const TEMPLATE_PACK_PATH = "ops/release/w4-02-owner-review-template-pack.json";
const READINESS_SUMMARY_PATH = "ops/release/w4-02-readiness-summary.json";

const RAW_EVIDENCE_MARKERS = [
  /ops\/playtest\/.*\/evidence\//i,
  /API[_-]?KEY|TOKEN|SECRET/i,
  /openid|unionid/i,
  /1[3-9][0-9]{9}/,
];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function flattenHandoffItems(handoff) {
  return (handoff.owners || []).flatMap((ownerGroup) =>
    (ownerGroup.items || []).map((item) => ({
      ...item,
      ownerGroup: ownerGroup.owner,
    })),
  );
}

function mapHandoffItemsById(handoffItems) {
  return new Map(handoffItems.map((item) => [item.id, item]));
}

function sanitizeCommand(command) {
  return String(command)
    .replace(
      /^API_FOOTBALL_KEY=<redacted> FOOTBALL_DATA_TOKEN=<redacted> /,
      "",
    )
    .replace(/API_FOOTBALL_KEY|FOOTBALL_DATA_TOKEN/g, "provider credential env");
}

function isReleaseOwnerDowngradeCommand(command) {
  return String(command).includes("w4-02-release-owner-downgrade-intake.mjs");
}

function isOpsDecisionSubmissionIntegrityCommand(command) {
  return String(command).includes(
    "v1-launch-ops-decision-submission-integrity.mjs",
  );
}

function isOpsDecisionPrimaryRequirement(requirement) {
  return requirement.id === "ops_m17_mapping_review";
}

function isReleaseOwnerDowngradeOutputRef(outputRef) {
  return String(outputRef).includes("w4-02-release-owner-downgrade-intake");
}

function validateCommands(commands) {
  return unique(commands.filter((command) => command.includes("--validate")));
}

function templateCoverageByCommand(templatePack) {
  const coverage = new Map();

  for (const template of templatePack.templates || []) {
    for (const command of template.commands || []) {
      coverage.set(sanitizeCommand(command), template);
    }
  }

  return coverage;
}

function releaseGateDependencyCandidates(requirement, openRequiredRequirements) {
  if (requirement.id !== "release_decision_guard") {
    return [];
  }

  return openRequiredRequirements
    .filter((dependency) => dependency.id !== requirement.id)
    .flatMap((dependency) => [
      dependency.sourceId,
      dependency.id,
      ...(dependency.openItemIds || []),
    ]);
}

function collectHandoffItemIds(requirement, handoffById, openRequiredRequirements = []) {
  const candidates = unique([
    requirement.sourceId,
    requirement.id,
    ...(requirement.openItemIds || []),
    ...releaseGateDependencyCandidates(requirement, openRequiredRequirements),
  ]);
  const directMatches = candidates.filter((candidate) => handoffById.has(candidate));

  if (directMatches.length > 0) {
    return directMatches;
  }

  return [];
}

function commandsForRow(requirement, handoffItems) {
  return unique([
    ...(requirement.nextCommands || []),
    ...handoffItems.flatMap((item) => item.primaryCommands || item.commands || []),
  ].map(sanitizeCommand)).filter(
    (command) =>
      !isReleaseOwnerDowngradeCommand(command) &&
      (!isOpsDecisionSubmissionIntegrityCommand(command) ||
        isOpsDecisionPrimaryRequirement(requirement)),
  );
}

function downgradeCommandsForRow(requirement, handoffItems) {
  return unique([
    ...(requirement.nextCommands || []),
    ...handoffItems.flatMap((item) => item.downgradeCommands || []),
    ...handoffItems
      .flatMap((item) => item.commands || [])
      .filter(isReleaseOwnerDowngradeCommand),
  ].map(sanitizeCommand)).filter(isReleaseOwnerDowngradeCommand);
}

function outputRefsForRow(requirement, handoffItems) {
  return unique([
    ...(requirement.sourceRefs || []),
    ...handoffItems.flatMap((item) => item.primaryOutputRefs || item.outputRefs || []),
  ]).filter((outputRef) => !isReleaseOwnerDowngradeOutputRef(outputRef));
}

function downgradeOutputRefsForRow(handoffItems) {
  return unique([
    ...handoffItems.flatMap((item) => item.downgradeOutputRefs || []),
    ...handoffItems
      .flatMap((item) => item.outputRefs || [])
      .filter(isReleaseOwnerDowngradeOutputRef),
  ]);
}

function doNotRecordForRow(handoffItems) {
  return unique([
    ...handoffItems.flatMap((item) => item.doNotRecord || []),
    "raw evidence file",
    "raw screenshot or recording",
    "credential values",
    "private contact fields",
  ]);
}

function allowedRecordOnlyForRow(handoffItems) {
  return unique([
    ...handoffItems.flatMap((item) => item.allowedRecordOnly || []),
    "evidence id",
    "owner conclusion",
    "gate status",
  ]);
}

function evidenceIndexesForRow(requirement, outputRefs, readinessSummary) {
  const rowRefs = new Set([
    ...(requirement.sourceRefs || []),
    ...(requirement.openItemIds || []),
    ...outputRefs,
  ]);

  return (readinessSummary.evidenceIndexes || [])
    .filter((index) => rowRefs.has(index.path))
    .map((index) => ({
      path: index.path,
      status: index.status,
      productionStatus: index.productionStatus,
      blocksProduction: index.blocksProduction === true,
      openItemCount: index.openItemCount,
      openItems: index.openItems || [],
    }));
}

function productionRequiredIds(readinessSummary) {
  return new Set([
    ...(readinessSummary.productionBlockers || []).map((item) => item.id),
    ...(readinessSummary.requiredPlatformFlowBlockers || []).map((item) => item.id),
    "release_decision_guard",
  ]);
}

function isProductionRequiredRequirement(requirement, readinessSummary) {
  const productionIds = productionRequiredIds(readinessSummary);

  return [
    requirement.id,
    requirement.sourceId,
    ...(requirement.openItemIds || []),
  ].some((id) => productionIds.has(id));
}

function templatesForCommands(commands, templateByCommand) {
  return validateCommands(commands)
    .map((command) => templateByCommand.get(command))
    .filter(Boolean);
}

function templatesForHandoffItems(handoffItems, templatePack) {
  const handoffIds = new Set(handoffItems.map((item) => item.id));

  return (templatePack.templates || []).filter((template) =>
    (template.itemIds || []).some((itemId) => handoffIds.has(itemId)),
  );
}

function compactTemplateSafety(template) {
  const skeletonValidation = template.skeletonValidation || {};

  return {
    reportPath: template.reportPath,
    contractPath: template.contractPath,
    isEvidence: skeletonValidation.isEvidence,
    canUpdateTarget: skeletonValidation.canUpdateTarget,
    expectedStatus: skeletonValidation.expectedStatus || "",
  };
}

function templateSafety(templates) {
  const compactTemplates = templates.map(compactTemplateSafety);

  return {
    templateCount: compactTemplates.length,
    allTemplatesHaveSkeletonValidation: compactTemplates.every(
      (template) =>
        template.isEvidence === false &&
        typeof template.expectedStatus === "string" &&
        template.expectedStatus.length > 0,
    ),
    allTemplateSkeletonsBlocked: compactTemplates.every(
      (template) =>
        template.isEvidence === false &&
        template.canUpdateTarget === false &&
        template.expectedStatus.includes("blocked"),
    ),
    unsafeTemplateReportPaths: compactTemplates
      .filter(
        (template) =>
          template.isEvidence !== false ||
          template.canUpdateTarget !== false ||
          !template.expectedStatus.includes("blocked"),
      )
      .map((template) => template.reportPath),
    templates: compactTemplates,
  };
}

function hasDowngradePath(commands, templates) {
  return (
    commands.some((command) =>
      command.includes("w4-02-release-owner-downgrade-intake.mjs"),
    ) ||
    templates.some((template) =>
      template.reportPath.includes("w4-02-release-owner-downgrade-intake-report"),
    )
  );
}

function rawEvidenceWarnings(row) {
  const serialized = JSON.stringify(row);

  return RAW_EVIDENCE_MARKERS
    .filter((pattern) => pattern.test(serialized))
    .map((pattern) => String(pattern));
}

function buildRow({
  requirement,
  handoffById,
  templatePack,
  templateByCommand,
  readinessSummary,
  openRequiredRequirements,
}) {
  const ownerHandoffItemIds = collectHandoffItemIds(
    requirement,
    handoffById,
    openRequiredRequirements,
  );
  const handoffItems = ownerHandoffItemIds.map((id) => handoffById.get(id));
  const nextCommands = commandsForRow(requirement, handoffItems);
  const downgradeCommands = downgradeCommandsForRow(requirement, handoffItems);
  const commandTemplates = templatesForCommands(nextCommands, templateByCommand);
  const templates = unique(commandTemplates);
  const downgradeTemplates = unique(
    templatesForCommands(downgradeCommands, templateByCommand),
  );
  const outputRefs = outputRefsForRow(requirement, handoffItems);
  const downgradeOutputRefs = downgradeOutputRefsForRow(handoffItems);
  const rowValidateCommands = validateCommands(nextCommands);
  const rowDowngradeValidateCommands = validateCommands(downgradeCommands);
  const templateReportPaths = unique(templates.map((template) => template.reportPath));
  const templateOutputPaths = unique(
    templates.flatMap((template) => template.outputPaths || [template.outputPath]),
  );
  const downgradeTemplateReportPaths = unique(
    downgradeTemplates.map((template) => template.reportPath),
  );
  const downgradeTemplateOutputPaths = unique(
    downgradeTemplates.flatMap((template) =>
      template.outputPaths || [template.outputPath],
    ),
  );
  const rowTemplateSafety = templateSafety(templates);
  const hasReleaseOwnerDowngradePath = hasDowngradePath(
    downgradeCommands,
    downgradeTemplates,
  );
  const row = {
    requirementId: requirement.id,
    sourceId: requirement.sourceId || requirement.id,
    status: requirement.status,
    owner: requirement.owner,
    requiredForGoal: requirement.requiredForGoal === true,
    requiredForProduction: isProductionRequiredRequirement(
      requirement,
      readinessSummary,
    ),
    blocksFullGrayExpansion: requirement.id === "ops_m17_mapping_review",
    openItemIds: requirement.openItemIds || [],
    dependsOnRequirementIds: requirement.dependsOnRequirementIds || [],
    ...(requirement.commandScope ? { commandScope: requirement.commandScope } : {}),
    ...(requirement.reviewWindowStaleness
      ? { reviewWindowStaleness: requirement.reviewWindowStaleness }
      : {}),
    ...(requirement.reviewWindowCurrentness
      ? { reviewWindowCurrentness: requirement.reviewWindowCurrentness }
      : {}),
    ...(requirement.releaseSafetyScanGuard
      ? { releaseSafetyScanGuard: requirement.releaseSafetyScanGuard }
      : {}),
    ...(requirement.blockingInputRequestFreshnessGuard
      ? {
          blockingInputRequestFreshnessGuard:
            requirement.blockingInputRequestFreshnessGuard,
        }
      : {}),
    ...(requirement.ownerCommandIntegrityGuard
      ? { ownerCommandIntegrityGuard: requirement.ownerCommandIntegrityGuard }
      : {}),
    ...(requirement.releaseOwnerDowngradeGuard
      ? { releaseOwnerDowngradeGuard: requirement.releaseOwnerDowngradeGuard }
      : {}),
    ownerHandoffItemIds,
    nextCommands,
    validateCommands: rowValidateCommands,
    downgradeCommands,
    downgradeValidateCommands: rowDowngradeValidateCommands,
    templateReportPaths,
    templateOutputPaths,
    downgradeTemplateReportPaths,
    downgradeTemplateOutputPaths,
    templateSafety: rowTemplateSafety,
    unmappedValidateCommands: rowValidateCommands.filter(
      (command) => !templateByCommand.has(command),
    ),
    hasReleaseOwnerDowngradePath,
    evidenceIndexes: evidenceIndexesForRow(requirement, outputRefs, readinessSummary),
    sourceRefs: outputRefs,
    downgradeOutputRefs,
    allowedRecordOnly: allowedRecordOnlyForRow(handoffItems),
    doNotRecord: doNotRecordForRow(handoffItems),
    action: requirement.action || unique(handoffItems.map((item) => item.action))[0] || "",
    degradation:
      requirement.degradation ||
      unique(handoffItems.map((item) => item.degradation || item.fallbackDecision))[0] ||
      "",
  };

  return {
    ...row,
    rawEvidenceWarnings: rawEvidenceWarnings(row),
  };
}

function ownerPackets(rows) {
  const owners = new Map();

  for (const row of rows) {
    if (!owners.has(row.owner)) {
      owners.set(row.owner, []);
    }

    owners.get(row.owner).push(row);
  }

  return [...owners.entries()].map(([owner, ownerRows]) => ({
    owner,
    openRequirementCount: ownerRows.length,
    productionRequiredCount: ownerRows.filter(
      (row) => row.requiredForProduction === true,
    ).length,
    blocksFullGrayExpansion: ownerRows.some(
      (row) => row.blocksFullGrayExpansion === true,
    ),
    requirementIds: ownerRows.map((row) => row.requirementId),
    ownerHandoffItemIds: unique(ownerRows.flatMap((row) => row.ownerHandoffItemIds)),
    validateCommands: unique(ownerRows.flatMap((row) => row.validateCommands)),
    downgradeCommands: unique(ownerRows.flatMap((row) => row.downgradeCommands || [])),
    templateReportPaths: unique(ownerRows.flatMap((row) => row.templateReportPaths)),
    downgradeTemplateReportPaths: unique(
      ownerRows.flatMap((row) => row.downgradeTemplateReportPaths || []),
    ),
    allowedRecordOnly: unique(ownerRows.flatMap((row) => row.allowedRecordOnly)),
    doNotRecord: unique(ownerRows.flatMap((row) => row.doNotRecord)),
  }));
}

export async function buildV1LaunchBlockerCrosswalk({
  repoRoot = repoRootDefault,
} = {}) {
  const [audit, handoff, templatePack, readinessSummary] = await Promise.all([
    readJson(repoRoot, AUDIT_PATH),
    readJson(repoRoot, OWNER_HANDOFF_PATH),
    readJson(repoRoot, TEMPLATE_PACK_PATH),
    readJson(repoRoot, READINESS_SUMMARY_PATH),
  ]);
  const handoffItems = flattenHandoffItems(handoff);
  const handoffById = mapHandoffItemsById(handoffItems);
  const templateByCommand = templateCoverageByCommand(templatePack);
  const openRequiredRequirements = (audit.requirements || []).filter(
    (requirement) =>
      requirement.requiredForGoal === true && requirement.status !== "pass",
  );
  const rows = openRequiredRequirements.map((requirement) =>
    buildRow({
      requirement,
      handoffById,
      templatePack,
      templateByCommand,
      readinessSummary,
      openRequiredRequirements,
    }),
  );
  const validateCommandsFromHandoff = unique(
    handoffItems
      .flatMap((item) => item.commands || [])
      .map(sanitizeCommand)
      .filter((command) => command.includes("--validate")),
  );
  const templateCommands = unique(
    (templatePack.templates || [])
      .flatMap((template) => template.commands || [])
      .map(sanitizeCommand),
  );
  const packTemplateSafety = templateSafety(templatePack.templates || []);

  return {
    version: "v1-launch-blocker-crosswalk-20260520",
    project: audit.project,
    releaseDate: audit.releaseDate,
    generatedAt: "2026-05-20T00:00:00.000+08:00",
    status:
      rows.length === 0
        ? "ready_for_completion_audit"
        : "blocked_pending_external_and_owner_evidence",
    policy: {
      redactedCrosswalkOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      templateSkeletonsMustFailIntakeValidation:
        templatePack.policy?.skeletonsMustFailIntakeValidation === true,
      sourceOfTruth: AUDIT_PATH,
    },
    summary: {
      openRequiredRequirementCount: rows.length,
      openRequiredRequirementIds: rows.map((row) => row.requirementId),
      productionRequiredOpenCount: rows.filter(
        (row) => row.requiredForProduction === true,
      ).length,
      grayExpansionBlocked:
        rows.some((row) => row.blocksFullGrayExpansion === true) ||
        audit.canExpandFullGray !== true,
      allOpenRequirementsMappedToOwner: rows.every(
        (row) => row.owner && row.ownerHandoffItemIds.length > 0,
      ),
      allValidateCommandsHaveTemplate: rows.every(
        (row) => row.unmappedValidateCommands.length === 0,
      ),
      allTemplatesHaveSkeletonValidation:
        packTemplateSafety.allTemplatesHaveSkeletonValidation,
      allTemplateSkeletonsBlocked: packTemplateSafety.allTemplateSkeletonsBlocked,
      allProductionRequiredRowsHaveDowngradePath: rows
        .filter((row) => row.requiredForProduction === true)
        .every((row) => row.hasReleaseOwnerDowngradePath === true),
      rawEvidenceWarnings: unique(rows.flatMap((row) => row.rawEvidenceWarnings)),
    },
    templateCoverage: {
      validateCommandCount: validateCommandsFromHandoff.length,
      validateCommands: validateCommandsFromHandoff,
      templateCommandCount: templateCommands.length,
      skeletonBlockedTemplateCount: packTemplateSafety.templates.filter(
        (template) => template.canUpdateTarget === false,
      ).length,
      unsafeTemplateReportPaths: packTemplateSafety.unsafeTemplateReportPaths,
      unmappedValidateCommands: validateCommandsFromHandoff.filter(
        (command) => !templateByCommand.has(command),
      ),
    },
    rows,
    ownerPackets: ownerPackets(rows),
    generatedFrom: [
      AUDIT_PATH,
      OWNER_HANDOFF_PATH,
      TEMPLATE_PACK_PATH,
      READINESS_SUMMARY_PATH,
    ],
  };
}

async function writeCrosswalk(repoRoot, outputPath = CROSSWALK_PATH) {
  const crosswalk = await buildV1LaunchBlockerCrosswalk({ repoRoot });
  const absolutePath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(crosswalk, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : CROSSWALK_PATH;

  writeCrosswalk(repoRootDefault, outputPath).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
