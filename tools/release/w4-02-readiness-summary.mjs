#!/usr/bin/env node

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const SUMMARY_PATH = "ops/release/w4-02-readiness-summary.json";
const RC_CHECKLIST_PATH = "ops/release/w4-02-rc-checklist.json";
const PLATFORM_INDEX_PATH = "ops/release/w4-02-platform-evidence-index.json";
const M17_MAPPING_REVIEW_CONTRACT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json";
const EVIDENCE_INDEX_PATHS = [
  "ops/release/w0-01-cloudbase-live-evidence-index.json",
  "ops/release/w0-02-data-source-live-evidence-index.json",
  "ops/release/w1-core-flow-gui-evidence-index.json",
  "ops/release/ux-game-feel-evidence-index.json",
  "ops/release/w2-03-pk-gui-evidence-index.json",
  "ops/release/w3-02-telemetry-live-evidence-index.json",
  "ops/release/w3-04-staging-load-evidence-index.json",
  PLATFORM_INDEX_PATH,
];

function readJson(repoRoot, relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

function countByStatus(gates) {
  return gates.reduce(
    (counts, gate) => {
      counts.total += 1;
      counts[gate.status] = (counts[gate.status] || 0) + 1;
      return counts;
    },
    {
      total: 0,
      pass: 0,
      pass_local: 0,
      blocked: 0,
      needs_review: 0,
    },
  );
}

function extractEvidenceIndexPaths(gate) {
  const serializedEvidence = JSON.stringify(gate.evidence || []);
  return [...serializedEvidence.matchAll(/ops\/release\/[\w.-]+\.json/g)]
    .map((match) => match[0])
    .filter((item, index, all) => all.indexOf(item) === index)
    .sort();
}

function summarizeProductionBlocker(gate) {
  return {
    id: gate.id,
    name: gate.name,
    status: gate.status,
    owner: gate.owner,
    requiredForProduction: gate.requiredForProduction === true,
    evidenceIndexes: extractEvidenceIndexPaths(gate),
    degradation: gate.degradation || "",
  };
}

function summarizeGrayOnlySwitch(flow) {
  return {
    id: flow.id,
    name: flow.name,
    status: flow.status,
    owner: flow.owner,
    requiredForProduction: flow.requiredForProduction === true,
    remoteSwitch: flow.remoteSwitch,
    missingEvidenceCount: Array.isArray(flow.missingEvidence)
      ? flow.missingEvidence.length
      : 0,
    degradation: flow.degradation || "",
  };
}

function summarizeRequiredPlatformFlowBlocker(flow) {
  return {
    id: flow.id,
    name: flow.name,
    status: flow.status,
    owner: flow.owner,
    requiredForProduction: flow.requiredForProduction === true,
    remoteSwitch: flow.remoteSwitch,
    missingEvidenceCount: Array.isArray(flow.missingEvidence)
      ? flow.missingEvidence.length
      : 0,
    evidenceIndex: PLATFORM_INDEX_PATH,
    degradation: flow.degradation || "",
  };
}

function openItemsForIndex(index) {
  const gate = index.releaseGate;

  if (gate) {
    return [
      ...(gate.blockingFlowIds || []),
      ...(gate.blockingSurfaceIds || []),
      ...(gate.blockingConfigIds || []),
    ];
  }

  if (Array.isArray(index.flows)) {
    return index.flows
      .filter((flow) => flow.status !== "pass")
      .map((flow) => flow.id);
  }

  if (Array.isArray(index.liveRequirements)) {
    return index.liveRequirements
      .filter((requirement) => requirement.status !== "pass")
      .map((requirement) => requirement.id);
  }

  return [];
}

function indexBlocksProduction(index, openItems) {
  if (index.releaseGate) {
    return index.releaseGate.blocksProduction === true;
  }

  if (Array.isArray(index.flows)) {
    return index.flows.some(
      (flow) => flow.requiredForProduction === true && flow.status !== "pass",
    );
  }

  return openItems.length > 0 && String(index.status || "").includes("blocked");
}

function productionStatusForIndex(index, openItems) {
  if (index.releaseGate?.productionStatus) {
    return index.releaseGate.productionStatus;
  }

  if (Array.isArray(index.flows)) {
    const requiredOpenFlows = index.flows.filter(
      (flow) => flow.requiredForProduction === true && flow.status !== "pass",
    );

    if (requiredOpenFlows.some((flow) => flow.status === "blocked")) {
      return "blocked";
    }

    if (requiredOpenFlows.length > 0 || openItems.length > 0) {
      return "needs_review";
    }

    return "pass";
  }

  if (String(index.status || "").includes("blocked")) {
    return "blocked";
  }

  if (openItems.length > 0) {
    return "needs_review";
  }

  return "pass";
}

function summarizeEvidenceIndex(repoRoot, relativePath) {
  const index = readJson(repoRoot, relativePath);
  const openItems = openItemsForIndex(index);
  const summary = {
    path: relativePath,
    version: index.version,
    status: index.status || productionStatusForIndex(index, openItems),
    productionStatus: productionStatusForIndex(index, openItems),
    blocksProduction: indexBlocksProduction(index, openItems),
    openItemCount: openItems.length,
    openItems,
  };

  if (index.releaseGate?.remoteSwitch) {
    summary.remoteSwitch = index.releaseGate.remoteSwitch;
  }

  return summary;
}

function summarizeOpenP1(risk) {
  const outputRefs = risk.resolutionPlaybook?.outputRefs || [];

  return {
    id: risk.id,
    source: risk.source,
    title: risk.title,
    owner: risk.owner,
    dueAt: risk.dueAt,
    outputRefs,
    degradation: risk.degradation || "",
  };
}

function summarizeParallelOpsReview(risk) {
  const sourceRefs = [
    ...(risk.resolutionPlaybook?.outputRefs || []),
    M17_MAPPING_REVIEW_CONTRACT_PATH,
  ].filter((item, index, all) => all.indexOf(item) === index);

  return {
    id: "m17_mapping_review",
    sourceRiskId: risk.id,
    name: risk.title,
    status: "blocked",
    owner: risk.owner,
    requiredForProduction: false,
    action: "close_before_dryrun_or_keep_gray_blocked",
    sourceRefs,
    degradation: risk.degradation || "",
  };
}

export function buildReadinessSummary({ repoRoot = repoRootDefault } = {}) {
  const checklist = readJson(repoRoot, RC_CHECKLIST_PATH);
  const platformIndex = readJson(repoRoot, PLATFORM_INDEX_PATH);
  const productionBlockers = checklist.gates
    .filter((gate) => gate.requiredForProduction === true && gate.status !== "pass")
    .map(summarizeProductionBlocker);
  const requiredPlatformFlowBlockers = platformIndex.flows
    .filter((flow) => flow.requiredForProduction === true && flow.status !== "pass")
    .map(summarizeRequiredPlatformFlowBlocker);
  const grayOnlySwitches = platformIndex.flows
    .filter((flow) => flow.requiredForProduction === false && flow.status !== "pass")
    .map(summarizeGrayOnlySwitch);
  const openP1 = checklist.riskLedger.openP1.map(summarizeOpenP1);
  const parallelOpsReviewQueue = checklist.riskLedger.openP1
    .filter((risk) => risk.id === "RC-P1-005" && risk.source === "M17")
    .map(summarizeParallelOpsReview);

  return {
    version: "w4-02-readiness-summary-20260520",
    project: checklist.project,
    releaseDate: checklist.releaseDate,
    updatedAt: "2026-05-20T09:00:00+08:00",
    policy: {
      redactedSummaryOnly: true,
      rawEvidenceCommitted: false,
      sourceOfTruth: RC_CHECKLIST_PATH,
    },
    releaseDecision: {
      status: checklist.releaseDecision.status,
      reason: checklist.releaseDecision.reason,
      lastScheduledReviewAt: checklist.releaseDecision.lastScheduledReviewAt,
      nextReviewAt: checklist.releaseDecision.nextReviewAt,
      rolloverStatus: checklist.releaseDecision.rolloverStatus,
      source: RC_CHECKLIST_PATH,
    },
    gateCounts: countByStatus(checklist.gates),
    productionBlockers,
    requiredPlatformFlowBlockers,
    grayOnlySwitches,
    evidenceIndexes: EVIDENCE_INDEX_PATHS.map((relativePath) =>
      summarizeEvidenceIndex(repoRoot, relativePath),
    ),
    openP1,
    nextReviewQueue: [
      ...productionBlockers.map((blocker) => ({
        id: blocker.id,
        status: blocker.status,
        owner: blocker.owner,
        requiredForProduction: true,
        action: "close_before_production_or_record_owner_downgrade",
      })),
      ...requiredPlatformFlowBlockers.map((flow) => ({
        id: flow.id,
        status: flow.status,
        owner: flow.owner,
        requiredForProduction: true,
        remoteSwitch: flow.remoteSwitch,
        action: "close_required_platform_flow_or_record_owner_downgrade",
      })),
      ...grayOnlySwitches.map((item) => ({
        id: item.id,
        status: item.status,
        owner: item.owner,
        requiredForProduction: false,
        remoteSwitch: item.remoteSwitch,
        action: "close_for_full_feature_or_keep_remote_disabled_gray_only",
      })),
    ],
    parallelOpsReviewQueue,
    generatedFrom: [RC_CHECKLIST_PATH, ...EVIDENCE_INDEX_PATHS],
  };
}

function writeSummary(repoRoot, outputPath = SUMMARY_PATH) {
  const summary = buildReadinessSummary({ repoRoot });
  const absolutePath = path.join(repoRoot, outputPath);

  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, `${JSON.stringify(summary, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputFlagIndex = process.argv.indexOf("--output");
  const outputPath =
    outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1] : SUMMARY_PATH;

  writeSummary(repoRootDefault, outputPath);
}
