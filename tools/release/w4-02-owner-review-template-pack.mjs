#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const PACK_PATH = "ops/release/w4-02-owner-review-template-pack.json";
const OWNER_HANDOFF_PATH = "ops/release/w4-02-owner-handoff.json";

const OPERATOR_WARNINGS = [
  "Do not submit this skeleton as an accepted review without replacing placeholders with real redacted owner evidence.",
  "Keep raw screenshots, recordings, provider payloads, CloudBase payloads, private identity fields, and local files outside the repository.",
  "Run the listed validate command before writing conclusions back to any evidence index, RC checklist, or release guard.",
];
const PRIVATE_M17_SOURCE = "private M17 mapping source outside the repository";
const PRIVATE_M17_OPERATOR_WARNING =
  "M17 mapping review uses a private source outside the repository; record only redacted evidence ids and owner conclusions.";
const PRIVATE_M17_BOUNDARY = {
  requiredSource: PRIVATE_M17_SOURCE,
  allowedRecordOnly: [
    "evidence id",
    "owner conclusion",
    "risk status",
    "linked gate id",
    "gate status",
  ],
  doNotRecord: ["phone number", "private mapping table"],
};

async function readJson(repoRoot, relativePath) {
  return JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8"));
}

async function readJsonIfExists(repoRoot, relativePath) {
  try {
    return await readJson(repoRoot, relativePath);
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function parseValidateCommand(command) {
  const parts = command.split(/\s+/);
  const validateIndex = parts.indexOf("--validate");
  const outputIndex = parts.indexOf("--output");
  const toolPath = parts.find((part) => part.startsWith("tools/release/"));

  if (validateIndex < 0 || outputIndex < 0 || !toolPath) {
    return null;
  }

  const reportPath = parts[validateIndex + 1];
  const outputPath = parts[outputIndex + 1];

  if (!reportPath || !outputPath || reportPath.startsWith("--") || outputPath.startsWith("--")) {
    return null;
  }

  return {
    toolPath,
    reportPath,
    outputPath,
  };
}

function collectValidateEntries(handoff) {
  const entries = [];

  for (const owner of handoff.owners || []) {
    for (const item of owner.items || []) {
      for (const command of item.commands || []) {
        const parsed = parseValidateCommand(command);

        if (!parsed) {
          continue;
        }

        entries.push({
          ...parsed,
          command,
          owner: owner.owner,
          itemId: item.id,
          sourceType: item.sourceType,
          requiredForProduction: item.requiredForProduction === true,
          outputRefs: item.outputRefs || [],
        });
      }
    }
  }

  return entries;
}

function groupEntriesByReportPath(entries) {
  const groups = new Map();

  for (const entry of entries) {
    if (!groups.has(entry.reportPath)) {
      groups.set(entry.reportPath, {
        reportPath: entry.reportPath,
        outputPaths: [],
        toolPaths: [],
        commands: [],
        owners: [],
        itemIds: [],
        sourceTypes: [],
        outputRefs: [],
        requiredForProductionItemIds: [],
      });
    }

    const group = groups.get(entry.reportPath);

    group.outputPaths.push(entry.outputPath);
    group.toolPaths.push(entry.toolPath);
    group.commands.push(entry.command);
    group.owners.push(entry.owner);
    group.itemIds.push(entry.itemId);
    group.sourceTypes.push(entry.sourceType);
    group.outputRefs.push(...entry.outputRefs);

    if (entry.requiredForProduction) {
      group.requiredForProductionItemIds.push(entry.itemId);
    }
  }

  return [...groups.values()].map((group) => ({
    ...group,
    outputPath: unique(group.outputPaths)[0],
    outputPaths: unique(group.outputPaths),
    toolPaths: unique(group.toolPaths),
    commands: unique(group.commands),
    owners: unique(group.owners),
    itemIds: unique(group.itemIds),
    sourceTypes: unique(group.sourceTypes),
    outputRefs: unique(group.outputRefs),
    requiredForProductionItemIds: unique(group.requiredForProductionItemIds),
  }));
}

function contractBasenameFromTool(toolPath) {
  return `${path.basename(toolPath, ".mjs")}-contract.json`;
}

function resolveContractPath(group) {
  const candidateBasenames = group.toolPaths.map(contractBasenameFromTool);
  const fromOutputRefs = group.outputRefs.find((ref) =>
    candidateBasenames.includes(path.basename(ref)),
  );

  if (fromOutputRefs) {
    return fromOutputRefs;
  }

  const basename = candidateBasenames[0];
  const searchRoots = [
    "ops/release",
    "ops/playtest/m17-gray-rollout",
  ];

  return searchRoots.map((root) => `${root}/${basename}`)[0];
}

function expectedSourceTypeForEvidenceKey(evidenceKey) {
  if (evidenceKey.startsWith("fresh_cocos_720x1280_")) {
    return "cocos_preview";
  }

  if (evidenceKey.startsWith("fresh_wdt_720x1280_")) {
    return "wdt";
  }

  if (
    evidenceKey.startsWith("owner_conclusion_") ||
    evidenceKey === "ux_owner_signoff" ||
    evidenceKey === "cocos_information_json_release_owner_confirmation"
  ) {
    return "owner_signoff";
  }

  return "";
}

function evidenceRefsForTarget(target) {
  return (target.requiredEvidenceKeys || []).map((evidenceKey) => ({
    evidenceKey,
    evidenceId: `<redacted evidence id for ${evidenceKey}>`,
    sourceType: expectedSourceTypeForEvidenceKey(evidenceKey) || undefined,
    summary: "<redacted summary>",
    viewport: /cocos|wdt|720x1280|viewport|fresh/i.test(evidenceKey)
      ? "<720x1280>"
      : undefined,
    result: "<accepted>",
    rawEvidenceCommitted: false,
    rawMediaCommitted: false,
  })).map((evidence) => {
    const cleaned = { ...evidence };

    if (!cleaned.viewport) {
      delete cleaned.viewport;
    }

    if (!cleaned.sourceType) {
      delete cleaned.sourceType;
    }

    return cleaned;
  });
}

function baseSkeleton(contract) {
  return {
    version:
      contract?.acceptedReviewVersion ||
      contract?.acceptedReportVersion ||
      "<accepted version from contract>",
    status: "draft_template_not_evidence",
    templateOnly: true,
    reviewedAt: "<ISO-8601 timestamp>",
    reviewer: "<redacted owner>",
    rawEvidenceCommitted: false,
  };
}

function skeletonForDowngrade(contract) {
  return {
    ...baseSkeleton(contract),
    releaseOwner: "<redacted release owner>",
    targetDowngrades: (contract.downgradeTargets || []).map((target) => ({
      targetId: target.targetId,
      targetType: target.targetType,
      decision: "<downgrade_accepted|downgrade_rejected>",
      rationale: "<redacted rationale, at least 24 characters>",
      compensatingControls: [
        "<redacted compensating control>",
      ],
      rollbackPlan: "<redacted rollback plan, at least 24 characters>",
      expiryAt: "<ISO-8601 expiry>",
      userImpactAccepted: "<true|false>",
      rawEvidenceCommitted: false,
    })),
  };
}

function skeletonForFlowReview(contract) {
  const targets = contract.flowTargets || contract.indexTargets || [];

  return {
    ...baseSkeleton(contract),
    flows: targets.map((target) => ({
      flowId: target.targetId,
      remoteSwitch: target.remoteSwitch || "<remote switch if applicable>",
      remoteSwitchFallbackVerified: "<true|false>",
      environmentCoverageAccepted: "<true|false>",
      providerCoverageAccepted: "<true|false>",
      fieldCoverageAccepted: "<true|false>",
      fallbackDecisionAccepted: "<true|false>",
      quotaPlanAccepted: "<true|false>",
      evidenceRefs: evidenceRefsForTarget(target),
      ownerConclusion: "<accepted|needs_followup>",
      rawEvidenceCommitted: false,
    })),
  };
}

function skeletonForW001CloudBaseLiveReview(contract) {
  const targets = contract.flowTargets || [];

  return {
    ...baseSkeleton(contract),
    rawPayloadCommitted: false,
    flows: targets.map((target) => ({
      flowId: target.targetId,
      evidenceRefs: evidenceRefsForTarget(target),
      redactionVerified: "<true|false>",
      environmentCoverageAccepted: "<true|false>",
      cleanupVerified: "<true|false>",
      ownerConclusion: "<accepted|needs_followup>",
      rawPayloadCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

function skeletonForW002DataSourceLiveReview(contract) {
  const targets = contract.flowTargets || [];

  return {
    ...baseSkeleton(contract),
    rawPayloadCommitted: false,
    sampledProviders: [],
    missingProviders: contract.requiredProviders || [],
    requiredFields: [],
    missingFields: contract.requiredFields || [],
    flows: targets.map((target) => ({
      flowId: target.targetId,
      requiredProviders: target.requiredProviders || [],
      requiredFields: target.requiredFields || [],
      evidenceRefs: evidenceRefsForTarget(target),
      redactionVerified: "<true|false>",
      providerCoverageAccepted: "<true|false>",
      fieldCoverageAccepted: "<true|false>",
      fallbackDecisionAccepted: "<true|false>",
      quotaPlanAccepted: "<true|false>",
      ownerConclusion: "<accepted|needs_followup>",
      rawPayloadCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

function skeletonForSurfaceReview(contract) {
  const targets = contract.indexTargets || [];

  return {
    ...baseSkeleton(contract),
    requiredViewport: contract.requiredViewport || "<720x1280>",
    requiredOrientation: contract.requiredOrientation || "portrait",
    surfaces: targets.map((target) => ({
      surfaceId: target.targetId,
      evidenceRefs: evidenceRefsForTarget(target),
      acceptanceChecks: (contract.requiredAcceptanceChecks || []).map((checkId) => ({
        checkId,
        passed: "<true|false>",
      })),
      visualChecks: (contract.requiredVisualChecks || []).map((checkId) => ({
        checkId,
        passed: "<true|false>",
      })),
      ownerConclusion: "<accepted|needs_followup>",
      rawEvidenceCommitted: false,
    })),
  };
}

function booleanPlaceholderMap(checkIds) {
  return Object.fromEntries(
    (checkIds || []).map((checkId) => [checkId, "<true|false>"]),
  );
}

function skeletonForW1CoreFlowReview(contract) {
  const targets = contract.indexTargets || [];

  return {
    ...baseSkeleton(contract),
    orientation: contract.requiredOrientation || "portrait",
    viewport: contract.requiredViewport || "720x1280",
    rawMediaCommitted: false,
    surfaces: targets.map((target) => ({
      surfaceId: target.targetId,
      evidenceRefs: evidenceRefsForTarget(target),
      acceptanceChecks: booleanPlaceholderMap(contract.requiredAcceptanceChecks),
      ownerConclusion: "<accepted|needs_followup>",
      rawEvidenceCommitted: false,
      rawMediaCommitted: false,
    })),
  };
}

function skeletonForPkGuiReview(contract) {
  const targets = contract.indexTargets || [];

  return {
    ...baseSkeleton(contract),
    orientation: contract.requiredOrientation || "portrait",
    viewport: contract.requiredViewport || "720x1280",
    remoteSwitch: contract.remoteSwitch || "pk.enabled",
    remoteSwitchFallbackVerified: "<true|false>",
    rawMediaCommitted: false,
    surfaces: targets.map((target) => ({
      surfaceId: target.targetId,
      evidenceRefs: evidenceRefsForTarget(target),
      acceptanceChecks: booleanPlaceholderMap(contract.requiredAcceptanceChecks),
      ownerConclusion: "<accepted|needs_followup>",
      rawEvidenceCommitted: false,
      rawMediaCommitted: false,
    })),
  };
}

function skeletonForW402PlatformEvidenceReview(contract) {
  const targets = contract.indexTargets || [];

  return {
    ...baseSkeleton(contract),
    flows: targets.map((target) => ({
      flowId: target.targetId,
      remoteSwitch: target.remoteSwitch,
      remoteSwitchFallbackVerified: "<true|false>",
      evidenceRefs: evidenceRefsForTarget(target),
      ownerConclusion: "<accepted|needs_followup>",
      rawEvidenceCommitted: false,
    })),
  };
}

function skeletonForUxGameFeelReview(contract) {
  const evidenceKeys =
    contract.requiredEvidenceKeys ||
    (contract.indexTargets || []).flatMap((target) => target.requiredEvidenceKeys || []);
  const visualChecks = {};

  for (const checkId of contract.requiredVisualChecks || []) {
    visualChecks[checkId] = "<true|false>";
  }

  return {
    ...baseSkeleton(contract),
    surfaceId: contract.surfaceId || "player_home_game_feel",
    orientation: contract.requiredOrientation || "portrait",
    viewport: contract.requiredViewport || "720x1280",
    evidenceRefs: evidenceKeys.map((evidenceKey) => ({
      ...evidenceRefsForTarget({ requiredEvidenceKeys: [evidenceKey] })[0],
      ref: "<external-private evidence id or redacted index ref>",
    })),
    visualChecks,
    cocosInformationProfile: {
      path:
        contract.releaseGateRefs?.clientSettingsPath ||
        "client/settings/v2/packages/information.json",
      releaseOwnerConfirmed: "<true|false>",
      customSplash: {
        enable: "<true|false>",
        complete: "<true|false>",
        formHost: "<redacted host>",
        formSidRedacted: "<true|false>",
      },
      removeSplash: {
        enable: "<true|false>",
        complete: "<true|false>",
        formHost: "<redacted host>",
        formSidRedacted: "<true|false>",
      },
    },
    rawMediaCommitted: false,
  };
}

function skeletonForRequirementReview(contract) {
  const targets = contract.requirementTargets || [];

  return {
    ...baseSkeleton(contract),
    requirements: targets.map((target) => ({
      requirementId: target.targetId,
      evidenceRefs: evidenceRefsForTarget(target),
      metricSummaryAccepted: "<true|false>",
      rollbackVerified: "<true|false>",
      ownerConclusion: "<accepted|needs_followup>",
      rawEvidenceCommitted: false,
    })),
  };
}

function skeletonForTelemetryLiveReview(contract) {
  const targets = contract.requirementTargets || [];

  return {
    ...baseSkeleton(contract),
    rawPayloadCommitted: false,
    requirements: targets.map((target) => ({
      requirementId: target.targetId,
      evidenceRefs: evidenceRefsForTarget(target),
      redactionVerified: "<true|false>",
      ownerConclusion: "<accepted|needs_followup>",
      rawPayloadCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

function skeletonForStagingLoadReview(contract) {
  const targets = contract.requirementTargets || [];

  return {
    ...baseSkeleton(contract),
    rawMetricsCommitted: false,
    requirements: targets.map((target) => ({
      requirementId: target.targetId,
      evidenceRefs: evidenceRefsForTarget(target),
      redactionVerified: "<true|false>",
      metricSummaryAccepted: "<true|false>",
      rollbackVerified: "<true|false>",
      ownerConclusion: "<accepted|needs_followup>",
      rawMetricsCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

function skeletonForM17Review(contract) {
  const targetById = new Map(
    (contract.flowTargets || []).map((target) => [target.targetId, target]),
  );
  const evidenceRefsForFlow = (targetId) =>
    evidenceRefsForTarget(targetById.get(targetId) || {});

  return {
    ...baseSkeleton(contract),
    reviewIds: contract.requiredReviewIds || [],
    rawContactCommitted: false,
    rawFeishuUrlCommitted: false,
    privateInputBoundary: PRIVATE_M17_BOUNDARY,
    mappingReview: {
      totalRows: 20,
      mappedRows: 20,
      missingAnonymousIds: [],
      rows: (contract.requiredAnonymousIds || []).map((anonymousId) => ({
        anonymousId,
        privateMappingPresent: "<true|false>",
        evidenceId: `<redacted mapping evidence id for ${anonymousId}>`,
        summary: "<redacted row-level mapping proof summary>",
        rawContactCommitted: false,
      })),
      evidenceRefs: evidenceRefsForFlow("feishu_private_mapping"),
      realContactFieldsCommitted: false,
      permissionScopeAccepted: "<true|false>",
      ownerConclusion: "<accepted|needs_followup>",
    },
    opsRecordSmoke: {
      evidenceRefs: evidenceRefsForFlow("ops_record_smoke"),
      privateTableLinked: "<true|false>",
      feedbackRecordLinked: "<true|false>",
      evidenceDirectoryLinked: "<true|false>",
      publicEvidenceIdLinked: "<true|false>",
      redactionVerified: "<true|false>",
      ownerConclusion: "<accepted|needs_followup>",
    },
    evidenceDirectoryReview: {
      evidenceRefs: evidenceRefsForFlow("evidence_directory_privacy"),
      permissionReviewed: "<true|false>",
      redactionPolicyAccepted: "<true|false>",
      withdrawalProcessAccepted: "<true|false>",
      rawMediaCommitted: false,
      ownerConclusion: "<accepted|needs_followup>",
    },
    dryRunDecision: {
      evidenceRefs: evidenceRefsForFlow("dryrun_invite_decision"),
      status: "<conditional_go_to_10_20_after_mapping_review|blocked>",
      inviteScope: "U001-U020",
      noGoToFullGray: "<true|false>",
      ownerConclusion: "<accepted|needs_followup>",
    },
  };
}

function commandCategory(commandId) {
  if (commandId === "W0-01:index-manifest") {
    return "index_manifest";
  }

  if (commandId === "W0-01:m05-live-smoke") {
    return "live_smoke";
  }

  if (commandId === "W0-01:m06-live-idempotency") {
    return "live_idempotency";
  }

  return "report_command";
}

function fieldCoverageSkeleton(fieldIds, covered = "<true|false>") {
  return {
    requiredFields: fieldIds || [],
    fields: Object.fromEntries(
      (fieldIds || []).map((fieldId) => [
        fieldId,
        {
          covered,
          sampleCount: "<number>",
          sampleIds: [],
        },
      ]),
    ),
    missingFields: fieldIds || [],
  };
}

function skeletonForW001LiveSmokeReport(contract) {
  const commandIds = contract.requiredCommandIds || [];

  return {
    ...baseSkeleton(contract),
    ok: "<true|false>",
    redactedEnv: {
      TCB_ENV: "<redacted TCB_ENV for <env>>",
    },
    missingEnv: [],
    indexManifest: {
      status: "<ready|blocked>",
    },
    commandPlan: commandIds.map((commandId) => ({
      id: commandId,
      category: commandCategory(commandId),
    })),
    commandResults: commandIds.map((commandId) => ({
      id: commandId,
      category: commandCategory(commandId),
      exitCode: "<0|non-zero>",
      stdoutTail: "<redacted stdout tail>",
      stderrTail: "<redacted stderr tail>",
    })),
    failedCommands: [],
    verification: {
      requiredEnvironments: ["TCB_ENV"],
      commandIds,
      liveCommandIds: contract.requiredLiveCommandIds || [],
      failedCommandIds: [],
      liveSmokeComplete: "<true|false>",
    },
  };
}

function skeletonForW002LiveSampleReport(contract) {
  const providers = contract.requiredProviders || [];
  const fields = contract.requiredFields || [];
  const fieldCoverage = fieldCoverageSkeleton(fields);

  return {
    ...baseSkeleton(contract),
    ok: "<true|false>",
    missingEnv: [],
    availableProviders: [],
    missingProviders: providers,
    requiredFieldCoverage: fieldCoverage,
    providers: providers.map((provider) => ({
      ok: "<true|false>",
      provider,
      statusCode: "<redacted status code>",
      request: {
        url: "<redacted provider request url>",
        headers: "<redacted provider request headers>",
      },
      sampleCount: "<number>",
      mappedCount: "<number>",
      failedCount: "<number>",
      needsReviewCount: "<number>",
      fieldCoverage,
      manualReviewReasons: [],
      samples: [
        {
          id: `<redacted ${provider} sample id>`,
          status: "<mapped status>",
          stage: "<redacted stage>",
          kickoffAt: "<ISO-8601 kickoff>",
          lockAt: "<ISO-8601 lock>",
          hasScore: "<true|false>",
          score: "<redacted score summary>",
          specialEventTypes: [],
          needsManualReview: "<true|false>",
          manualReviewReason: "<redacted manual review reason>",
          source: {
            provider,
            sourceName: provider,
            sourceMatchId: "<redacted source match id>",
            rawStatus: "<redacted raw status>",
            hasEvents: "<true|false>",
          },
        },
      ],
    })),
    verification: {
      requiredProviders: providers,
      sampledProviders: [],
      missingProviders: providers,
      requiredFields: fields,
      missingFields: fields,
      liveSampleComplete: "<true|false>",
    },
  };
}

function skeletonForReportIntake(contract) {
  return {
    ...baseSkeleton(contract),
    reportSummary: {
      reportId: "<redacted report id>",
      environment: "<dev-or-staging or provider summary>",
      commandResults: (contract.requiredCommandIds || []).map((commandId) => ({
        commandId,
        exitCode: "<0|non-zero>",
        summary: "<redacted summary>",
      })),
      providers: (contract.requiredProviders || []).map((providerId) => ({
        providerId,
        status: "<sampled|missing|needs_review>",
      })),
      fields: (contract.requiredFields || []).map((fieldId) => ({
        fieldId,
        covered: "<true|false>",
      })),
    },
  };
}

function buildSkeleton(contract) {
  if (!contract) {
    return baseSkeleton(null);
  }

  if (contract.downgradeTargets) {
    return skeletonForDowngrade(contract);
  }

  if (contract.requiredReviewIds && contract.flowTargets) {
    return skeletonForM17Review(contract);
  }

  if (contract.taskId === "W0-01" && contract.flowTargets) {
    return skeletonForW001CloudBaseLiveReview(contract);
  }

  if (contract.taskId === "W0-02" && contract.flowTargets) {
    return skeletonForW002DataSourceLiveReview(contract);
  }

  if (contract.taskId === "W0-01" && contract.acceptedReportVersion) {
    return skeletonForW001LiveSmokeReport(contract);
  }

  if (contract.taskId === "W0-02" && contract.acceptedReportVersion) {
    return skeletonForW002LiveSampleReport(contract);
  }

  if (contract.taskId === "W3-02") {
    return skeletonForTelemetryLiveReview(contract);
  }

  if (contract.taskId === "W3-04") {
    return skeletonForStagingLoadReview(contract);
  }

  if (contract.taskId === "W2-03") {
    return skeletonForPkGuiReview(contract);
  }

  if (contract.taskId === "W4-02" && contract.indexTargets && contract.requiredFlowIds) {
    return skeletonForW402PlatformEvidenceReview(contract);
  }

  if (contract.requirementTargets) {
    return skeletonForRequirementReview(contract);
  }

  if (contract.taskId === "UX-GUI" && contract.requiredVisualChecks) {
    return skeletonForUxGameFeelReview(contract);
  }

  if (contract.taskId === "W1-GUI") {
    return skeletonForW1CoreFlowReview(contract);
  }

  if (contract.requiredSurfaceIds || contract.requiredVisualChecks) {
    return skeletonForSurfaceReview(contract);
  }

  if (contract.flowTargets || contract.requiredFlowIds) {
    return skeletonForFlowReview(contract);
  }

  if (contract.acceptedReportVersion) {
    return skeletonForReportIntake(contract);
  }

  return baseSkeleton(contract);
}

function privateInputBoundaryForGroup(group, contract) {
  const serialized = JSON.stringify({
    reportPath: group.reportPath,
    outputPath: group.outputPath,
    contract,
    itemIds: group.itemIds,
  });

  if (/m17-mapping-review|feishu_private_mapping|private mapping/i.test(serialized)) {
    return PRIVATE_M17_BOUNDARY;
  }

  return null;
}

function skeletonExpectedStatus(contractPath) {
  if (contractPath.endsWith("w0-01-live-smoke-report-intake-contract.json")) {
    return "blocked_missing_live_smoke_report";
  }

  if (contractPath.endsWith("w0-02-live-sample-report-intake-contract.json")) {
    return "blocked_missing_live_sample_report";
  }

  if (contractPath.endsWith("w4-02-release-owner-downgrade-intake-contract.json")) {
    return "blocked_unsafe_downgrade_record";
  }

  return "blocked_unsafe_review_record";
}

function skeletonValidationForTemplate(contractPath) {
  return {
    isEvidence: false,
    canUpdateTarget: false,
    validatorContractPath: contractPath,
    expectedStatus: skeletonExpectedStatus(contractPath),
    reason:
      "owner review template skeletons are draft scaffolds and must fail intake validation until replaced with real redacted owner evidence",
  };
}

function skeletonCanCarryPrivateInputBoundary(contractPath) {
  return contractPath.endsWith("m17-mapping-review-intake-contract.json");
}

async function templateForGroup(repoRoot, group) {
  const contractPath = resolveContractPath(group);
  const contract = await readJsonIfExists(repoRoot, contractPath);
  const privateInputBoundary = privateInputBoundaryForGroup(group, contract);
  const operatorWarnings = privateInputBoundary
    ? [...OPERATOR_WARNINGS, PRIVATE_M17_OPERATOR_WARNING]
    : OPERATOR_WARNINGS;
  const template = {
    reportPath: group.reportPath,
    outputPath: group.outputPath,
    outputPaths: group.outputPaths,
    contractPath,
    toolPaths: group.toolPaths,
    commands: group.commands,
    owners: group.owners,
    itemIds: group.itemIds,
    requiredForProductionItemIds: group.requiredForProductionItemIds,
    sourceTypes: group.sourceTypes,
    templateOnly: true,
    rawEvidenceCommitted: false,
    acceptedVersion:
      contract?.acceptedReviewVersion ||
      contract?.acceptedReportVersion ||
      "<accepted version from contract>",
    requiredIds: unique([
      ...(contract?.requiredFlowIds || []),
      ...(contract?.requiredSurfaceIds || []),
      ...(contract?.requiredRequirementIds || []),
      ...(contract?.requiredReviewIds || []),
      ...(contract?.requiredTargetIds || []),
    ]),
    requiredEvidenceKeys: contract?.requiredEvidenceKeys || [],
    skeleton: buildSkeleton(contract),
    skeletonValidation: skeletonValidationForTemplate(contractPath),
    operatorWarnings,
  };

  if (privateInputBoundary) {
    template.requiresPrivateInput = true;
    template.privateInputBoundary = privateInputBoundary;
    if (skeletonCanCarryPrivateInputBoundary(contractPath)) {
      template.skeleton.privateInputBoundary = privateInputBoundary;
    }
  } else {
    template.requiresPrivateInput = false;
  }

  return template;
}

export async function buildW402OwnerReviewTemplatePack({
  repoRoot = repoRootDefault,
} = {}) {
  const handoff = await readJson(repoRoot, OWNER_HANDOFF_PATH);
  const validateEntries = collectValidateEntries(handoff);
  const groups = groupEntriesByReportPath(validateEntries);
  const templates = [];

  for (const group of groups) {
    templates.push(await templateForGroup(repoRoot, group));
  }

  const uniqueCommands = unique(validateEntries.map((entry) => entry.command));
  const privateInputTemplates = templates.filter(
    (template) => template.requiresPrivateInput,
  );

  return {
    version: "w4-02-owner-review-template-pack-20260520",
    project: handoff.project,
    releaseDate: handoff.releaseDate,
    taskId: "W4-02",
    status: "awaiting_redacted_owner_review_reports",
    policy: {
      templateOnly: true,
      rawEvidenceCommitted: false,
      generatedReportsAreNotEvidence: true,
      skeletonsMustFailIntakeValidation: true,
      redactedReviewOnly: true,
    },
    summary: {
      validateCommandCount: uniqueCommands.length,
      uniqueReportPathCount: templates.length,
      templateCount: templates.length,
      ownerCount: unique(templates.flatMap((template) => template.owners)).length,
      itemCount: unique(templates.flatMap((template) => template.itemIds)).length,
      skeletonBlockedTemplateCount: templates.filter(
        (template) => template.skeletonValidation?.canUpdateTarget === false,
      ).length,
      privateInputTemplateCount: privateInputTemplates.length,
      privateInputReportPaths: privateInputTemplates.map(
        (template) => template.reportPath,
      ),
    },
    templates,
    operatorWarnings: OPERATOR_WARNINGS,
    generatedFrom: [OWNER_HANDOFF_PATH],
  };
}

async function writePack(repoRoot, outputPath = PACK_PATH) {
  const pack = await buildW402OwnerReviewTemplatePack({ repoRoot });
  const absoluteOutputPath = path.join(repoRoot, outputPath);

  await mkdir(path.dirname(absoluteOutputPath), { recursive: true });
  await writeFile(absoluteOutputPath, `${JSON.stringify(pack, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : PACK_PATH;

  await writePack(repoRootDefault, outputPath);
}
