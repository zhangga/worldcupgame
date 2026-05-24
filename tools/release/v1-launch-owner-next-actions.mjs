#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const ACTION_QUEUE_PATH = "ops/release/v1-launch-action-queue.json";
const OWNER_NEXT_ACTIONS_PATH = "ops/release/v1-launch-owner-next-actions.json";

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
const GUI_SUBMISSION_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-gui-submission-integrity.mjs --print";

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

function groupActionsByOwner(actions) {
  const groups = new Map();

  for (const action of actions) {
    const owner = action.owner || "unassigned";
    const group = groups.get(owner) || [];
    group.push(action);
    groups.set(owner, group);
  }

  return [...groups.entries()]
    .map(([owner, actionsForOwner]) => [
      owner,
      actionsForOwner.sort((left, right) => left.sequence - right.sequence),
    ])
    .sort((left, right) => left[1][0].sequence - right[1][0].sequence);
}

function privateInputBoundaryForAction(action) {
  const serialized = JSON.stringify({
    operatorCommands: action.operatorCommands || [],
    allowedRecordOnly: action.allowedRecordOnly || [],
    doNotRecord: action.doNotRecord || [],
    outputRefs: action.outputRefs || [],
  });
  const requiresPrivateInput = PRIVATE_INPUT_PATTERNS.some((pattern) =>
    pattern.test(serialized),
  );

  if (!requiresPrivateInput) {
    return null;
  }

  return {
    requiredSource: PRIVATE_M17_SOURCE,
    allowedRecordOnly: action.allowedRecordOnly || [],
    doNotRecord: PRIVATE_INPUT_DO_NOT_RECORD.filter((item) =>
      (action.doNotRecord || []).includes(item),
    ),
  };
}

function compactAction(action) {
  const privateInputBoundary = privateInputBoundaryForAction(action);
  const compact = {
    sequence: action.sequence,
    requirementId: action.requirementId,
    status: action.status,
    category: action.category,
    readyNow:
      action.blockingExternalInputs.length === 0 &&
      action.dependsOnRequirementIds.length === 0,
    requiredForProduction: action.requiredForProduction,
    blocksFullGrayExpansion: action.blocksFullGrayExpansion,
    blockingExternalInputs: action.blockingExternalInputs,
    dependsOnRequirementIds: action.dependsOnRequirementIds,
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

function ownerStatus({ blockingExternalInputs, readyActionIds }) {
  if (blockingExternalInputs.length > 0) {
    return "blocked_external_input";
  }

  if (readyActionIds.length > 0) {
    return "ready_for_owner_review";
  }

  return "waiting_on_dependencies";
}

function nextCheckpointForGroup({ status, blockingExternalInputs, readyActions, waitingOnRequirementIds }) {
  if (status === "blocked_external_input") {
    return `Provide ${blockingExternalInputs.join(", ")} before running owner evidence commands.`;
  }

  if (status === "waiting_on_dependencies") {
    return `Close prerequisite actions first: ${waitingOnRequirementIds.join(", ")}.`;
  }

  return readyActions[0]?.nextCheckpoint || "Run the owner validation chain and update the target evidence index.";
}

function ownerOperatorCommands({ owner, actions }) {
  const commands = unique(actions.flatMap((action) => action.operatorCommands || []));

  if (
    owner !== "E" ||
    !actions.some((action) => action.requirementId === "wave1_gui_evidence") ||
    !actions.some((action) => action.requirementId === "ux_game_feel_review")
  ) {
    return commands;
  }

  const guiSubmissionCommands = commands.filter(
    (command) => command === GUI_SUBMISSION_INTEGRITY_COMMAND,
  );

  if (guiSubmissionCommands.length === 0) {
    return commands;
  }

  return [
    ...commands.filter((command) => command !== GUI_SUBMISSION_INTEGRITY_COMMAND),
    ...guiSubmissionCommands,
  ];
}

function rawEvidenceWarnings(group) {
  const serialized = JSON.stringify(group);

  return RAW_EVIDENCE_PATTERNS
    .filter((pattern) => pattern.test(serialized))
    .map((pattern) => String(pattern));
}

function buildOwnerGroup(owner, actionsForOwner) {
  const compactActions = actionsForOwner.map(compactAction);
  const readyActions = actionsForOwner.filter(
    (action) =>
      action.blockingExternalInputs.length === 0 &&
      action.dependsOnRequirementIds.length === 0,
  );
  const readyCompactActions = compactActions.filter((action) => action.readyNow);
  const privateInputRequiredActionIds = readyCompactActions
    .filter((action) => action.requiresPrivateInput)
    .map((action) => action.requirementId);
  const readyWithoutPrivateInputActionIds = readyCompactActions
    .filter((action) => !action.requiresPrivateInput)
    .map((action) => action.requirementId);
  const blockingExternalInputs = unique(
    actionsForOwner.flatMap((action) => action.blockingExternalInputs || []),
  );
  const waitingOnRequirementIds = unique(
    actionsForOwner.flatMap((action) => action.dependsOnRequirementIds || []),
  );
  const status = ownerStatus({
    blockingExternalInputs,
    readyActionIds: readyActions.map((action) => action.requirementId),
  });
  const group = {
    owner,
    status,
    firstSequence: actionsForOwner[0].sequence,
    actionIds: actionsForOwner.map((action) => action.requirementId),
    readyActionIds: readyActions.map((action) => action.requirementId),
    privateInputRequiredActionIds,
    readyWithoutPrivateInputActionIds,
    requiresPrivateInput: privateInputRequiredActionIds.length > 0,
    productionActionIds: actionsForOwner
      .filter((action) => action.requiredForProduction)
      .map((action) => action.requirementId),
    requiredForProduction: actionsForOwner.some(
      (action) => action.requiredForProduction,
    ),
    blocksFullGrayExpansion: actionsForOwner.some(
      (action) => action.blocksFullGrayExpansion,
    ),
    blockingExternalInputs,
    waitingOnRequirementIds,
    nextCheckpoint: "",
    nextOperatorCommands: ownerOperatorCommands({
      owner,
      actions: readyActions.length > 0 ? readyActions : actionsForOwner,
    }),
    validateCommands: unique(
      actionsForOwner.flatMap((action) => action.validateCommands || []),
    ),
    templateReportPaths: unique(
      actionsForOwner.flatMap((action) => action.templateReportPaths || []),
    ),
    templateOutputPaths: unique(
      actionsForOwner.flatMap((action) => action.templateOutputPaths || []),
    ),
    templateSafety: combineTemplateSafety(actionsForOwner),
    outputRefs: unique(actionsForOwner.flatMap((action) => action.outputRefs || [])),
    evidenceIndexes: actionsForOwner.flatMap((action) => action.evidenceIndexes || []),
    allowedRecordOnly: unique(
      actionsForOwner.flatMap((action) => action.allowedRecordOnly || []),
    ),
    doNotRecord: unique(actionsForOwner.flatMap((action) => action.doNotRecord || [])),
    downgradeCommands: unique(
      actionsForOwner
        .filter((action) => action.requiredForProduction)
        .flatMap((action) =>
          action.downgradeCommands || (action.downgradeCommand ? [action.downgradeCommand] : []),
        ),
    ),
    actions: compactActions,
  };

  if (group.requiresPrivateInput) {
    const actionWithPrivateInput = readyCompactActions.find(
      (action) => action.requiresPrivateInput,
    );
    group.privateInputBoundary = actionWithPrivateInput.privateInputBoundary;
  }

  group.nextCheckpoint = nextCheckpointForGroup({
    status,
    blockingExternalInputs,
    readyActions,
    waitingOnRequirementIds,
  });
  group.rawEvidenceWarnings = rawEvidenceWarnings(group);

  return group;
}

function summarize(ownerGroups) {
  const actions = ownerGroups.flatMap((group) => group.actions);
  const readyActions = actions.filter((action) => action.readyNow);

  return {
    ownerCount: ownerGroups.length,
    actionCount: actions.length,
    readyActionCount: readyActions.length,
    privateInputRequiredActionCount: readyActions.filter(
      (action) => action.requiresPrivateInput,
    ).length,
    readyWithoutPrivateInputActionCount: readyActions.filter(
      (action) => !action.requiresPrivateInput,
    ).length,
    privateInputRequiredActionIds: readyActions
      .filter((action) => action.requiresPrivateInput)
      .map((action) => action.requirementId),
    readyWithoutPrivateInputActionIds: readyActions
      .filter((action) => !action.requiresPrivateInput)
      .map((action) => action.requirementId),
    blockedByExternalInputActionCount: actions.filter(
      (action) => action.blockingExternalInputs.length > 0,
    ).length,
    waitingOnDependencyActionCount: actions.filter(
      (action) =>
        action.blockingExternalInputs.length === 0 &&
        action.dependsOnRequirementIds.length > 0,
    ).length,
    productionRequiredOwnerCount: ownerGroups.filter(
      (group) => group.requiredForProduction,
    ).length,
    fullGrayBlocked: ownerGroups.some((group) => group.blocksFullGrayExpansion),
    allOwnerGroupsHaveNextCheckpoint: ownerGroups.every(
      (group) => group.nextCheckpoint.length > 0,
    ),
    allActionsHaveTemplateSafety: actions.every(
      (action) =>
        action.templateSafety?.allTemplatesHaveSkeletonValidation === true,
    ),
    allActionTemplateSkeletonsBlocked: actions.every(
      (action) => action.templateSafety?.allTemplateSkeletonsBlocked === true,
    ),
    rawEvidenceWarnings: unique(
      ownerGroups.flatMap((group) => group.rawEvidenceWarnings || []),
    ),
  };
}

export function filterV1LaunchOwnerNextActionsByOwner(board, owner) {
  const ownerGroups = board.ownerGroups.filter((group) => group.owner === owner);

  return {
    ...board,
    sourceQueue: {
      ...board.sourceQueue,
      actionCount: ownerGroups.flatMap((group) => group.actions).length,
      openRequirementIds: ownerGroups.flatMap((group) => group.actionIds || []),
    },
    summary: summarize(ownerGroups),
    ownerGroups,
  };
}

export async function buildV1LaunchOwnerNextActions({ repoRoot = repoRootDefault } = {}) {
  const actionQueue = await readJson(repoRoot, ACTION_QUEUE_PATH);
  const ownerGroups = groupActionsByOwner(actionQueue.actions || []).map(
    ([owner, actionsForOwner]) => buildOwnerGroup(owner, actionsForOwner),
  );

  return {
    version: "v1-launch-owner-next-actions-20260520",
    project: actionQueue.project,
    releaseDate: actionQueue.releaseDate,
    generatedAt: "2026-05-20T03:00:00.000+08:00",
    status: "owner_actions_open",
    policy: {
      redactedOwnerBoardOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      noCredentialDoesNotMeanNoPrivateInput: true,
      sourceOfTruth: ACTION_QUEUE_PATH,
    },
    generatedFrom: [ACTION_QUEUE_PATH],
    sourceQueue: {
      version: actionQueue.version,
      status: actionQueue.status,
      actionCount: actionQueue.summary?.actionCount,
      openRequirementIds: actionQueue.summary?.openRequirementIds || [],
    },
    summary: summarize(ownerGroups),
    ownerGroups,
  };
}

function parseArgs(argv) {
  const args = {
    output: OWNER_NEXT_ACTIONS_PATH,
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
  const board = await buildV1LaunchOwnerNextActions();
  const outputPath = path.join(repoRootDefault, args.output);

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(board, null, 2)}\n`);

  if (args.print) {
    const printable = args.owner
      ? filterV1LaunchOwnerNextActionsByOwner(board, args.owner)
      : board;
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
