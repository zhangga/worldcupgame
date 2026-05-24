#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

export const ACCEPTED_REPORT_VERSION = "w0-02-live-sample-report-20260518";

const CONTRACT_PATH = "ops/release/w0-02-live-sample-report-intake-contract.json";
const EVIDENCE_INDEX_PATH = "ops/release/w0-02-data-source-live-evidence-index.json";
const SAMPLER_PATH = "tools/seed/w0-02-live-sample.mjs";
const REQUIRED_PROVIDERS = ["api_football", "football_data_org"];
const REQUIRED_FIELDS = [
  "kickoffAt",
  "lockAt",
  "status",
  "stage",
  "score",
  "clean_sheet",
  "red_card",
  "late_goal",
  "needs_review",
];

const FLOW_REQUIREMENTS = {
  credential_readiness: {
    providers: REQUIRED_PROVIDERS,
    fields: [],
  },
  api_football_fixture_sample: {
    providers: ["api_football"],
    fields: [],
  },
  football_data_backup_sample: {
    providers: ["football_data_org"],
    fields: [],
  },
  cross_source_field_coverage: {
    providers: REQUIRED_PROVIDERS,
    fields: REQUIRED_FIELDS,
  },
  manual_review_degradation: {
    providers: [],
    fields: ["needs_review"],
  },
  quota_and_rate_limit_plan: {
    providers: [],
    fields: [],
  },
  sanitized_report_storage: {
    providers: [],
    fields: [],
  },
};

const OWNER_REVIEW_CHECKLIST = [
  "sanitized report id",
  "provider status",
  "field coverage summary",
  "missing provider list",
  "missing field summary",
  "owner conclusion",
];

const RAW_CONTENT_PATTERNS = [
  /Bearer\s+(?!\[REDACTED\])[^"'\s]+/i,
  /(?:api[_-]?key|token|secret|authorization)=((?!%5BREDACTED%5D|\[REDACTED\])[^&"'\s]+)/i,
  /session_key|openid|unionid/i,
  /1[3-9][0-9]{9}/,
  /ops\/playtest\/.*\/evidence\//i,
  /FIFA|World Cup|投注|下注|博彩/i,
];
const TEMPLATE_PLACEHOLDER_PATTERNS = [/<[^>]+>/];

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

function unique(values) {
  return [...new Set(values)];
}

function outputReportPaths(commandPlan) {
  return unique(
    commandPlan
      .flatMap((command) => [
        command.match(/--output\s+([^\s]+)/)?.[1],
        command.match(/W0_02_OUTPUT_PATH=([^\s]+)/)?.[1],
      ])
      .filter(Boolean),
  );
}

function flowMappingsFromIndex(index) {
  const flowsById = new Map(index.flows.map((flow) => [flow.id, flow]));

  return Object.entries(FLOW_REQUIREMENTS).map(([flowId, requirements]) => {
    const flow = flowsById.get(flowId);

    return {
      flowId,
      name: flow?.name || flowId,
      owner: flow?.owner || "release owner",
      currentStatus: flow?.status || "unknown",
      requiredProviders: requirements.providers,
      requiredFields: requirements.fields,
      requiredEvidence: flow?.requiredEvidence || [],
      outputRefs: unique([
        EVIDENCE_INDEX_PATH,
        ...(flow?.collectionPlaybook?.outputRefs || []),
      ]),
      recordOnly: OWNER_REVIEW_CHECKLIST,
      doNotRecord: [
        "raw provider payload",
        "credential values",
        "private account identifiers",
        "full console screenshot",
        "provider account URL",
      ],
    };
  });
}

export async function buildLiveSampleReportIntakeContract({
  repoRoot = repoRootDefault,
} = {}) {
  const index = await readJson(repoRoot, EVIDENCE_INDEX_PATH);

  return {
    version: "w0-02-live-sample-report-intake-contract-20260519",
    project: index.project,
    releaseDate: index.releaseDate,
    taskId: "W0-02",
    status: "awaiting_real_live_sample_report",
    acceptedReportVersion: ACCEPTED_REPORT_VERSION,
    expectedReportPaths: outputReportPaths(index.commandPlan),
    requiredProviders: REQUIRED_PROVIDERS,
    requiredFields: REQUIRED_FIELDS,
    flowMappings: flowMappingsFromIndex(index),
    validationRules: [
      "report.version must match acceptedReportVersion",
      "at least one provider summary must be present before updating the evidence index",
      "both required providers must be sampled before production gate closure",
      "requiredFieldCoverage.missingFields must be empty before production gate closure unless owner fallback is recorded outside the report",
      "verification.liveSampleComplete must be true before production gate closure",
      "report must not be a templateOnly skeleton or draft_template_not_evidence record",
      "report text must not contain unresolved template placeholders such as <redacted ...> values",
      "report text must not contain raw credentials, private account identifiers, private evidence paths, or banned compliance terms",
    ],
    releaseGateRefs: {
      evidenceIndexPath: EVIDENCE_INDEX_PATH,
      samplerPath: SAMPLER_PATH,
      rawEvidenceCommitted: false,
      redactedReportOnly: true,
    },
    ownerReviewChecklist: OWNER_REVIEW_CHECKLIST,
    generatedFrom: [EVIDENCE_INDEX_PATH, SAMPLER_PATH],
  };
}

function sampledProviders(report) {
  return unique([
    ...(report.verification?.sampledProviders || []),
    ...(report.providers || [])
      .filter((provider) => provider.ok === true)
      .map((provider) => provider.provider),
  ].filter(Boolean));
}

function missingProviders(report, contract) {
  return unique([
    ...(report.verification?.missingProviders || []),
    ...(report.missingProviders || []),
    ...contract.requiredProviders.filter(
      (provider) => !sampledProviders(report).includes(provider),
    ),
  ].filter(Boolean));
}

function missingFields(report, contract) {
  return unique([
    ...(report.verification?.missingFields || []),
    ...(report.requiredFieldCoverage?.missingFields || []),
    ...contract.requiredFields.filter(
      (field) => report.requiredFieldCoverage?.fields?.[field]?.covered !== true,
    ),
  ].filter(Boolean));
}

function reportIsTemplateSkeleton(report) {
  return report.templateOnly === true || report.status === "draft_template_not_evidence";
}

function reportHasTemplatePlaceholders(report) {
  return TEMPLATE_PLACEHOLDER_PATTERNS.some((pattern) =>
    pattern.test(JSON.stringify(report)),
  );
}

function findBlockingReasons({ report, contract }) {
  const reasons = [];
  const sampledProviderIds = sampledProviders(report);

  if (report.version !== contract.acceptedReportVersion) {
    reasons.push(`unexpected report version: ${report.version || "missing"}`);
  }

  if (sampledProviderIds.length === 0) {
    reasons.push("no provider samples available");
  }

  for (const provider of missingProviders(report, contract)) {
    reasons.push(`missing provider: ${provider}`);
  }

  for (const field of missingFields(report, contract)) {
    reasons.push(`missing required field: ${field}`);
  }

  if (report.verification?.liveSampleComplete !== true) {
    reasons.push("verification.liveSampleComplete is not true");
  }

  if (reportIsTemplateSkeleton(report)) {
    reasons.push("report is a template skeleton, not data-source live evidence");
  }

  if (reportHasTemplatePlaceholders(report)) {
    reasons.push("report contains unresolved template placeholders");
  }

  if (RAW_CONTENT_PATTERNS.some((pattern) => pattern.test(JSON.stringify(report)))) {
    reasons.push("report contains raw sensitive or banned content");
  }

  return unique(reasons);
}

function reportIsStructurallyUsable(report, contract, blockingReasons) {
  const fatalReasons = new Set([
    "no provider samples available",
    "report is a template skeleton, not data-source live evidence",
    "report contains unresolved template placeholders",
    "report contains raw sensitive or banned content",
  ]);

  if (report.version !== contract.acceptedReportVersion) {
    return false;
  }

  return !blockingReasons.some((reason) => fatalReasons.has(reason));
}

function flowStatus({ flow, report, contract, canCloseProductionGate, canUpdateEvidenceIndex }) {
  if (!canUpdateEvidenceIndex) {
    return "blocked";
  }

  if (canCloseProductionGate) {
    return "candidate_evidence_ready";
  }

  const sampledProviderIds = sampledProviders(report);
  const providerReady = flow.requiredProviders.every((provider) =>
    sampledProviderIds.includes(provider),
  );
  const fieldReady = flow.requiredFields.every(
    (field) => !missingFields(report, contract).includes(field),
  );

  if (flow.flowId === "manual_review_degradation") {
    return fieldReady
      ? "candidate_evidence_ready"
      : "candidate_owner_review_required";
  }

  if (flow.flowId === "quota_and_rate_limit_plan" || flow.flowId === "sanitized_report_storage") {
    return "candidate_partial_evidence_ready";
  }

  if (providerReady && fieldReady) {
    return "candidate_partial_evidence_ready";
  }

  return "blocked";
}

function buildFlowUpdates({
  contract,
  report,
  reportPath,
  canCloseProductionGate,
  canUpdateEvidenceIndex,
}) {
  const evidenceId = path.basename(reportPath || "w0-02-live-sample-report", ".json");

  return contract.flowMappings.map((flow) => ({
    flowId: flow.flowId,
    status: flowStatus({
      flow,
      report,
      contract,
      canCloseProductionGate,
      canUpdateEvidenceIndex,
    }),
    requiredProviders: flow.requiredProviders,
    requiredFields: flow.requiredFields,
    candidateEvidenceRef: {
      id: evidenceId,
      sourceType: "provider_live",
      ref: reportPath,
      result: canUpdateEvidenceIndex
        ? "sanitized live sample report accepted for owner review"
        : "live sample report intake blocked",
    },
    outputRefs: flow.outputRefs,
    recordOnly: flow.recordOnly,
  }));
}

export function validateLiveSampleReport({ report, reportPath, contract }) {
  const blockingReasons = findBlockingReasons({ report, contract });
  const canUpdateEvidenceIndex = reportIsStructurallyUsable(
    report,
    contract,
    blockingReasons,
  );
  const canCloseProductionGate =
    canUpdateEvidenceIndex && blockingReasons.length === 0;
  const providerSummary = {
    sampledProviders: sampledProviders(report),
    missingProviders: missingProviders(report, contract),
    missingFields: missingFields(report, contract),
  };

  return {
    version: "w0-02-live-sample-report-intake-result-20260519",
    taskId: "W0-02",
    reportPath,
    reportVersion: report.version || "missing",
    status: canCloseProductionGate
      ? "accepted_for_owner_review"
      : canUpdateEvidenceIndex
        ? "accepted_partial_for_owner_review"
        : "blocked_missing_live_sample_report",
    canUpdateEvidenceIndex,
    canCloseProductionGate,
    providerSummary,
    blockingReasons,
    flowUpdates: buildFlowUpdates({
      contract,
      report,
      reportPath,
      canCloseProductionGate,
      canUpdateEvidenceIndex,
    }),
    ownerReviewChecklist: contract.ownerReviewChecklist,
    releaseGateRefs: contract.releaseGateRefs,
  };
}

async function writeContract(repoRoot, outputPath = CONTRACT_PATH) {
  const contract = await buildLiveSampleReportIntakeContract({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(contract, null, 2)}\n`);
}

async function validateReportFromCli(repoRoot, reportPath, outputPath) {
  const contract = await buildLiveSampleReportIntakeContract({ repoRoot });
  const report = JSON.parse(await readFile(reportPath, "utf8"));
  const result = validateLiveSampleReport({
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
