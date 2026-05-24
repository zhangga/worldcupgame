#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OWNER_NEXT_ACTIONS_PATH = "ops/release/v1-launch-owner-next-actions.json";
const COMPLETION_AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const LOCAL_READY_SLICE_PATH = "ops/release/v1-launch-local-ready-slice.json";
const GUI_EVIDENCE_PREFLIGHT_COMMAND =
  "node tools/release/v1-launch-gui-evidence-preflight.mjs --print";

const CREDENTIAL_ASSIGNMENT_PATTERN = new RegExp(
  ["API[_-]?KEY" + "=", "FOOTBALL_DATA_TOKEN" + "=", "TCB_ENV=summer" + "-cup"].join("|"),
  "i",
);
const FORBIDDEN_COPY_PATTERN = new RegExp(
  ["FI" + "FA", "World " + "Cup", "投" + "注", "下" + "注", "博" + "彩"].join("|"),
);

const RAW_EVIDENCE_PATTERNS = [
  /ops\/playtest\/.*\/evidence\//i,
  CREDENTIAL_ASSIGNMENT_PATTERN,
  /1[3-9][0-9]{9}/,
  FORBIDDEN_COPY_PATTERN,
];

const PRIVATE_M17_SOURCE = "private M17 mapping source outside the repository";
const PRIVATE_INPUT_DO_NOT_RECORD = ["phone number", "private mapping table"];
const PRIVATE_INPUT_PATTERNS = [
  /private M17 mapping source outside the repository/i,
  /private mapping table/i,
];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function uniqueTemplateSafetyTemplates(templates) {
  const seen = new Set();

  return templates.filter((template) => {
    const key = JSON.stringify([
      template.reportPath || "",
      template.contractPath || "",
      template.expectedStatus || "",
    ]);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function rawEvidenceWarnings(value) {
  const serialized = JSON.stringify(value);

  return RAW_EVIDENCE_PATTERNS
    .filter((pattern) => pattern.test(serialized))
    .map((pattern) => String(pattern));
}

function readyActionsForGroup(group) {
  const readyIds = new Set(group.readyActionIds || []);

  return (group.actions || []).filter(
    (action) => readyIds.has(action.requirementId) && action.readyNow === true,
  );
}

function privateInputBoundaryForAction(action, group) {
  const serialized = JSON.stringify({
    action,
    nextOperatorCommands: group.nextOperatorCommands || [],
    doNotRecord: group.doNotRecord || [],
  });
  const requiresPrivateInput = PRIVATE_INPUT_PATTERNS.some((pattern) =>
    pattern.test(serialized),
  );

  if (!requiresPrivateInput) {
    return null;
  }

  return {
    requiredSource: PRIVATE_M17_SOURCE,
    allowedRecordOnly: group.allowedRecordOnly || [],
    doNotRecord: PRIVATE_INPUT_DO_NOT_RECORD.filter((item) =>
      (group.doNotRecord || []).includes(item),
    ),
  };
}

function compactReadyAction(action, group) {
  const privateInputBoundary = privateInputBoundaryForAction(action, group);
  const compact = {
    sequence: action.sequence,
    requirementId: action.requirementId,
    status: action.status,
    category: action.category,
    readyNow: action.readyNow,
    requiredForProduction: action.requiredForProduction,
    blocksFullGrayExpansion: action.blocksFullGrayExpansion,
    ...(action.commandScope ? { commandScope: action.commandScope } : {}),
    ...(action.reviewWindowStaleness
      ? { reviewWindowStaleness: action.reviewWindowStaleness }
      : {}),
    ...(action.reviewWindowCurrentness
      ? { reviewWindowCurrentness: action.reviewWindowCurrentness }
      : {}),
    ...(action.releaseSafetyScanGuard
      ? { releaseSafetyScanGuard: action.releaseSafetyScanGuard }
      : {}),
    ...(action.blockingInputRequestFreshnessGuard
      ? {
          blockingInputRequestFreshnessGuard:
            action.blockingInputRequestFreshnessGuard,
        }
      : {}),
    ...(action.ownerCommandIntegrityGuard
      ? { ownerCommandIntegrityGuard: action.ownerCommandIntegrityGuard }
      : {}),
    ...(action.releaseOwnerDowngradeGuard
      ? { releaseOwnerDowngradeGuard: action.releaseOwnerDowngradeGuard }
      : {}),
    validateCommands: action.validateCommands,
    templateReportPaths: action.templateReportPaths,
    templateOutputPaths: action.templateOutputPaths,
    downgradeCommands: action.downgradeCommands || [],
    downgradeTemplateReportPaths: action.downgradeTemplateReportPaths || [],
    downgradeTemplateOutputPaths: action.downgradeTemplateOutputPaths || [],
    templateSafety: action.templateSafety,
    evidenceIndexes: action.evidenceIndexes,
    nextCheckpoint: action.nextCheckpoint,
    requiresPrivateInput: privateInputBoundary !== null,
  };

  if (privateInputBoundary) {
    compact.privateInputBoundary = privateInputBoundary;
  }

  return compact;
}

function combineTemplateSafety(actions) {
  const templates = uniqueTemplateSafetyTemplates(
    actions.flatMap((action) => action.templateSafety?.templates || []),
  );

  return {
    templateCount: templates.length,
    allTemplatesHaveSkeletonValidation: actions.every(
      (action) =>
        action.templateSafety?.allTemplatesHaveSkeletonValidation === true,
    ),
    allTemplateSkeletonsBlocked: actions.every(
      (action) => action.templateSafety?.allTemplateSkeletonsBlocked === true,
    ),
    unsafeTemplateReportPaths: unique(
      actions.flatMap(
        (action) => action.templateSafety?.unsafeTemplateReportPaths || [],
      ),
    ),
    templates,
  };
}

function minimumEvidenceOutputs(outputPaths = []) {
  return unique(
    outputPaths.filter((outputPath) => !/downgrade/i.test(outputPath)),
  );
}

function commandOrderForReadyOwner(group, readyActionIds = []) {
  const commands = group.nextOperatorCommands || [];
  const shouldRunGuiPreflight =
    group.owner === "E" &&
    readyActionIds.includes("wave1_gui_evidence") &&
    readyActionIds.includes("ux_game_feel_review");

  if (!shouldRunGuiPreflight) {
    return commands;
  }

  return unique([GUI_EVIDENCE_PREFLIGHT_COMMAND, ...commands]);
}

function buildExecutionStep(action, group) {
  const step = {
    owner: group.owner,
    sequence: action.sequence,
    requirementId: action.requirementId,
    status: action.status,
    category: action.category,
    requiredForProduction: action.requiredForProduction,
    blocksFullGrayExpansion: action.blocksFullGrayExpansion,
    requiresPrivateInput: action.requiresPrivateInput,
    ...(action.commandScope ? { commandScope: action.commandScope } : {}),
    ...(action.releaseOwnerDowngradeGuard
      ? { releaseOwnerDowngradeGuard: action.releaseOwnerDowngradeGuard }
      : {}),
    nextCheckpoint: action.nextCheckpoint,
    operatorCommands: group.nextOperatorCommands || [],
    validateCommands: action.validateCommands || [],
    templateReportPaths: action.templateReportPaths || [],
    templateOutputPaths: action.templateOutputPaths || [],
    downgradeCommands: action.downgradeCommands || [],
    downgradeTemplateReportPaths: action.downgradeTemplateReportPaths || [],
    downgradeTemplateOutputPaths: action.downgradeTemplateOutputPaths || [],
    minimumEvidenceOutputs: minimumEvidenceOutputs(action.templateOutputPaths || []),
    evidenceIndexes: action.evidenceIndexes || [],
    recordOnly: group.allowedRecordOnly || [],
    doNotRecord: group.doNotRecord || [],
    templateSafety: action.templateSafety,
    stillNoGo: true,
    doesNotCloseRequirements: true,
  };

  if (action.privateInputBoundary) {
    step.privateInputBoundary = action.privateInputBoundary;
  }

  return step;
}

function buildOwnerExecutionPlan(group) {
  const executionSteps = group.actions.map((action) =>
    buildExecutionStep(action, group),
  );
  const ownerPlan = {
    owner: group.owner,
    status: group.status,
    actionIds: group.readyActionIds,
    readyWithoutPrivateInputActionIds: group.readyWithoutPrivateInputActionIds,
    privateInputRequiredActionIds: group.privateInputRequiredActionIds,
    requiresPrivateInput: group.requiresPrivateInput,
    requiredForProduction: group.requiredForProduction,
    blocksFullGrayExpansion: group.blocksFullGrayExpansion,
    nextCheckpoint: group.nextCheckpoint,
    commandOrder: group.nextOperatorCommands || [],
    validateCommands: group.validateCommands || [],
    downgradeCommands: group.downgradeCommands || [],
    minimumEvidenceOutputs: unique(
      executionSteps.flatMap((step) => step.minimumEvidenceOutputs),
    ),
    recordBoundary: {
      allowedRecordOnly: group.allowedRecordOnly || [],
      doNotRecord: group.doNotRecord || [],
    },
    templateSafety: group.templateSafety,
    stillNoGo: true,
    doesNotCloseRequirements: true,
    executionSteps,
    rawEvidenceWarnings: group.rawEvidenceWarnings || [],
  };

  if (group.privateInputBoundary) {
    ownerPlan.privateInputBoundary = group.privateInputBoundary;
  }

  return ownerPlan;
}

function buildExecutionPlan({ readyOwners, summary }) {
  const owners = readyOwners.map(buildOwnerExecutionPlan);
  const executionSteps = owners.flatMap((owner) => owner.executionSteps);

  return {
    purpose:
      "Owner handoff plan for local-ready actions; generated reports are not evidence and do not close release requirements.",
    ownerOrder: owners.map((owner) => owner.owner),
    summary: {
      ownerCount: owners.length,
      actionCount: executionSteps.length,
      readyWithoutPrivateInputActionIds:
        summary.readyWithoutPrivateInputActionIds,
      privateInputRequiredActionIds: summary.privateInputRequiredActionIds,
      stillNoGo: summary.stillNoGo,
      doesNotCloseRequirements: true,
      noCredentialDoesNotMeanNoPrivateInput: true,
      allExecutionStepsHaveValidateCommands: executionSteps.every(
        (step) => step.validateCommands.length > 0,
      ),
      allExecutionStepsHaveTemplateSafety: executionSteps.every(
        (step) =>
          step.templateSafety?.allTemplatesHaveSkeletonValidation === true,
      ),
      allExecutionStepsBlockTemplateSkeletons: executionSteps.every(
        (step) => step.templateSafety?.allTemplateSkeletonsBlocked === true,
      ),
      rawEvidenceWarnings: summary.rawEvidenceWarnings,
    },
    owners,
  };
}

function compactBlockedAction(owner, action) {
  return {
    owner,
    sequence: action.sequence,
    requirementId: action.requirementId,
    status: action.status,
    category: action.category,
    requiredForProduction: action.requiredForProduction,
    blocksFullGrayExpansion: action.blocksFullGrayExpansion,
    blockingExternalInputs: action.blockingExternalInputs,
    dependsOnRequirementIds: action.dependsOnRequirementIds,
    ...(action.reviewWindowStaleness
      ? { reviewWindowStaleness: action.reviewWindowStaleness }
      : {}),
    ...(action.reviewWindowCurrentness
      ? { reviewWindowCurrentness: action.reviewWindowCurrentness }
      : {}),
    ...(action.releaseSafetyScanGuard
      ? { releaseSafetyScanGuard: action.releaseSafetyScanGuard }
      : {}),
    ...(action.blockingInputRequestFreshnessGuard
      ? {
          blockingInputRequestFreshnessGuard:
            action.blockingInputRequestFreshnessGuard,
        }
      : {}),
    ...(action.ownerCommandIntegrityGuard
      ? { ownerCommandIntegrityGuard: action.ownerCommandIntegrityGuard }
      : {}),
    ...(action.releaseOwnerDowngradeGuard
      ? { releaseOwnerDowngradeGuard: action.releaseOwnerDowngradeGuard }
      : {}),
    nextCheckpoint: action.nextCheckpoint,
  };
}

function compactReadyOwner(group) {
  const readyActions = readyActionsForGroup(group);
  const compactActions = readyActions.map((action) => compactReadyAction(action, group));
  const readyActionIds = compactActions.map((action) => action.requirementId);
  const privateInputRequiredActionIds = compactActions
    .filter((action) => action.requiresPrivateInput)
    .map((action) => action.requirementId);
  const readyWithoutPrivateInputActionIds = compactActions
    .filter((action) => !action.requiresPrivateInput)
    .map((action) => action.requirementId);
  const readyGroup = {
    owner: group.owner,
    status: group.status,
    firstSequence: group.firstSequence,
    actionIds: group.actionIds,
    readyActionIds,
    privateInputRequiredActionIds,
    readyWithoutPrivateInputActionIds,
    requiresPrivateInput: privateInputRequiredActionIds.length > 0,
    productionActionIds: group.productionActionIds.filter((id) =>
      readyActionIds.includes(id),
    ),
    requiredForProduction: readyActions.some(
      (action) => action.requiredForProduction === true,
    ),
    blocksFullGrayExpansion: readyActions.some(
      (action) => action.blocksFullGrayExpansion === true,
    ),
    nextCheckpoint: group.nextCheckpoint,
    nextOperatorCommands: commandOrderForReadyOwner(group, readyActionIds),
    validateCommands: unique(readyActions.flatMap((action) => action.validateCommands || [])),
    templateReportPaths: unique(
      readyActions.flatMap((action) => action.templateReportPaths || []),
    ),
    templateOutputPaths: unique(
      readyActions.flatMap((action) => action.templateOutputPaths || []),
    ),
    templateSafety: combineTemplateSafety(readyActions),
    outputRefs: group.outputRefs,
    evidenceIndexes: readyActions.flatMap((action) => action.evidenceIndexes || []),
    allowedRecordOnly: group.allowedRecordOnly,
    doNotRecord: group.doNotRecord,
    downgradeCommands: group.downgradeCommands,
    actions: compactActions,
  };

  if (readyGroup.requiresPrivateInput) {
    readyGroup.privateInputBoundary = {
      requiredSource: PRIVATE_M17_SOURCE,
      allowedRecordOnly: group.allowedRecordOnly || [],
      doNotRecord: PRIVATE_INPUT_DO_NOT_RECORD.filter((item) =>
        (group.doNotRecord || []).includes(item),
      ),
    };
  }

  readyGroup.rawEvidenceWarnings = rawEvidenceWarnings(readyGroup);

  return readyGroup;
}

function stillBlockedActions(ownerGroups) {
  const actions = ownerGroups.flatMap((group) =>
    (group.actions || []).map((action) => ({ group, action })),
  );

  return {
    externalInput: actions
      .filter(({ action }) => (action.blockingExternalInputs || []).length > 0)
      .map(({ group, action }) => compactBlockedAction(group.owner, action))
      .sort((left, right) => left.sequence - right.sequence),
    dependencyWaiting: actions
      .filter(
        ({ action }) =>
          (action.blockingExternalInputs || []).length === 0 &&
          (action.dependsOnRequirementIds || []).length > 0,
      )
      .map(({ group, action }) => compactBlockedAction(group.owner, action))
      .sort((left, right) => left.sequence - right.sequence),
  };
}

function summarize({ readyOwners, blocked, ownerNextActions, completionAudit }) {
  const readyActions = readyOwners.flatMap((group) => group.actions);

  return {
    readyOwnerCount: readyOwners.length,
    readyActionCount: readyActions.length,
    productionRequiredReadyActionCount: readyActions.filter(
      (action) => action.requiredForProduction === true,
    ).length,
    fullGrayReadyActionCount: readyActions.filter(
      (action) => action.blocksFullGrayExpansion === true,
    ).length,
    blockedByExternalInputActionCount:
      ownerNextActions.summary?.blockedByExternalInputActionCount ||
      blocked.externalInput.length,
    waitingOnDependencyActionCount:
      ownerNextActions.summary?.waitingOnDependencyActionCount ||
      blocked.dependencyWaiting.length,
    noCredentialRequiredActionIds: readyActions.map((action) => action.requirementId),
    privateInputRequiredActionIds: readyActions
      .filter((action) => action.requiresPrivateInput)
      .map((action) => action.requirementId),
    readyWithoutPrivateInputActionIds: readyActions
      .filter((action) => !action.requiresPrivateInput)
      .map((action) => action.requirementId),
    allReadyActionsHaveTemplateSafety: readyActions.every(
      (action) =>
        action.templateSafety?.allTemplatesHaveSkeletonValidation === true,
    ),
    allReadyActionTemplateSkeletonsBlocked: readyActions.every(
      (action) => action.templateSafety?.allTemplateSkeletonsBlocked === true,
    ),
    stillNoGo:
      completionAudit.canMarkGoalComplete !== true ||
      completionAudit.canEnterProductionRc !== true,
    rawEvidenceWarnings: unique(
      readyOwners.flatMap((group) => group.rawEvidenceWarnings || []),
    ),
  };
}

function summarizeReadyOwnerSlice({ readyOwners, blocked, globalSummary }) {
  const readyActions = readyOwners.flatMap((group) => group.actions);

  return {
    readyOwnerCount: readyOwners.length,
    readyActionCount: readyActions.length,
    productionRequiredReadyActionCount: readyActions.filter(
      (action) => action.requiredForProduction === true,
    ).length,
    fullGrayReadyActionCount: readyActions.filter(
      (action) => action.blocksFullGrayExpansion === true,
    ).length,
    blockedByExternalInputActionCount: blocked.externalInput.length,
    waitingOnDependencyActionCount: blocked.dependencyWaiting.length,
    noCredentialRequiredActionIds: readyActions.map((action) => action.requirementId),
    privateInputRequiredActionIds: readyActions
      .filter((action) => action.requiresPrivateInput)
      .map((action) => action.requirementId),
    readyWithoutPrivateInputActionIds: readyActions
      .filter((action) => !action.requiresPrivateInput)
      .map((action) => action.requirementId),
    allReadyActionsHaveTemplateSafety: readyActions.every(
      (action) =>
        action.templateSafety?.allTemplatesHaveSkeletonValidation === true,
    ),
    allReadyActionTemplateSkeletonsBlocked: readyActions.every(
      (action) => action.templateSafety?.allTemplateSkeletonsBlocked === true,
    ),
    stillNoGo: globalSummary.stillNoGo,
    rawEvidenceWarnings: unique(
      readyOwners.flatMap((group) => group.rawEvidenceWarnings || []),
    ),
  };
}

export function filterV1LaunchLocalReadySliceByOwner(slice, owner) {
  const readyOwners = slice.readyOwners.filter((group) => group.owner === owner);
  const stillBlockedActions = {
    externalInput: slice.stillBlockedActions.externalInput.filter(
      (action) => action.owner === owner,
    ),
    dependencyWaiting: slice.stillBlockedActions.dependencyWaiting.filter(
      (action) => action.owner === owner,
    ),
  };
  const summary = summarizeReadyOwnerSlice({
    readyOwners,
    blocked: stillBlockedActions,
    globalSummary: slice.summary,
  });
  const ownerRequirementIds = [
    ...summary.noCredentialRequiredActionIds,
    ...stillBlockedActions.externalInput.map((action) => action.requirementId),
    ...stillBlockedActions.dependencyWaiting.map((action) => action.requirementId),
  ];

  return {
    ...slice,
    sourceCompletionAudit: {
      ...slice.sourceCompletionAudit,
      blockingRequirementIds: unique(ownerRequirementIds),
    },
    summary,
    executionPlan: buildExecutionPlan({ readyOwners, summary }),
    readyOwners,
    stillBlockedActions,
  };
}

export async function buildV1LaunchLocalReadySlice({ repoRoot = repoRootDefault } = {}) {
  const ownerNextActions = await readJson(repoRoot, OWNER_NEXT_ACTIONS_PATH);
  const completionAudit = await readJson(repoRoot, COMPLETION_AUDIT_PATH);
  const readyOwners = (ownerNextActions.ownerGroups || [])
    .filter((group) => (group.readyActionIds || []).length > 0)
    .map(compactReadyOwner);
  const blocked = stillBlockedActions(ownerNextActions.ownerGroups || []);
  const summary = summarize({
    readyOwners,
    blocked,
    ownerNextActions,
    completionAudit,
  });

  return {
    version: "v1-launch-local-ready-slice-20260520",
    project: ownerNextActions.project,
    releaseDate: ownerNextActions.releaseDate,
    generatedAt: "2026-05-20T04:00:00.000+08:00",
    status: "local_ready_actions_open",
    policy: {
      redactedOwnerSliceOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      noCredentialDoesNotMeanNoPrivateInput: true,
      sourceOfTruth: OWNER_NEXT_ACTIONS_PATH,
    },
    generatedFrom: [OWNER_NEXT_ACTIONS_PATH, COMPLETION_AUDIT_PATH],
    sourceOwnerBoard: {
      version: ownerNextActions.version,
      status: ownerNextActions.status,
      ownerCount: ownerNextActions.summary?.ownerCount,
      actionCount: ownerNextActions.summary?.actionCount,
      readyActionCount: ownerNextActions.summary?.readyActionCount,
    },
    sourceCompletionAudit: {
      version: completionAudit.version,
      status: completionAudit.status,
      canMarkGoalComplete: completionAudit.canMarkGoalComplete,
      canEnterProductionRc: completionAudit.canEnterProductionRc,
      canExpandFullGray: completionAudit.canExpandFullGray,
      blockingRequirementIds: completionAudit.blockingRequirementIds || [],
    },
    summary,
    executionPlan: buildExecutionPlan({ readyOwners, summary }),
    readyOwners,
    stillBlockedActions: blocked,
  };
}

function parseArgs(argv) {
  const args = {
    output: LOCAL_READY_SLICE_PATH,
    print: false,
    owner: "",
  };

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];

    if (value === "--output") {
      args.output = argv[index + 1];
      index += 1;
    } else if (value === "--print") {
      args.print = true;
    } else if (value === "--owner") {
      args.owner = argv[index + 1] || "";
      index += 1;
    }
  }

  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const slice = await buildV1LaunchLocalReadySlice();
  const outputPath = path.join(repoRootDefault, args.output);

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(slice, null, 2)}\n`);

  if (args.print) {
    const printable = args.owner
      ? filterV1LaunchLocalReadySliceByOwner(slice, args.owner)
      : slice;
    console.log(JSON.stringify(printable, null, 2));
  } else {
    console.log(`Wrote ${args.output}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
