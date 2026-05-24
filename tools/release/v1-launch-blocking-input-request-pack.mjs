#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-blocking-input-request-pack.json";
const COMPLETION_AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const OWNER_NEXT_ACTIONS_PATH = "ops/release/v1-launch-owner-next-actions.json";
const LOCAL_READY_SLICE_PATH = "ops/release/v1-launch-local-ready-slice.json";
const W1_REVIEW_CONTRACT_PATH =
  "ops/release/w1-core-flow-review-intake-contract.json";
const UX_REVIEW_CONTRACT_PATH =
  "ops/release/ux-game-feel-review-intake-contract.json";

const REQUEST_TYPE_BY_CATEGORY = {
  external_input: "external_input",
  manual_gui_evidence: "manual_evidence",
  ops_gray_readiness: "private_input",
  release_gate: "release_decision",
};

const INPUT_KINDS_BY_REQUIREMENT_ID = {
  cloudbase_live_smoke: ["CloudBase environment id"],
  data_source_live_sample: ["provider credential env"],
  wave1_gui_evidence: ["fresh Cocos/WDT 720x1280 GUI evidence"],
  ux_game_feel_review: ["fresh Cocos/WDT 720x1280 GUI evidence"],
  required_platform_flows: ["accepted prerequisite evidence"],
  telemetry_live: ["accepted CloudBase live prerequisite"],
  staging_load_test: ["accepted CloudBase live prerequisite"],
  ops_m17_mapping_review: ["private M17 mapping source"],
  release_decision_guard: [
    "accepted production evidence or owner downgrade",
    "release-owner decision record",
  ],
};

const SAFE_SUMMARY_BY_REQUIREMENT_ID = {
  cloudbase_live_smoke:
    "Provide a dev/staging CloudBase environment through a private owner channel, then run the live smoke intake chain.",
  data_source_live_sample:
    "Provide provider credential env through a private owner channel, then run the live sample intake chain.",
  wave1_gui_evidence:
    "Collect fresh Cocos Preview and WDT 720x1280 Wave 1 GUI evidence ids, then validate the owner report.",
  ux_game_feel_review:
    "Collect fresh Cocos Preview and WDT 720x1280 Player Home game-feel evidence ids, then validate the owner report.",
  required_platform_flows:
    "Wait for CloudBase live and Wave 1 GUI prerequisites, then collect required WDT/platform flow evidence.",
  telemetry_live:
    "Wait for CloudBase live persistence proof, then collect telemetry live/privacy evidence.",
  staging_load_test:
    "Wait for CloudBase live smoke, then collect staging load evidence and owner conclusion.",
  ops_m17_mapping_review:
    "Use private M17 mapping source material outside the repository, then validate the redacted mapping review report.",
  release_decision_guard:
    "Close or accepted-downgrade every production blocker, then record a release-owner decision that matches the computed guard.",
};

const UNSAFE_PATTERNS = [
  /API_FOOTBALL_KEY/,
  /FOOTBALL_DATA_TOKEN/,
  /TCB_ENV/,
  /ops\/playtest\/.*\/evidence\//i,
  /\/Users\/[^"'\s]+/i,
  /\b1[3-9][0-9]{9}\b/,
  /\b(?:openid|unionid|session_key)\s*[:=]\s*[A-Za-z0-9_-]{8,}/i,
  /FIFA|World Cup|投注|下注|博彩/,
];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function ownerGroupByActionId(ownerNextActions) {
  const byRequirement = new Map();

  for (const group of ownerNextActions.ownerGroups || []) {
    for (const action of group.actions || []) {
      byRequirement.set(action.requirementId, group);
    }
  }

  return byRequirement;
}

function actionByRequirementId(ownerNextActions) {
  const byRequirement = new Map();

  for (const group of ownerNextActions.ownerGroups || []) {
    for (const action of group.actions || []) {
      byRequirement.set(action.requirementId, action);
    }
  }

  return byRequirement;
}

function localReadyOwnerByActionId(localReadySlice) {
  const byRequirement = new Map();

  for (const owner of localReadySlice.executionPlan?.owners || []) {
    for (const actionId of owner.actionIds || []) {
      byRequirement.set(actionId, owner);
    }
  }

  return byRequirement;
}

function requestTypeForAction(action) {
  if (REQUEST_TYPE_BY_CATEGORY[action.category]) {
    return REQUEST_TYPE_BY_CATEGORY[action.category];
  }

  if ((action.dependsOnRequirementIds || []).length > 0) {
    return "dependency_waiting";
  }

  return "owner_evidence";
}

function ownerDispatchCommand({ owner, action, requestType }) {
  if (
    requestType === "manual_evidence" ||
    requestType === "private_input" ||
    (action.readyNow && owner === "A")
  ) {
    return `node tools/release/v1-launch-local-ready-slice.mjs --print --owner ${owner}`;
  }

  return `node tools/release/v1-launch-owner-next-actions.mjs --print --owner ${owner}`;
}

function recordBoundaryFor({ ownerGroup, localReadyOwner }) {
  const recordOnly = unique([
    ...(localReadyOwner?.recordBoundary?.allowedRecordOnly || []),
    ...(ownerGroup?.allowedRecordOnly || []),
    "evidence id",
    "owner conclusion",
    "gate status",
  ]);
  const doNotRecord = unique([
    ...(localReadyOwner?.recordBoundary?.doNotRecord || []),
    ...(ownerGroup?.doNotRecord || []),
    "raw evidence file",
    "raw screenshot or recording",
    "credential values",
    "private mapping table",
  ]);

  return { recordOnly, doNotRecord };
}

function minimumEvidenceOutputsFor({ action, localReadyOwner }) {
  return unique([
    ...(localReadyOwner?.minimumEvidenceOutputs || []),
    ...(action.templateOutputPaths || []),
  ]);
}

function outputRefsFor({ ownerGroup, action }) {
  return unique([
    ...(action.evidenceIndexes || []).map((index) => index.path),
    ...(ownerGroup?.outputRefs || []),
  ]).filter(
    (ref) =>
      !ref.includes("<env>") &&
      !ref.includes("w0-01-live-smoke-report-intake-result"),
  );
}

function freshReviewNotBeforeFor({ requirementId, w1Contract, uxContract }) {
  if (requirementId === "wave1_gui_evidence") {
    return w1Contract.freshReviewNotBefore || "";
  }

  if (requirementId === "ux_game_feel_review") {
    return uxContract.freshReviewNotBefore || "";
  }

  return "";
}

function buildRequest({
  requirementId,
  ownerGroup,
  action,
  localReadyOwner,
  w1Contract,
  uxContract,
}) {
  const owner = ownerGroup.owner;
  const requestType = requestTypeForAction(action);
  const requiredPrivateInput =
    requestType === "private_input" ||
    requirementId === "release_decision_guard" ||
    Boolean(action.requiresPrivateInput);
  const request = {
    requestId: requirementId,
    requirementId,
    owner,
    requestType,
    category: action.category,
    status: action.status,
    sequence: action.sequence,
    requiredForProduction: Boolean(action.requiredForProduction),
    requiredPrivateInput,
    readyNow: Boolean(action.readyNow),
    requiredInputKinds: INPUT_KINDS_BY_REQUIREMENT_ID[requirementId] || [
      "owner evidence",
    ],
    safeRequestSummary:
      SAFE_SUMMARY_BY_REQUIREMENT_ID[requirementId] ||
      action.nextCheckpoint ||
      "Provide owner evidence through the redacted intake flow.",
    dependencyRequirementIds: action.dependsOnRequirementIds || [],
    ownerDispatchCommand: ownerDispatchCommand({ owner, action, requestType }),
    freshReviewNotBefore: freshReviewNotBeforeFor({
      requirementId,
      w1Contract,
      uxContract,
    }),
    minimumEvidenceOutputs: minimumEvidenceOutputsFor({
      action,
      localReadyOwner,
    }),
    outputRefs: outputRefsFor({ ownerGroup, action }),
    recordBoundary: recordBoundaryFor({ ownerGroup, localReadyOwner }),
    stillNoGo: true,
    doesNotCloseRequirement: true,
  };

  if (action.reviewWindowStaleness) {
    request.reviewWindowStaleness = action.reviewWindowStaleness;
  }

  if (action.reviewWindowCurrentness) {
    request.reviewWindowCurrentness = action.reviewWindowCurrentness;
  }

  if (action.releaseOwnerDowngradeGuard) {
    request.releaseOwnerDowngradeGuard = action.releaseOwnerDowngradeGuard;
  }

  return request;
}

function requestIsRedacted(request) {
  const serialized = JSON.stringify(request);

  return UNSAFE_PATTERNS.every((pattern) => !pattern.test(serialized));
}

function summarize(requests) {
  const owners = unique(requests.map((request) => request.owner));

  return {
    requestCount: requests.length,
    ownerCount: owners.length,
    externalInputRequestCount: requests.filter(
      (request) => request.requestType === "external_input",
    ).length,
    manualEvidenceRequestCount: requests.filter(
      (request) => request.requestType === "manual_evidence",
    ).length,
    privateInputRequestCount: requests.filter(
      (request) => request.requestType === "private_input",
    ).length,
    dependencyWaitingRequestCount: requests.filter(
      (request) =>
        request.requestType === "dependency_waiting" ||
        request.requestType === "release_decision",
    ).length,
    releaseDecisionRequestCount: requests.filter(
      (request) => request.requestType === "release_decision",
    ).length,
    readyWithoutPrivateInputRequestIds: requests
      .filter((request) => request.readyNow && !request.requiredPrivateInput)
      .map((request) => request.requestId),
    privateInputRequiredRequestIds: requests
      .filter(
        (request) =>
          request.requiredPrivateInput && request.requestType !== "release_decision",
      )
      .map((request) => request.requestId),
    blockedByExternalInputRequestIds: requests
      .filter((request) => request.requestType === "external_input")
      .map((request) => request.requestId),
    waitingOnDependencyRequestIds: requests
      .filter(
        (request) =>
          request.requestType === "dependency_waiting" ||
          request.requestType === "release_decision",
      )
      .map((request) => request.requestId),
    allRequestsHaveOwnerDispatchCommand: requests.every(
      (request) => request.ownerDispatchCommand.length > 0,
    ),
    allRequestsHaveRecordBoundary: requests.every(
      (request) =>
        request.recordBoundary.recordOnly.length > 0 &&
        request.recordBoundary.doNotRecord.length > 0,
    ),
    allRequestsAreRedacted: requests.every(requestIsRedacted),
    noCredentialDoesNotMeanNoPrivateInput: true,
    stillNoGo: true,
  };
}

export async function buildV1LaunchBlockingInputRequestPack({
  repoRoot = repoRootDefault,
} = {}) {
  const [
    completionAudit,
    ownerNextActions,
    localReadySlice,
    w1Contract,
    uxContract,
  ] = await Promise.all([
    readJson(repoRoot, COMPLETION_AUDIT_PATH),
    readJson(repoRoot, OWNER_NEXT_ACTIONS_PATH),
    readJson(repoRoot, LOCAL_READY_SLICE_PATH),
    readJson(repoRoot, W1_REVIEW_CONTRACT_PATH),
    readJson(repoRoot, UX_REVIEW_CONTRACT_PATH),
  ]);
  const ownerByAction = ownerGroupByActionId(ownerNextActions);
  const actionsById = actionByRequirementId(ownerNextActions);
  const localReadyByAction = localReadyOwnerByActionId(localReadySlice);
  const requests = (completionAudit.blockingRequirementIds || []).map(
    (requirementId) =>
      buildRequest({
        requirementId,
        ownerGroup: ownerByAction.get(requirementId),
        action: actionsById.get(requirementId),
        localReadyOwner: localReadyByAction.get(requirementId),
        w1Contract,
        uxContract,
      }),
  );

  return {
    version: "v1-launch-blocking-input-request-pack-20260523",
    project: completionAudit.project,
    releaseDate: completionAudit.releaseDate,
    generatedAt: "2026-05-23T16:30:00.000+08:00",
    status: "blocking_inputs_open",
    policy: {
      redactedRequestPackOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      safeForOwnerDispatch: true,
      noCredentialDoesNotMeanNoPrivateInput: true,
      sourceOfTruth: COMPLETION_AUDIT_PATH,
    },
    generatedFrom: [
      COMPLETION_AUDIT_PATH,
      OWNER_NEXT_ACTIONS_PATH,
      LOCAL_READY_SLICE_PATH,
    ],
    sourceCompletionAudit: {
      version: completionAudit.version,
      status: completionAudit.status,
      canMarkGoalComplete: completionAudit.canMarkGoalComplete,
      canEnterProductionRc: completionAudit.canEnterProductionRc,
      canExpandFullGray: completionAudit.canExpandFullGray,
      blockingRequirementIds: completionAudit.blockingRequirementIds || [],
    },
    sourceOwnerBoard: {
      version: ownerNextActions.version,
      status: ownerNextActions.status,
      ownerCount: ownerNextActions.summary?.ownerCount,
      actionCount: ownerNextActions.summary?.actionCount,
    },
    sourceLocalReadySlice: {
      version: localReadySlice.version,
      status: localReadySlice.status,
      readyActionCount: localReadySlice.summary?.readyActionCount,
      privateInputRequiredActionIds:
        localReadySlice.summary?.privateInputRequiredActionIds || [],
      readyWithoutPrivateInputActionIds:
        localReadySlice.summary?.readyWithoutPrivateInputActionIds || [],
    },
    summary: summarize(requests),
    requests,
  };
}

export function filterV1LaunchBlockingInputRequestPackByOwner(pack, owner) {
  const requests = (pack.requests || []).filter(
    (request) => request.owner === owner,
  );

  return {
    ...pack,
    summary: summarize(requests),
    requests,
  };
}

export async function writeV1LaunchBlockingInputRequestPack({
  repoRoot = repoRootDefault,
  outputPath = OUTPUT_PATH,
} = {}) {
  const pack = await buildV1LaunchBlockingInputRequestPack({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(pack, null, 2)}\n`);

  return pack;
}

function parseArgs(argv) {
  const args = {
    output: OUTPUT_PATH,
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
  const pack = await writeV1LaunchBlockingInputRequestPack({
    outputPath: args.output,
  });

  if (args.print) {
    const printable = args.owner
      ? filterV1LaunchBlockingInputRequestPackByOwner(pack, args.owner)
      : pack;
    process.stdout.write(`${JSON.stringify(printable, null, 2)}\n`);
  } else {
    process.stdout.write(`Wrote ${args.output}\n`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
