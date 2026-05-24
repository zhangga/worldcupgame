#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REPORT_VERSION = "w0-01-cloudbase-live-smoke-report-20260518";

const CONTRACT_PATH = "ops/release/w0-01-live-smoke-report-intake-contract.json";
const EVIDENCE_INDEX_PATH = "ops/release/w0-01-cloudbase-live-evidence-index.json";
const SUITE_PATH = "tools/seed/w0-01-cloudbase-live-smoke-suite.mjs";

const REQUIRED_COMMAND_IDS = [
  "W0-01:index-manifest",
  "W0-01:m05-live-smoke",
  "W0-01:m06-live-idempotency",
];
const REQUIRED_LIVE_COMMAND_IDS = ["W0-01:m05-live-smoke", "W0-01:m06-live-idempotency"];

const FLOW_COMMANDS = {
  index_manifest_deployment: ["W0-01:index-manifest"],
  cloudbase_core_smoke: ["W0-01:m05-live-smoke"],
  idempotency_transactions: ["W0-01:m06-live-idempotency"],
};

const OWNER_REVIEW_CHECKLIST = [
  "evidence id",
  "request-id summary",
  "environment alias",
  "owner conclusion",
  "smoke data cleanup summary",
];

const RAW_CONTENT_PATTERN =
  /API[_-]?KEY|TOKEN|SECRET|SESSION_KEY|session_key|openid|unionid|1[3-9][0-9]{9}|ops\/playtest\/.*\/evidence\/|FIFA|World Cup|投注|下注|博彩/i;
const TEMPLATE_PLACEHOLDER_PATTERNS = [/<[^>]+>/];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values)];
}

function outputReportPaths(commandPlan) {
  return commandPlan
    .map((command) => command.match(/--output\s+([^\s]+)/)?.[1])
    .filter(Boolean);
}

function flowMappingsFromIndex(index) {
  const flowsById = new Map(index.flows.map((flow) => [flow.id, flow]));

  return Object.entries(FLOW_COMMANDS).map(([flowId, commandIds]) => {
    const flow = flowsById.get(flowId);

    return {
      flowId,
      name: flow?.name || flowId,
      owner: flow?.owner || "release owner",
      currentStatus: flow?.status || "unknown",
      requiredCommandIds: commandIds,
      requiredEvidence: flow?.requiredEvidence || [],
      outputRefs: unique([
        EVIDENCE_INDEX_PATH,
        ...(flow?.collectionPlaybook?.outputRefs || []),
      ]),
      recordOnly: OWNER_REVIEW_CHECKLIST,
      doNotRecord: [
        "raw CloudBase payload",
        "credential values",
        "database export",
        "personal identifiers",
        "full console screenshot",
      ],
    };
  });
}

export async function buildLiveSmokeReportIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const index = await readJson(repoRoot, EVIDENCE_INDEX_PATH);

  return {
    version: "w0-01-live-smoke-report-intake-contract-20260519",
    project: index.project,
    releaseDate: index.releaseDate,
    taskId: "W0-01",
    status: "awaiting_real_live_report",
    acceptedReportVersion: ACCEPTED_REPORT_VERSION,
    expectedReportPaths: outputReportPaths(index.commandPlan),
    requiredCommandIds: REQUIRED_COMMAND_IDS,
    requiredLiveCommandIds: REQUIRED_LIVE_COMMAND_IDS,
    flowMappings: flowMappingsFromIndex(index),
    validationRules: [
      "report.version must match acceptedReportVersion",
      "redactedEnv.TCB_ENV must be present and missingEnv must be empty",
      "verification.liveSmokeComplete must be true",
      "required live command ids must be present and exit 0",
      "failedCommandIds and failedCommands must be empty",
      "report must not be a templateOnly skeleton or draft_template_not_evidence record",
      "report text must not contain unresolved template placeholders such as <redacted ...> values",
      "report text must not contain raw credentials, user identifiers, private evidence paths, or banned compliance terms",
    ],
    releaseGateRefs: {
      evidenceIndexPath: EVIDENCE_INDEX_PATH,
      suiteRunnerPath: SUITE_PATH,
      rawEvidenceCommitted: false,
      redactedReportOnly: true,
    },
    ownerReviewChecklist: OWNER_REVIEW_CHECKLIST,
    generatedFrom: [EVIDENCE_INDEX_PATH, SUITE_PATH],
  };
}

function collectCommandIds(report) {
  return unique([
    ...(report.verification?.commandIds || []),
    ...(report.commandPlan || []).map((command) => command.id),
    ...(report.commandResults || []).map((result) => result.id),
  ].filter(Boolean));
}

function collectLiveCommandIds(report) {
  return unique([
    ...(report.verification?.liveCommandIds || []),
    ...(report.commandPlan || [])
      .filter((command) => command.category?.includes("live"))
      .map((command) => command.id),
  ].filter(Boolean));
}

function commandExitedZero(report, commandId) {
  const result = (report.commandResults || []).find((command) => command.id === commandId);
  return result?.exitCode === 0;
}

function evidenceIdFromPath(reportPath) {
  return path.basename(reportPath || "w0-01-live-smoke-report", ".json");
}

function reportIsTemplateSkeleton(report) {
  return report.templateOnly === true || report.status === "draft_template_not_evidence";
}

function reportHasTemplatePlaceholders(report) {
  return TEMPLATE_PLACEHOLDER_PATTERNS.some((pattern) =>
    pattern.test(JSON.stringify(report)),
  );
}

function buildFlowUpdates({ contract, reportPath, canUpdateEvidenceIndex }) {
  const evidenceId = evidenceIdFromPath(reportPath);

  return contract.flowMappings.map((flow) => ({
    flowId: flow.flowId,
    status: canUpdateEvidenceIndex ? "candidate_evidence_ready" : "blocked",
    requiredCommandIds: flow.requiredCommandIds,
    candidateEvidenceRef: {
      id: evidenceId,
      sourceType: "cloudbase_staging",
      ref: reportPath,
      result: canUpdateEvidenceIndex
        ? "sanitized live smoke report accepted for owner review"
        : "live smoke report intake blocked",
    },
    outputRefs: flow.outputRefs,
    recordOnly: flow.recordOnly,
  }));
}

function findBlockingReasons({ report, contract }) {
  const reasons = [];

  if (report.version !== contract.acceptedReportVersion) {
    reasons.push(`unexpected report version: ${report.version || "missing"}`);
  }

  if (!report.redactedEnv?.TCB_ENV) {
    reasons.push("missing required environment: TCB_ENV");
  }

  for (const envKey of report.missingEnv || []) {
    reasons.push(`missing required environment: ${envKey}`);
  }

  if (report.ok !== true) {
    reasons.push("report.ok is not true");
  }

  if (report.status !== "passed") {
    reasons.push(`report.status is ${report.status || "missing"}`);
  }

  if (report.verification?.liveSmokeComplete !== true) {
    reasons.push("verification.liveSmokeComplete is not true");
  }

  const commandIds = collectCommandIds(report);
  const liveCommandIds = collectLiveCommandIds(report);

  for (const commandId of contract.requiredCommandIds) {
    if (!commandIds.includes(commandId)) {
      reasons.push(`missing command: ${commandId}`);
    }
  }

  for (const commandId of contract.requiredLiveCommandIds) {
    if (!liveCommandIds.includes(commandId)) {
      reasons.push(`missing live command: ${commandId}`);
    }

    if (!commandExitedZero(report, commandId)) {
      reasons.push(`live command did not exit 0: ${commandId}`);
    }
  }

  if ((report.failedCommands || []).length > 0) {
    reasons.push("failedCommands is not empty");
  }

  if ((report.verification?.failedCommandIds || []).length > 0) {
    reasons.push("verification.failedCommandIds is not empty");
  }

  if (reportIsTemplateSkeleton(report)) {
    reasons.push("report is a template skeleton, not CloudBase live evidence");
  }

  if (reportHasTemplatePlaceholders(report)) {
    reasons.push("report contains unresolved template placeholders");
  }

  if (RAW_CONTENT_PATTERN.test(JSON.stringify(report))) {
    reasons.push("report contains raw sensitive or banned content");
  }

  return unique(reasons);
}

export function validateLiveSmokeReport({ report, reportPath, contract }) {
  const blockingReasons = findBlockingReasons({ report, contract });
  const canUpdateEvidenceIndex = blockingReasons.length === 0;

  return {
    version: "w0-01-live-smoke-report-intake-result-20260519",
    taskId: "W0-01",
    reportPath,
    reportVersion: report.version || "missing",
    status: canUpdateEvidenceIndex
      ? "accepted_for_owner_review"
      : "blocked_missing_live_smoke_report",
    canUpdateEvidenceIndex,
    environmentAlias: report.redactedEnv?.TCB_ENV || "missing",
    blockingReasons,
    flowUpdates: buildFlowUpdates({
      contract,
      reportPath,
      canUpdateEvidenceIndex,
    }),
    ownerReviewChecklist: contract.ownerReviewChecklist,
    releaseGateRefs: contract.releaseGateRefs,
  };
}

async function writeContract(repoRoot, outputPath = CONTRACT_PATH) {
  const contract = await buildLiveSmokeReportIntakeContract({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function validateReportFromCli(repoRoot, reportPath, outputPath) {
  const contract = await buildLiveSmokeReportIntakeContract({ repoRoot });
  const report = JSON.parse(await readFile(reportPath, "utf8"));
  const result = validateLiveSmokeReport({
    report,
    reportPath,
    contract,
  });
  const serialized = `${JSON.stringify(result, null, 2)}\n`;

  if (outputPath) {
    await mkdir(path.dirname(outputPath), { recursive: true });
    await writeFile(outputPath, serialized);
  } else {
    process.stdout.write(serialized);
  }

  if (result.canUpdateEvidenceIndex !== true) {
    process.exitCode = 2;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const validateFlagIndex = process.argv.indexOf("--validate");
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath = outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : undefined;

  if (validateFlagIndex >= 0) {
    const reportPath = process.argv[validateFlagIndex + 1];

    if (!reportPath || reportPath.startsWith("--")) {
      throw new Error("--validate requires a report path");
    }

    await validateReportFromCli(repoRootDefault, reportPath, outputPath);
  } else {
    await writeContract(repoRootDefault, outputPath || CONTRACT_PATH);
  }
}
