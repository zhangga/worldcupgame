#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const ACTION_QUEUE_PATH = "ops/release/v1-launch-action-queue.json";
const AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const CROSSWALK_PATH = "ops/release/v1-launch-blocker-crosswalk.json";
const OWNER_HANDOFF_PATH = "ops/release/w4-02-owner-handoff.json";
const W0_EXTERNAL_READINESS_PATH = "ops/release/w0-external-readiness-snapshot.json";
const RELEASE_DECISION_GUARD_PATH = "ops/release/w4-02-release-decision-guard.json";

const CATEGORY_ORDER = {
  external_input: 10,
  manual_gui_evidence: 20,
  platform_live_flow: 30,
  telemetry_live: 40,
  staging_live: 50,
  ops_gray_readiness: 60,
  release_gate: 90,
};

const CATEGORY_BY_REQUIREMENT_ID = {
  cloudbase_live_smoke: "external_input",
  data_source_live_sample: "external_input",
  wave1_gui_evidence: "manual_gui_evidence",
  ux_game_feel_review: "manual_gui_evidence",
  required_platform_flows: "platform_live_flow",
  telemetry_live: "telemetry_live",
  staging_load_test: "staging_live",
  ops_m17_mapping_review: "ops_gray_readiness",
  release_decision_guard: "release_gate",
};

const REQUIREMENT_ORDER = [
  "cloudbase_live_smoke",
  "data_source_live_sample",
  "wave1_gui_evidence",
  "ux_game_feel_review",
  "required_platform_flows",
  "telemetry_live",
  "staging_load_test",
  "ops_m17_mapping_review",
  "release_decision_guard",
];

const EXTERNAL_TASK_BY_REQUIREMENT_ID = {
  cloudbase_live_smoke: "W0-01",
  data_source_live_sample: "W0-02",
};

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

function flattenHandoffItems(handoff) {
  return (handoff.owners || []).flatMap((ownerGroup) =>
    (ownerGroup.items || []).map((item) => ({
      ...item,
      ownerGroup: ownerGroup.owner,
    })),
  );
}

function handoffItemsById(handoff) {
  return new Map(flattenHandoffItems(handoff).map((item) => [item.id, item]));
}

function templateOnlyCommand(command) {
  return String(command).includes("--validate");
}

function commandLooksLikeTest(command) {
  return /\.test\.mjs\b/.test(command);
}

function isReleaseOwnerDowngradeCommand(command) {
  return String(command).includes("w4-02-release-owner-downgrade-intake.mjs");
}

function isOpsDecisionSubmissionIntegrityCommand(command) {
  return String(command).includes(
    "v1-launch-ops-decision-submission-integrity.mjs",
  );
}

function isOpsDecisionPrimaryRequirement(row) {
  return row.requirementId === "ops_m17_mapping_review";
}

function operatorCommands(row, handoffItems) {
  return unique([
    ...(row.nextCommands || []),
    ...handoffItems.flatMap((item) => item.primaryCommands || item.commands || []),
  ]).filter(
    (command) =>
      !commandLooksLikeTest(command) &&
      !isReleaseOwnerDowngradeCommand(command) &&
      (!isOpsDecisionSubmissionIntegrityCommand(command) ||
        isOpsDecisionPrimaryRequirement(row)),
  );
}

function verificationCommands(row, handoffItems) {
  return unique([
    ...(row.nextCommands || []),
    ...handoffItems.flatMap((item) => item.primaryCommands || item.commands || []),
  ]).filter(
    (command) =>
      commandLooksLikeTest(command) && !isReleaseOwnerDowngradeCommand(command),
  );
}

function manualSteps(handoffItems) {
  return unique(
    handoffItems
      .flatMap((item) => item.operatorSteps || [])
      .filter((step) => typeof step === "string" && step.length > 0),
  );
}

function categoryForRequirement(requirementId) {
  return CATEGORY_BY_REQUIREMENT_ID[requirementId] || "owner_review";
}

function externalInputsForRequirement(requirementId, externalReadiness) {
  const taskId = EXTERNAL_TASK_BY_REQUIREMENT_ID[requirementId];

  if (!taskId) {
    return [];
  }

  const task = [
    ...(externalReadiness.blockedTasks || []),
    ...(externalReadiness.readyTasks || []),
  ].find((candidate) => candidate.id === taskId);

  return task?.missingEnv || [];
}

function dependenciesForRequirement(requirementId, allRequirementIds) {
  if (requirementId === "telemetry_live") {
    return ["cloudbase_live_smoke"];
  }

  if (requirementId === "staging_load_test") {
    return ["cloudbase_live_smoke"];
  }

  if (requirementId === "required_platform_flows") {
    return ["cloudbase_live_smoke", "wave1_gui_evidence"];
  }

  if (requirementId === "release_decision_guard") {
    return allRequirementIds.filter((id) => id !== "release_decision_guard");
  }

  return [];
}

function nextCheckpointForAction({ row, category, externalInputs, requirementId }) {
  if (externalInputs.length > 0) {
    return `Provide ${externalInputs.join(", ")} and rerun the owner live intake chain.`;
  }

  if (requirementId === "telemetry_live") {
    return "Close CloudBase live smoke first, then run telemetry persistence/privacy checks and validate the owner report.";
  }

  if (category === "manual_gui_evidence") {
    return "Collect fresh 720x1280 Cocos/WDT evidence, run the review intake, then update the evidence index.";
  }

  if (category === "platform_live_flow") {
    return "Collect required WDT/real-device platform evidence, run platform review intake, then update W4 platform evidence.";
  }

  if (category === "telemetry_live") {
    return "Run live telemetry persistence/privacy checks, validate the owner report, then update telemetry live evidence.";
  }

  if (category === "staging_live") {
    return "Run owner-approved staging load evidence after CloudBase live smoke, validate report, then update staging load evidence.";
  }

  if (category === "ops_gray_readiness") {
    return "Validate the M17 mapping review report and regenerate Dry Run readiness before inviting users.";
  }

  if (category === "release_gate") {
    return "Close or downgrade all production actions, then rerun release decision guard and update recorded release decision.";
  }

  return row.action || "Close the evidence item or record owner downgrade.";
}

function downgradeCommand(commands) {
  return (
    commands.find((command) => isReleaseOwnerDowngradeCommand(command)) || ""
  );
}

function downgradeCommandsForAction(row, handoffItems) {
  return unique([
    ...(row.downgradeCommands || []),
    ...handoffItems.flatMap((item) => item.downgradeCommands || []),
    ...handoffItems
      .flatMap((item) => item.commands || [])
      .filter(isReleaseOwnerDowngradeCommand),
  ]).filter(isReleaseOwnerDowngradeCommand);
}

function blockingReasonsForAction({ row, requirement, requirementId, releaseGuard }) {
  if (requirementId === "release_decision_guard") {
    return unique([
      ...((releaseGuard.releaseOwnerDowngradeGuard || {}).resultValidationReasons || []),
      ...(requirement.evidence || []),
    ]);
  }

  return unique([...(row.rawEvidenceWarnings || []), ...(requirement.evidence || [])]);
}

function rawEvidenceWarnings(action) {
  const serialized = JSON.stringify(action);

  return RAW_EVIDENCE_PATTERNS
    .filter((pattern) => pattern.test(serialized))
    .map((pattern) => String(pattern));
}

function privateInputBoundaryForAction(action) {
  const serialized = JSON.stringify({
    operatorCommands: action.operatorCommands || [],
    manualSteps: action.manualSteps || [],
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

function noCredentialRequiredActionIds(actions) {
  return actions
    .filter(
      (action) =>
        action.blockingExternalInputs.length === 0 &&
        action.dependsOnRequirementIds.length === 0,
    )
    .map((action) => action.requirementId);
}

function sortActions(left, right) {
  const categoryDelta =
    (CATEGORY_ORDER[left.category] || 80) - (CATEGORY_ORDER[right.category] || 80);

  if (categoryDelta !== 0) {
    return categoryDelta;
  }

  const orderDelta =
    REQUIREMENT_ORDER.indexOf(left.requirementId) -
    REQUIREMENT_ORDER.indexOf(right.requirementId);

  if (orderDelta !== 0) {
    return orderDelta;
  }

  return left.requirementId.localeCompare(right.requirementId);
}

function summarize(actions, audit) {
  const rawEvidenceWarningsSummary = unique(
    actions.flatMap((action) => action.rawEvidenceWarnings || []),
  );
  const categoryCounts = {};
  const noCredentialActionIds = noCredentialRequiredActionIds(actions);
  const noCredentialActions = actions.filter((action) =>
    noCredentialActionIds.includes(action.requirementId),
  );
  const privateInputRequiredActionIds = noCredentialActions
    .filter((action) => action.requiresPrivateInput)
    .map((action) => action.requirementId);
  const readyWithoutPrivateInputActionIds = noCredentialActions
    .filter((action) => !action.requiresPrivateInput)
    .map((action) => action.requirementId);

  for (const action of actions) {
    categoryCounts[action.category] = (categoryCounts[action.category] || 0) + 1;
  }

  return {
    actionCount: actions.length,
    openRequirementIds: audit.blockingRequirementIds || [],
    ownerCount: unique(actions.map((action) => action.owner)).length,
    productionRequiredActionCount: actions.filter(
      (action) => action.requiredForProduction === true,
    ).length,
    externalInputBlockedCount: actions.filter(
      (action) => action.blockingExternalInputs.length > 0,
    ).length,
    fullGrayBlocked: audit.canExpandFullGray !== true,
    noCredentialRequiredActionIds: noCredentialActionIds,
    privateInputRequiredActionIds,
    readyWithoutPrivateInputActionIds,
    privateInputRequiredActionCount: privateInputRequiredActionIds.length,
    readyWithoutPrivateInputActionCount:
      readyWithoutPrivateInputActionIds.length,
    noCredentialDoesNotMeanNoPrivateInput: true,
    categoryCounts,
    allActionsHaveOwner: actions.every(
      (action) => typeof action.owner === "string" && action.owner.length > 0,
    ),
    allActionsHaveValidateTemplates: actions.every(
      (action) =>
        action.validateCommands.length === 0 ||
        action.templateReportPaths.length > 0,
    ),
    allActionsHaveTemplateSafety: actions.every(
      (action) =>
        action.validateCommands.length === 0 ||
        action.templateSafety?.allTemplatesHaveSkeletonValidation === true,
    ),
    allActionTemplateSkeletonsBlocked: actions.every(
      (action) =>
        action.validateCommands.length === 0 ||
        action.templateSafety?.allTemplateSkeletonsBlocked === true,
    ),
    allProductionActionsHaveDowngradePath: actions
      .filter((action) => action.requiredForProduction === true)
      .every((action) => action.downgradeCommand.length > 0),
    rawEvidenceWarnings: rawEvidenceWarningsSummary,
  };
}

function buildAction({
  row,
  requirement,
  handoffById,
  externalReadiness,
  releaseGuard,
  allRequirementIds,
}) {
  const handoffItems = (row.ownerHandoffItemIds || [])
    .map((id) => handoffById.get(id))
    .filter(Boolean);
  const commands = operatorCommands(row, handoffItems);
  const downgradeCommands = downgradeCommandsForAction(row, handoffItems);
  const category = categoryForRequirement(row.requirementId);
  const blockingExternalInputs = externalInputsForRequirement(
    row.requirementId,
    externalReadiness,
  );
  const dependsOnRequirementIds = Array.isArray(row.dependsOnRequirementIds)
    ? row.dependsOnRequirementIds
    : dependenciesForRequirement(row.requirementId, allRequirementIds);
  const action = {
    requirementId: row.requirementId,
    sourceId: row.sourceId,
    owner: row.owner,
    status: row.status,
    category,
    requiredForGoal: row.requiredForGoal === true,
    requiredForProduction: row.requiredForProduction === true,
    blocksFullGrayExpansion: row.blocksFullGrayExpansion === true,
    handoffItemIds: row.ownerHandoffItemIds || [],
    openItemIds: row.openItemIds || [],
    dependsOnRequirementIds,
    ...(row.commandScope ? { commandScope: row.commandScope } : {}),
    ...(row.reviewWindowStaleness
      ? { reviewWindowStaleness: row.reviewWindowStaleness }
      : {}),
    ...(row.reviewWindowCurrentness
      ? { reviewWindowCurrentness: row.reviewWindowCurrentness }
      : {}),
    ...(row.releaseSafetyScanGuard
      ? { releaseSafetyScanGuard: row.releaseSafetyScanGuard }
      : {}),
    ...(row.blockingInputRequestFreshnessGuard
      ? {
          blockingInputRequestFreshnessGuard:
            row.blockingInputRequestFreshnessGuard,
        }
      : {}),
    ...(row.ownerCommandIntegrityGuard
      ? { ownerCommandIntegrityGuard: row.ownerCommandIntegrityGuard }
      : {}),
    ...(row.releaseOwnerDowngradeGuard
      ? { releaseOwnerDowngradeGuard: row.releaseOwnerDowngradeGuard }
      : {}),
    blockingExternalInputs,
    operatorCommands: commands,
    validateCommands: row.validateCommands || [],
    verificationCommands: verificationCommands(row, handoffItems),
    templateReportPaths: row.templateReportPaths || [],
    templateOutputPaths: row.templateOutputPaths || [],
    downgradeTemplateReportPaths: row.downgradeTemplateReportPaths || [],
    downgradeTemplateOutputPaths: row.downgradeTemplateOutputPaths || [],
    templateSafety: row.templateSafety || {
      templateCount: 0,
      allTemplatesHaveSkeletonValidation: false,
      allTemplateSkeletonsBlocked: false,
      unsafeTemplateReportPaths: [],
      templates: [],
    },
    evidenceIndexes: row.evidenceIndexes || [],
    outputRefs: row.sourceRefs || [],
    downgradeOutputRefs: row.downgradeOutputRefs || [],
    manualSteps: manualSteps(handoffItems),
    downgradeCommands,
    downgradeCommand: downgradeCommand(downgradeCommands),
    nextCheckpoint: nextCheckpointForAction({
      row,
      category,
      externalInputs: blockingExternalInputs,
      requirementId: row.requirementId,
    }),
    blockingReasons: blockingReasonsForAction({
      row,
      requirement,
      requirementId: row.requirementId,
      releaseGuard,
    }),
    allowedRecordOnly: row.allowedRecordOnly || [],
    doNotRecord: row.doNotRecord || [],
  };
  const privateInputBoundary = privateInputBoundaryForAction(action);
  const actionWithPrivateInput = {
    ...action,
    requiresPrivateInput: privateInputBoundary !== null,
    ...(privateInputBoundary ? { privateInputBoundary } : {}),
  };

  return {
    ...actionWithPrivateInput,
    rawEvidenceWarnings: rawEvidenceWarnings(actionWithPrivateInput),
  };
}

function withRawEvidenceWarnings(action) {
  const { rawEvidenceWarnings: _previousWarnings, ...actionWithoutWarnings } = action;

  return {
    ...actionWithoutWarnings,
    rawEvidenceWarnings: rawEvidenceWarnings(actionWithoutWarnings),
  };
}

function actionDependencyRefs(action, actionsByRequirementId) {
  return (action.dependsOnRequirementIds || [])
    .map((requirementId) => actionsByRequirementId.get(requirementId))
    .filter(Boolean);
}

function includeReleaseGateDependencyReviewRefs(actions) {
  const actionsByRequirementId = new Map(
    actions.map((action) => [action.requirementId, action]),
  );

  return actions.map((action) => {
    if (action.requirementId !== "release_decision_guard") {
      return action;
    }

    const dependencyActions = actionDependencyRefs(action, actionsByRequirementId);
    const augmented = {
      ...action,
      validateCommands: unique([
        ...(action.validateCommands || []),
        ...dependencyActions.flatMap((dependency) => dependency.validateCommands || []),
      ]),
      templateReportPaths: unique([
        ...(action.templateReportPaths || []),
        ...dependencyActions.flatMap((dependency) => dependency.templateReportPaths || []),
      ]),
      templateOutputPaths: unique([
        ...(action.templateOutputPaths || []),
        ...dependencyActions.flatMap((dependency) => dependency.templateOutputPaths || []),
      ]),
      outputRefs: unique([
        ...(action.outputRefs || []),
        ...dependencyActions.flatMap((dependency) => dependency.outputRefs || []),
      ]),
      downgradeCommands: unique([
        ...(action.downgradeCommands || []),
        ...dependencyActions.flatMap((dependency) => dependency.downgradeCommands || []),
      ]),
      downgradeTemplateReportPaths: unique([
        ...(action.downgradeTemplateReportPaths || []),
        ...dependencyActions.flatMap(
          (dependency) => dependency.downgradeTemplateReportPaths || [],
        ),
      ]),
      downgradeTemplateOutputPaths: unique([
        ...(action.downgradeTemplateOutputPaths || []),
        ...dependencyActions.flatMap(
          (dependency) => dependency.downgradeTemplateOutputPaths || [],
        ),
      ]),
      downgradeOutputRefs: unique([
        ...(action.downgradeOutputRefs || []),
        ...dependencyActions.flatMap((dependency) => dependency.downgradeOutputRefs || []),
      ]),
      allowedRecordOnly: unique([
        ...(action.allowedRecordOnly || []),
        ...dependencyActions.flatMap((dependency) => dependency.allowedRecordOnly || []),
      ]),
      doNotRecord: unique([
        ...(action.doNotRecord || []),
        ...dependencyActions.flatMap((dependency) => dependency.doNotRecord || []),
      ]),
    };
    augmented.downgradeCommand = downgradeCommand(augmented.downgradeCommands || []);

    return withRawEvidenceWarnings(augmented);
  });
}

export async function buildV1LaunchActionQueue({
  repoRoot = repoRootDefault,
} = {}) {
  const [audit, crosswalk, handoff, externalReadiness, releaseGuard] =
    await Promise.all([
      readJson(repoRoot, AUDIT_PATH),
      readJson(repoRoot, CROSSWALK_PATH),
      readJson(repoRoot, OWNER_HANDOFF_PATH),
      readJson(repoRoot, W0_EXTERNAL_READINESS_PATH),
      readJson(repoRoot, RELEASE_DECISION_GUARD_PATH),
    ]);
  const requirementsById = new Map(
    (audit.requirements || []).map((requirement) => [requirement.id, requirement]),
  );
  const handoffById = handoffItemsById(handoff);
  const allRequirementIds = (audit.blockingRequirementIds || []).filter(Boolean);
  const baseActions = (crosswalk.rows || []).map((row) =>
    buildAction({
      row,
      requirement: requirementsById.get(row.requirementId) || {},
      handoffById,
      externalReadiness,
      releaseGuard,
      allRequirementIds,
    }),
  );
  const actions = includeReleaseGateDependencyReviewRefs(baseActions)
    .sort(sortActions)
    .map((action, index) => ({
      sequence: index + 1,
      ...action,
    }));

  return {
    version: "v1-launch-action-queue-20260520",
    project: audit.project,
    releaseDate: audit.releaseDate,
    generatedAt: "2026-05-20T02:00:00.000+08:00",
    status: actions.length === 0 ? "ready_for_release_review" : "blocked_actions_open",
    policy: {
      redactedActionQueueOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      noCredentialDoesNotMeanNoPrivateInput: true,
      sourceOfTruth: AUDIT_PATH,
    },
    summary: summarize(actions, audit),
    actions,
    generatedFrom: [
      AUDIT_PATH,
      CROSSWALK_PATH,
      OWNER_HANDOFF_PATH,
      W0_EXTERNAL_READINESS_PATH,
      RELEASE_DECISION_GUARD_PATH,
    ],
  };
}

async function writeActionQueue(repoRoot, outputPath = ACTION_QUEUE_PATH) {
  const queue = await buildV1LaunchActionQueue({ repoRoot });
  const absolutePath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(queue, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : ACTION_QUEUE_PATH;

  writeActionQueue(repoRootDefault, outputPath).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
