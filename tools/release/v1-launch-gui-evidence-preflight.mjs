#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchLocalReadySlice,
  filterV1LaunchLocalReadySliceByOwner,
} from "./v1-launch-local-ready-slice.mjs";
import {
  buildV1LaunchGuiToolingReadiness,
} from "./v1-launch-gui-tooling-readiness.mjs";
import {
  buildV1LaunchGuiToolingCurrentness,
} from "./v1-launch-gui-tooling-currentness.mjs";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const OUTPUT_PATH = "ops/release/v1-launch-gui-evidence-preflight.json";
const GUI_TOOLING_READINESS_PATH =
  "ops/release/v1-launch-gui-tooling-readiness.json";
const GUI_TOOLING_CURRENTNESS_PATH =
  "ops/release/v1-launch-gui-tooling-currentness.json";
const W1_GUI_INDEX_PATH = "ops/release/w1-core-flow-gui-evidence-index.json";
const UX_GAME_FEEL_INDEX_PATH = "ops/release/ux-game-feel-evidence-index.json";
const W1_REVIEW_CONTRACT_PATH =
  "ops/release/w1-core-flow-review-intake-contract.json";
const UX_REVIEW_CONTRACT_PATH =
  "ops/release/ux-game-feel-review-intake-contract.json";
const COCOS_INFORMATION_PATH = "client/settings/v2/packages/information.json";
const OWNER = "E";

const REQUIREMENT_CONFIG = {
  wave1_gui_evidence: {
    evidenceIndexPath: W1_GUI_INDEX_PATH,
    contractPath: W1_REVIEW_CONTRACT_PATH,
    reportPath: "ops/release/w1-core-flow-review-intake-report.json",
    resultPath: "ops/release/w1-core-flow-review-intake-result.json",
    validateCommand:
      "node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json",
  },
  ux_game_feel_review: {
    evidenceIndexPath: UX_GAME_FEEL_INDEX_PATH,
    contractPath: UX_REVIEW_CONTRACT_PATH,
    reportPath: "ops/release/ux-game-feel-review-intake-report.json",
    resultPath: "ops/release/ux-game-feel-review-intake-result.json",
    validateCommand:
      "node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json",
  },
};

const RAW_EVIDENCE_PATTERN = /raw screenshot or recording/i;
const VIEWPORT_PATTERN = /720x1280/;
const REQUIRED_REVIEW_FIELDS = [
  "version",
  "reviewedAt",
  "status",
  "orientation",
  "viewport",
];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function isOpen(item) {
  return item?.status !== "pass";
}

function isDowngradeCommand(command) {
  return /downgrade/i.test(command);
}

function isGuiPreflightCommand(command) {
  return /v1-launch-gui-evidence-preflight\.mjs/.test(command);
}

function isOpsDecisionSubmissionCommand(command) {
  return /v1-launch-ops-decision-submission-integrity\.mjs/.test(command);
}

function has720x1280(value) {
  return VIEWPORT_PATTERN.test(JSON.stringify(value));
}

function playbookFor(surface) {
  return surface.collectionPlaybook || {};
}

function compactVisualSurface({
  surface,
  requirementId,
  evidenceIndexPath,
  acceptanceCheckFallback = [],
}) {
  const playbook = playbookFor(surface);
  const acceptanceChecks =
    (surface.acceptanceChecks || []).length > 0
      ? surface.acceptanceChecks
      : acceptanceCheckFallback;

  return {
    id: surface.id,
    type: "visual_surface",
    requirementId,
    evidenceIndexPath,
    status: surface.status,
    owner: surface.owner,
    dueAt: surface.dueAt,
    missingEvidence: surface.missingEvidence || [],
    requiredEvidence: surface.requiredEvidence || [],
    acceptanceChecks,
    playbookStepCount: (playbook.operatorSteps || []).length,
    recordOnly: playbook.recordOnly || [],
    doNotRecord: playbook.doNotRecord || [],
    outputRefs: playbook.outputRefs || [],
    fallbackDecision: playbook.fallbackDecision || "",
    validateCommands: [REQUIREMENT_CONFIG[requirementId].validateCommand],
    requires720x1280: has720x1280({
      requiredEvidence: surface.requiredEvidence,
      missingEvidence: surface.missingEvidence,
      operatorSteps: playbook.operatorSteps,
    }),
  };
}

function compactCocosInformationReview({ review }) {
  const playbook = review.collectionPlaybook || {};

  return {
    id: review.path,
    type: "client_settings_confirmation",
    requirementId: "ux_game_feel_review",
    evidenceIndexPath: UX_GAME_FEEL_INDEX_PATH,
    status: review.status,
    owner: review.owner,
    dueAt: review.dueAt,
    missingEvidence: review.missingEvidence || [],
    requiredEvidence: review.requiredEvidence || [],
    playbookStepCount: (playbook.operatorSteps || []).length,
    recordOnly: playbook.recordOnly || [],
    doNotRecord: playbook.doNotRecord || [],
    outputRefs: playbook.outputRefs || [],
    fallbackDecision: playbook.fallbackDecision || "",
    validateCommands: [REQUIREMENT_CONFIG.ux_game_feel_review.validateCommand],
    cocosInformation: review.automatedInspection,
  };
}

function summarizeCaptureQueue(captureQueue) {
  const visualItems = captureQueue.filter((item) => item.type === "visual_surface");

  return {
    openCaptureItemCount: captureQueue.length,
    wave1OpenSurfaceCount: captureQueue.filter(
      (item) => item.requirementId === "wave1_gui_evidence",
    ).length,
    uxOpenSurfaceCount: visualItems.filter(
      (item) => item.requirementId === "ux_game_feel_review",
    ).length,
    clientSettingsOpenCount: captureQueue.filter(
      (item) => item.type === "client_settings_confirmation",
    ).length,
    missingEvidenceCount: captureQueue.reduce(
      (total, item) => total + (item.missingEvidence || []).length,
      0,
    ),
    allOpenItemsHavePlaybooks: captureQueue.every(
      (item) => item.playbookStepCount >= 3,
    ),
    allOpenItemsHaveValidateCommands: captureQueue.every(
      (item) => (item.validateCommands || []).length > 0,
    ),
    allOpenItemsBlockRawEvidence: captureQueue.every((item) =>
      (item.doNotRecord || []).some((rule) => RAW_EVIDENCE_PATTERN.test(rule) || /raw SID URL/i.test(rule)),
    ),
    allVisualItemsRequire720x1280: visualItems.every(
      (item) => item.requires720x1280 === true,
    ),
    cocosInformationNeedsOwnerConfirmation: captureQueue.some(
      (item) =>
        item.type === "client_settings_confirmation" &&
        item.cocosInformation?.releaseRisk === "needs_release_owner_confirmation",
    ),
    stillNoGo: true,
  };
}

function buildGuiToolingReadinessSummary(toolingReadiness) {
  return {
    sourcePath: GUI_TOOLING_READINESS_PATH,
    status: toolingReadiness.status,
    readyForManualGuiCapture:
      toolingReadiness.summary.readyForManualGuiCapture === true,
    projectConfigReady: toolingReadiness.summary.projectConfigReady === true,
    cocosAppAvailable: toolingReadiness.summary.cocosAppAvailable === true,
    wechatDevToolsAvailable:
      toolingReadiness.summary.wechatDevToolsAvailable === true,
    blockingToolIds: toolingReadiness.summary.blockingToolIds || [],
    requiredViewport: toolingReadiness.requiredViewport,
    stillNoGo: toolingReadiness.summary.stillNoGo === true,
  };
}

function buildGuiToolingCurrentnessSummary(toolingCurrentness) {
  const summary = toolingCurrentness.summary || {};

  return {
    sourcePath: GUI_TOOLING_CURRENTNESS_PATH,
    status: toolingCurrentness.status,
    checkedAt: toolingCurrentness.checkedAt,
    currentReviewDate: summary.currentReviewDate,
    persistedToolingReviewDate: summary.persistedToolingReviewDate,
    toolingProbeStaleForCurrentReviewDate:
      summary.toolingProbeStaleForCurrentReviewDate === true,
    mustRerunToolingProbeBeforeManualCapture:
      summary.mustRerunToolingProbeBeforeManualCapture === true,
    readyForManualGuiCapture: summary.readyForManualGuiCapture === true,
    stillNoGo: summary.stillNoGo === true,
  };
}

function targetIdsForContract(contract) {
  if (contract.requiredSurfaceIds) {
    return contract.requiredSurfaceIds;
  }

  return (contract.indexTargets || []).map((target) => target.targetId);
}

function requiredChecksForContract(contract) {
  return contract.requiredAcceptanceChecks || contract.requiredVisualChecks || [];
}

function reviewFreshnessForContract(contract) {
  return {
    reviewedAtField: "reviewedAt",
    notBefore: contract.freshReviewNotBefore,
    enforcedByValidateCommand: true,
    staleResultStatus: "blocked_unsafe_review_record",
  };
}

function templateSafetyForRequirement(ownerPlan, requirementId) {
  const step = (ownerPlan?.executionSteps || []).find(
    (executionStep) => executionStep.requirementId === requirementId,
  );

  return step?.templateSafety;
}

function buildReportAssembly({
  requirementId,
  contract,
  ownerPlan,
  captureItems,
}) {
  const config = REQUIREMENT_CONFIG[requirementId];
  const templateSafety = templateSafetyForRequirement(ownerPlan, requirementId);

  return {
    requirementId,
    reportPath: config.reportPath,
    resultPath: config.resultPath,
    contractPath: config.contractPath,
    validateCommand: config.validateCommand,
    acceptedReviewVersion: contract.acceptedReviewVersion,
    freshReviewNotBefore: contract.freshReviewNotBefore,
    requiredReviewFields: REQUIRED_REVIEW_FIELDS,
    reviewFreshness: reviewFreshnessForContract(contract),
    requiredOrientation: contract.requiredOrientation,
    requiredViewport: contract.requiredViewport,
    requiredTargetIds: targetIdsForContract(contract),
    requiredEvidenceKeys: contract.requiredEvidenceKeys || [],
    requiredChecks: requiredChecksForContract(contract),
    captureItemIds: captureItems.map((item) => item.id),
    recordOnly: unique(captureItems.flatMap((item) => item.recordOnly || [])),
    doNotRecord: unique(captureItems.flatMap((item) => item.doNotRecord || [])),
    rawEvidenceCommittedRequired: false,
    resultMustBeGeneratedByValidateCommand: true,
    templateSkeletonBlocked:
      templateSafety?.allTemplatesHaveSkeletonValidation === true &&
      templateSafety?.allTemplateSkeletonsBlocked === true,
    stillNoGo: true,
  };
}

function summarizeReportAssembly(reports) {
  return {
    reportCount: reports.length,
    allReportsHaveValidateCommands: reports.every(
      (report) => typeof report.validateCommand === "string" && report.validateCommand.length > 0,
    ),
    allReportsRequire720x1280: reports.every(
      (report) => report.requiredViewport === "720x1280",
    ),
    allReportsBlockRawEvidence: reports.every((report) =>
      (report.doNotRecord || []).some((rule) => RAW_EVIDENCE_PATTERN.test(rule) || /raw SID URL/i.test(rule)),
    ),
    allReportsDeclareFreshReviewCutoff: reports.every(
      (report) =>
        typeof report.freshReviewNotBefore === "string" &&
        report.reviewFreshness?.notBefore === report.freshReviewNotBefore,
    ),
    allReportsRequireReviewedAt: reports.every(
      (report) =>
        (report.requiredReviewFields || []).includes("reviewedAt") &&
        report.reviewFreshness?.reviewedAtField === "reviewedAt",
    ),
    allReportsRequireValidateGeneratedResults: reports.every(
      (report) => report.resultMustBeGeneratedByValidateCommand === true,
    ),
    allReportTemplateSkeletonsBlocked: reports.every(
      (report) => report.templateSkeletonBlocked === true,
    ),
    stillNoGo: true,
  };
}

function buildReportAssemblyPlan({ ownerPlan, contracts, captureQueue }) {
  const reports = Object.entries(contracts).map(([requirementId, contract]) =>
    buildReportAssembly({
      requirementId,
      contract,
      ownerPlan,
      captureItems: captureQueue.filter(
        (item) => item.requirementId === requirementId,
      ),
    }),
  );

  return {
    purpose:
      "Map E owner manual capture items into the exact redacted intake reports required for Wave 1 GUI and UX game-feel review.",
    generatedReportsAreNotEvidence: true,
    doesNotCloseRequirements: true,
    stillNoGo: true,
    summary: summarizeReportAssembly(reports),
    reports,
  };
}

function nextCommandsForOwner(ownerSlice) {
  const ownerPlan = ownerSlice.executionPlan.owners.find(
    (group) => group.owner === OWNER,
  );
  const commands = [
    "node tools/release/v1-launch-gui-tooling-readiness.mjs --print",
    "node tools/release/v1-launch-gui-tooling-currentness.mjs --print",
    "node tools/release/v1-launch-local-ready-slice.mjs --print --owner E",
    ...(ownerPlan?.commandOrder || []).filter(
      (command) =>
        !isDowngradeCommand(command) &&
        !isGuiPreflightCommand(command) &&
        !isOpsDecisionSubmissionCommand(command),
    ),
  ];

  return unique(commands);
}

export async function buildV1LaunchGuiEvidencePreflight({
  repoRoot = repoRootDefault,
} = {}) {
  const localReadySlice = await buildV1LaunchLocalReadySlice({ repoRoot });
  const ownerSlice = filterV1LaunchLocalReadySliceByOwner(localReadySlice, OWNER);
  const w1Index = await readJson(repoRoot, W1_GUI_INDEX_PATH);
  const uxIndex = await readJson(repoRoot, UX_GAME_FEEL_INDEX_PATH);
  const w1Contract = await readJson(repoRoot, W1_REVIEW_CONTRACT_PATH);
  const uxContract = await readJson(repoRoot, UX_REVIEW_CONTRACT_PATH);
  const guiToolingReadiness = await buildV1LaunchGuiToolingReadiness({ repoRoot });
  const guiToolingCurrentness = await buildV1LaunchGuiToolingCurrentness({
    repoRoot,
  });

  // Read the raw profile to prove the source exists, but use the redacted
  // automatedInspection block from the UX index in the preflight output.
  await readJson(repoRoot, COCOS_INFORMATION_PATH);

  const wave1Items = (w1Index.surfaces || [])
    .filter(isOpen)
    .map((surface) =>
      compactVisualSurface({
        surface,
        requirementId: "wave1_gui_evidence",
        evidenceIndexPath: W1_GUI_INDEX_PATH,
        acceptanceCheckFallback: requiredChecksForContract(w1Contract),
      }),
    );
  const uxVisualItems = (uxIndex.surfaces || [])
    .filter(isOpen)
    .map((surface) =>
      compactVisualSurface({
        surface,
        requirementId: "ux_game_feel_review",
        evidenceIndexPath: UX_GAME_FEEL_INDEX_PATH,
        acceptanceCheckFallback: requiredChecksForContract(uxContract),
      }),
    );
  const settingsItems = isOpen(uxIndex.clientSettingsReview)
    ? [compactCocosInformationReview({ review: uxIndex.clientSettingsReview })]
    : [];
  const captureQueue = [...wave1Items, ...uxVisualItems, ...settingsItems];
  const ownerPlan = ownerSlice.executionPlan.owners.find(
    (group) => group.owner === OWNER,
  );

  return {
    version: "v1-launch-gui-evidence-preflight-20260520",
    project: localReadySlice.project,
    releaseDate: localReadySlice.releaseDate,
    generatedAt: "2026-05-20T05:00:00.000+08:00",
    status: "manual_gui_evidence_needed",
    owner: OWNER,
    policy: {
      redactedPreflightOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      doesNotCloseRequirements: true,
      sourceOfTruth: "ops/release/v1-launch-local-ready-slice.json",
    },
    generatedFrom: [
      "ops/release/v1-launch-local-ready-slice.json",
      GUI_TOOLING_READINESS_PATH,
      GUI_TOOLING_CURRENTNESS_PATH,
      W1_GUI_INDEX_PATH,
      UX_GAME_FEEL_INDEX_PATH,
      W1_REVIEW_CONTRACT_PATH,
      UX_REVIEW_CONTRACT_PATH,
      COCOS_INFORMATION_PATH,
    ],
    readyRequirementIds: ownerSlice.summary.readyWithoutPrivateInputActionIds,
    sourceLocalReadySlice: {
      version: ownerSlice.version,
      status: ownerSlice.status,
      readyWithoutPrivateInputActionIds:
        ownerSlice.summary.readyWithoutPrivateInputActionIds,
      stillNoGo: ownerSlice.summary.stillNoGo,
    },
    sourceCompletionAudit: {
      version: ownerSlice.sourceCompletionAudit.version,
      status: ownerSlice.sourceCompletionAudit.status,
      canMarkGoalComplete: ownerSlice.sourceCompletionAudit.canMarkGoalComplete,
      canEnterProductionRc: ownerSlice.sourceCompletionAudit.canEnterProductionRc,
    },
    visualBaseline: w1Index.policy.visualBaseline,
    summary: {
      ...summarizeCaptureQueue(captureQueue),
      guiToolingReadyForManualCapture:
        guiToolingReadiness.summary.readyForManualGuiCapture === true,
      guiToolingProbeStaleForCurrentReviewDate:
        guiToolingCurrentness.summary.toolingProbeStaleForCurrentReviewDate === true,
      mustRerunToolingProbeBeforeManualCapture:
        guiToolingCurrentness.summary.mustRerunToolingProbeBeforeManualCapture === true,
    },
    guiToolingReadiness: buildGuiToolingReadinessSummary(guiToolingReadiness),
    guiToolingCurrentness:
      buildGuiToolingCurrentnessSummary(guiToolingCurrentness),
    minimumEvidenceOutputs: ownerPlan?.minimumEvidenceOutputs || [],
    reportAssemblyPlan: buildReportAssemblyPlan({
      ownerPlan,
      captureQueue,
      contracts: {
        wave1_gui_evidence: w1Contract,
        ux_game_feel_review: uxContract,
      },
    }),
    nextCommands: nextCommandsForOwner(ownerSlice),
    captureQueue,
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
    } else if (value === "--print") {
      args.print = true;
    }
  }

  return args;
}

async function writePreflight({ repoRoot = repoRootDefault, outputPath = OUTPUT_PATH } = {}) {
  const preflight = await buildV1LaunchGuiEvidencePreflight({ repoRoot });
  const absolutePath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(preflight, null, 2)}\n`);

  return preflight;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const preflight = await writePreflight({ outputPath: args.output });

  if (args.print) {
    console.log(JSON.stringify(preflight, null, 2));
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
