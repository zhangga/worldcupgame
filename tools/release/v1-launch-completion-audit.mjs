#!/usr/bin/env node

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRootDefault = path.resolve(path.dirname(__filename), "../..");

const AUDIT_PATH = "ops/release/v1-launch-completion-audit.json";
const RC_CHECKLIST_PATH = "ops/release/w4-02-rc-checklist.json";
const READINESS_SUMMARY_PATH = "ops/release/w4-02-readiness-summary.json";
const RELEASE_GUARD_PATH = "ops/release/w4-02-release-decision-guard.json";
const OWNER_HANDOFF_PATH = "ops/release/w4-02-owner-handoff.json";
const REVIEW_SNAPSHOT_PATH = "ops/release/w4-02-review-snapshot.json";
const REVIEW_WINDOW_CURRENTNESS_PATH =
  "ops/release/v1-launch-review-window-currentness.json";
const W0_READINESS_PATH = "ops/release/w0-external-readiness-snapshot.json";
const W0_EXTERNAL_CURRENTNESS_PATH =
  "ops/release/w0-external-readiness-currentness.json";
const W0_EXTERNAL_CLOSURE_READINESS_PATH =
  "ops/release/w0-external-closure-readiness.json";
const W0_EXTERNAL_REVIEW_DRAFT_PACK_PATH =
  "ops/release/v1-launch-w0-external-review-draft-pack.json";
const W0_EXTERNAL_SUBMISSION_INTEGRITY_PATH =
  "ops/release/v1-launch-w0-external-submission-integrity.json";
const OPS_CLOSURE_READINESS_PATH =
  "ops/release/v1-launch-ops-closure-readiness.json";
const OPS_REVIEW_DRAFT_PACK_PATH =
  "ops/release/v1-launch-ops-review-draft-pack.json";
const OPS_SUBMISSION_INTEGRITY_PATH =
  "ops/release/v1-launch-ops-submission-integrity.json";
const OPS_DECISION_DRAFT_PACK_PATH =
  "ops/release/v1-launch-ops-decision-draft-pack.json";
const OPS_DECISION_SUBMISSION_INTEGRITY_PATH =
  "ops/release/v1-launch-ops-decision-submission-integrity.json";
const SUBMISSION_READINESS_INDEX_PATH =
  "ops/release/v1-launch-submission-readiness-index.json";
const CLOSURE_READINESS_INDEX_PATH =
  "ops/release/v1-launch-closure-readiness-index.json";
const RELEASE_SAFETY_SCAN_PATH =
  "ops/release/v1-launch-release-safety-scan.json";
const BLOCKING_INPUT_REQUEST_FRESHNESS_PATH =
  "ops/release/v1-launch-blocking-input-request-pack-freshness.json";
const BLOCKING_INPUT_REQUEST_PACK_PATH =
  "ops/release/v1-launch-blocking-input-request-pack.json";
const OWNER_COMMAND_INTEGRITY_PATH =
  "ops/release/v1-launch-owner-command-integrity.json";
const GUI_SUBMISSION_INTEGRITY_PATH =
  "ops/release/v1-launch-gui-submission-integrity.json";
const M17_MAPPING_CONTRACT_PATH =
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json";
const M17_DRYRUN_GUARD_PATH =
  "ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json";
const LOCAL_PROGRESS_REQUIREMENT_IDS = [
  "wave1_gui_evidence",
  "ux_game_feel_review",
  "ops_m17_mapping_review",
];
const GUI_EVIDENCE_PREFLIGHT_COMMAND =
  "node tools/release/v1-launch-gui-evidence-preflight.mjs --print";
const GUI_SUBMISSION_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-gui-submission-integrity.mjs --print";
const GUI_POST_SUBMISSION_COMMANDS = new Set([
  "node tools/release/w1-core-flow-gui-evidence-index.test.mjs",
  "node tools/release/ux-game-feel-evidence-index.test.mjs",
]);
const W0_EXTERNAL_SUBMISSION_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-w0-external-submission-integrity.mjs --print";
const OPS_SUBMISSION_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-ops-submission-integrity.mjs --print";
const OPS_DECISION_SUBMISSION_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-ops-decision-submission-integrity.mjs --print";
const BLOCKING_INPUT_REQUEST_PACK_COMMAND =
  "node tools/release/v1-launch-blocking-input-request-pack.mjs --print";
const BLOCKING_INPUT_REQUEST_FRESHNESS_COMMAND =
  "node tools/release/v1-launch-blocking-input-request-pack-freshness.mjs --print";
const OWNER_COMMAND_INTEGRITY_COMMAND =
  "node tools/release/v1-launch-owner-command-integrity.mjs --print";
const GUI_EVIDENCE_PREFLIGHT_REQUIREMENT_IDS = new Set([
  "wave1_gui_evidence",
  "ux_game_feel_review",
]);
const GUI_EVIDENCE_COMMAND_SCOPE = {
  type: "coordinated_owner_group",
  owner: "E",
  scopeId: "e_owner_gui_evidence",
  requirementIds: ["wave1_gui_evidence", "ux_game_feel_review"],
  reason:
    "Wave 1 GUI and UX game-feel share the E owner capture/intake chain; GUI submission integrity must see both report/result pairs.",
};
const PRIVATE_INPUT_REQUIREMENT_IDS = ["ops_m17_mapping_review"];
const EXTERNAL_INPUT_REQUIREMENT_IDS = [
  "cloudbase_live_smoke",
  "data_source_live_sample",
];
const DEPENDENCY_WAITING_REQUIREMENT_IDS = [
  "required_platform_flows",
  "telemetry_live",
  "staging_load_test",
  "release_decision_guard",
];

function readJson(repoRoot, relativePath) {
  return JSON.parse(readFileSync(path.join(repoRoot, relativePath), "utf8"));
}

function readOptionalJson(repoRoot, relativePath) {
  const absolutePath = path.join(repoRoot, relativePath);

  if (!existsSync(absolutePath)) {
    return null;
  }

  return JSON.parse(readFileSync(absolutePath, "utf8"));
}

function reviewWindowStalenessFromSnapshot(reviewSnapshot) {
  const staleness = reviewSnapshot?.reviewWindowStaleness;

  if (!staleness) {
    return {
      sourcePath: REVIEW_SNAPSHOT_PATH,
      status: "review_window_staleness_missing",
      nextReviewElapsed: false,
      action: "rerun_review_snapshot",
      keepsNoGo: true,
    };
  }

  return {
    sourcePath: REVIEW_SNAPSHOT_PATH,
    checkedAt: staleness.checkedAt,
    nextReviewAt: staleness.nextReviewAt,
    status: staleness.status,
    nextReviewElapsed: staleness.nextReviewElapsed === true,
    recommendedNextReviewAt: staleness.recommendedNextReviewAt,
    action: staleness.action,
    keepsNoGo: staleness.keepsNoGo === true,
  };
}

function reviewWindowStalenessEvidence(reviewWindowStaleness) {
  if (!reviewWindowStaleness) {
    return [];
  }

  if (reviewWindowStaleness.nextReviewElapsed === true) {
    return [
      `review window elapsed; schedule next owner review at ${reviewWindowStaleness.recommendedNextReviewAt}; keepsNoGo=${reviewWindowStaleness.keepsNoGo}`,
    ];
  }

  return [
    `review window status=${reviewWindowStaleness.status}; nextReviewAt=${reviewWindowStaleness.nextReviewAt}; keepsNoGo=${reviewWindowStaleness.keepsNoGo}`,
  ];
}

function reviewWindowCurrentnessFromArtifact(currentness) {
  const summary = currentness?.summary || {};

  return {
    sourcePath: REVIEW_WINDOW_CURRENTNESS_PATH,
    status: currentness?.status || "missing",
    checkedAt: summary.checkedAt,
    priorRecommendedNextReviewAt: summary.priorRecommendedNextReviewAt,
    priorRecommendationElapsed: summary.priorRecommendationElapsed === true,
    recommendedNextReviewAt: summary.recommendedNextReviewAt,
    keepsNoGo: summary.keepsNoGo === true,
    stillNoGo: summary.stillNoGo === true,
  };
}

function reviewWindowCurrentnessEvidence(reviewWindowCurrentness) {
  if (!reviewWindowCurrentness) {
    return [];
  }

  return [
    `review window currentness status=${reviewWindowCurrentness.status}; checkedAt=${reviewWindowCurrentness.checkedAt}; recommendedNextReviewAt=${reviewWindowCurrentness.recommendedNextReviewAt}; keepsNoGo=${reviewWindowCurrentness.keepsNoGo}`,
  ];
}

function w0ExternalReadinessCurrentnessFromArtifact(currentness) {
  const summary = currentness?.summary || {};

  return {
    sourcePath: W0_EXTERNAL_CURRENTNESS_PATH,
    status: currentness?.status || "missing",
    checkedAt: currentness?.checkedAt || summary.checkedAt,
    persistedSnapshotReviewDate: summary.persistedSnapshotReviewDate,
    currentReviewDate: summary.currentReviewDate,
    ownerProbeStaleForCurrentReviewDate:
      summary.ownerProbeStaleForCurrentReviewDate === true,
    ownerProbeRequiredBeforeLiveCommands:
      summary.ownerProbeRequiredBeforeLiveCommands === true,
    missingEnvCount: (summary.missingEnv || []).length,
    missingInputKinds:
      (summary.missingEnv || []).length > 0
        ? ["provider credential env", "CloudBase environment id"]
        : [],
    canRunW0LiveCommands: summary.canRunW0LiveCommands === true,
    canCloseW0External: summary.canCloseW0External === true,
    stillNoGo: summary.stillNoGo === true,
  };
}

function w0ExternalReadinessCurrentnessEvidence(currentness) {
  if (!currentness) {
    return [];
  }

  return [
    `W0 external readiness currentness status=${currentness.status}; currentReviewDate=${currentness.currentReviewDate}; ownerProbeRequiredBeforeLiveCommands=${currentness.ownerProbeRequiredBeforeLiveCommands}; canRunW0LiveCommands=${currentness.canRunW0LiveCommands}; stillNoGo=${currentness.stillNoGo}`,
  ];
}

function releaseSafetyScanGuardFromReleaseGuard(guard) {
  const releaseSafetyScanGuard = guard.releaseSafetyScanGuard;

  if (!releaseSafetyScanGuard) {
    return {
      status: "missing",
      sourcePath: RELEASE_SAFETY_SCAN_PATH,
      violationCount: "unknown",
      stillNoGo: true,
      canSatisfyReleaseGuard: false,
      blockingReasons: [
        "releaseSafetyScanGuard missing from release decision guard",
      ],
    };
  }

  return {
    status: releaseSafetyScanGuard.status || "unknown",
    sourcePath: releaseSafetyScanGuard.sourcePath || RELEASE_SAFETY_SCAN_PATH,
    violationCount:
      typeof releaseSafetyScanGuard.violationCount === "number"
        ? releaseSafetyScanGuard.violationCount
        : "unknown",
    stillNoGo: releaseSafetyScanGuard.stillNoGo === true,
    canSatisfyReleaseGuard:
      releaseSafetyScanGuard.canSatisfyReleaseGuard === true,
    blockingReasons: releaseSafetyScanGuard.blockingReasons || [],
  };
}

function releaseSafetyScanGuardEvidence(releaseSafetyScanGuard) {
  if (!releaseSafetyScanGuard) {
    return [];
  }

  return uniqueStrings([
    `release artifact safety scan status=${releaseSafetyScanGuard.status}; violationCount=${releaseSafetyScanGuard.violationCount}; canSatisfyReleaseGuard=${releaseSafetyScanGuard.canSatisfyReleaseGuard}`,
    ...(releaseSafetyScanGuard.blockingReasons || []),
  ]);
}

function blockingInputRequestFreshnessGuardFromReleaseGuard(guard) {
  const freshnessGuard = guard.blockingInputRequestFreshnessGuard;

  if (!freshnessGuard) {
    return {
      status: "missing",
      sourcePath: BLOCKING_INPUT_REQUEST_FRESHNESS_PATH,
      requestCount: "unknown",
      blockingReasonCount: "unknown",
      noCredentialPrivateInputPolicyMatches: false,
      stillNoGo: true,
      canSatisfyReleaseGuard: false,
      blockingReasons: [
        "blockingInputRequestFreshnessGuard missing from release decision guard",
      ],
    };
  }

  return {
    status: freshnessGuard.status || "unknown",
    sourcePath:
      freshnessGuard.sourcePath || BLOCKING_INPUT_REQUEST_FRESHNESS_PATH,
    requestCount:
      typeof freshnessGuard.requestCount === "number"
        ? freshnessGuard.requestCount
        : "unknown",
    blockingReasonCount:
      typeof freshnessGuard.blockingReasonCount === "number"
        ? freshnessGuard.blockingReasonCount
        : "unknown",
    noCredentialPrivateInputPolicyMatches:
      freshnessGuard.noCredentialPrivateInputPolicyMatches === true,
    stillNoGo: freshnessGuard.stillNoGo === true,
    canSatisfyReleaseGuard:
      freshnessGuard.canSatisfyReleaseGuard === true,
    blockingReasons: freshnessGuard.blockingReasons || [],
  };
}

function blockingInputRequestFreshnessGuardEvidence(freshnessGuard) {
  if (!freshnessGuard) {
    return [];
  }

  return uniqueStrings([
    `blocking input request freshness status=${freshnessGuard.status}; blockingReasonCount=${freshnessGuard.blockingReasonCount}; noCredentialPrivateInputPolicyMatches=${freshnessGuard.noCredentialPrivateInputPolicyMatches}; canSatisfyReleaseGuard=${freshnessGuard.canSatisfyReleaseGuard}`,
    ...(freshnessGuard.blockingReasons || []),
  ]);
}

function ownerCommandIntegrityGuardFromReleaseGuard(guard) {
  const integrityGuard = guard.ownerCommandIntegrityGuard;

  if (!integrityGuard) {
    return {
      status: "missing",
      sourcePath: OWNER_COMMAND_INTEGRITY_PATH,
      commandCount: "unknown",
      scriptMissingCount: "unknown",
      unsafeCommandCount: "unknown",
      outputPathViolationCount: "unknown",
      validatePathViolationCount: "unknown",
      envAssignmentViolationCount: "unknown",
      stillNoGo: true,
      canSatisfyReleaseGuard: false,
      blockingReasons: [
        "ownerCommandIntegrityGuard missing from release decision guard",
      ],
    };
  }

  return {
    status: integrityGuard.status || "unknown",
    sourcePath: integrityGuard.sourcePath || OWNER_COMMAND_INTEGRITY_PATH,
    commandCount:
      typeof integrityGuard.commandCount === "number"
        ? integrityGuard.commandCount
        : "unknown",
    scriptMissingCount:
      typeof integrityGuard.scriptMissingCount === "number"
        ? integrityGuard.scriptMissingCount
        : "unknown",
    unsafeCommandCount:
      typeof integrityGuard.unsafeCommandCount === "number"
        ? integrityGuard.unsafeCommandCount
        : "unknown",
    outputPathViolationCount:
      typeof integrityGuard.outputPathViolationCount === "number"
        ? integrityGuard.outputPathViolationCount
        : "unknown",
    validatePathViolationCount:
      typeof integrityGuard.validatePathViolationCount === "number"
        ? integrityGuard.validatePathViolationCount
        : "unknown",
    envAssignmentViolationCount:
      typeof integrityGuard.envAssignmentViolationCount === "number"
        ? integrityGuard.envAssignmentViolationCount
        : "unknown",
    stillNoGo: integrityGuard.stillNoGo === true,
    canSatisfyReleaseGuard:
      integrityGuard.canSatisfyReleaseGuard === true,
    blockingReasons: integrityGuard.blockingReasons || [],
  };
}

function ownerCommandIntegrityGuardEvidence(integrityGuard) {
  if (!integrityGuard) {
    return [];
  }

  return uniqueStrings([
    `owner command integrity status=${integrityGuard.status}; commandCount=${integrityGuard.commandCount}; scriptMissingCount=${integrityGuard.scriptMissingCount}; unsafeCommandCount=${integrityGuard.unsafeCommandCount}; outputPathViolationCount=${integrityGuard.outputPathViolationCount}; validatePathViolationCount=${integrityGuard.validatePathViolationCount}; envAssignmentViolationCount=${integrityGuard.envAssignmentViolationCount}; canSatisfyReleaseGuard=${integrityGuard.canSatisfyReleaseGuard}; stillNoGo=${integrityGuard.stillNoGo}`,
    ...(integrityGuard.blockingReasons || []),
  ]);
}

function gateById(checklist, id) {
  return checklist.gates.find((gate) => gate.id === id);
}

function blockerById(summary, id) {
  return summary.productionBlockers.find((blocker) => blocker.id === id);
}

function evidenceIndexesByPath(summary) {
  return new Map((summary.evidenceIndexes || []).map((index) => [index.path, index]));
}

function uniqueStrings(items) {
  return [
    ...new Set(
      items.filter((item) => typeof item === "string" && item.length > 0),
    ),
  ];
}

function handoffItemsById(handoff) {
  return new Map(
    (handoff.owners || [])
      .flatMap((owner) => owner.items || [])
      .map((item) => [item.id, item]),
  );
}

function sanitizeAuditCommand(command) {
  return String(command)
    .replace(
      /^API_FOOTBALL_KEY=<redacted> FOOTBALL_DATA_TOKEN=<redacted> /,
      "",
    )
    .replace(/API_FOOTBALL_KEY|FOOTBALL_DATA_TOKEN/g, "provider credential env");
}

function commandsFromHandoff(items) {
  return uniqueStrings(
    items
      .flatMap((item) => item?.primaryCommands || item?.commands || [])
      .map(sanitizeAuditCommand),
  );
}

function downgradeCommandsFromHandoff(items) {
  return uniqueStrings(
    items
      .flatMap((item) => item?.downgradeCommands || [])
      .map(sanitizeAuditCommand),
  );
}

function commandsForRequirement(requirementId, handoffItems) {
  const commands = commandsFromHandoff(handoffItems);

  if (GUI_EVIDENCE_PREFLIGHT_REQUIREMENT_IDS.has(requirementId)) {
    const primaryCommands = commands.filter(
      (command) =>
        command !== GUI_EVIDENCE_PREFLIGHT_COMMAND &&
        command !== GUI_SUBMISSION_INTEGRITY_COMMAND &&
        !GUI_POST_SUBMISSION_COMMANDS.has(command),
    );
    const postSubmissionCommands = commands.filter((command) =>
      GUI_POST_SUBMISSION_COMMANDS.has(command),
    );

    return uniqueStrings([
      GUI_EVIDENCE_PREFLIGHT_COMMAND,
      ...primaryCommands,
      GUI_SUBMISSION_INTEGRITY_COMMAND,
      ...postSubmissionCommands,
    ]);
  }

  if (EXTERNAL_INPUT_REQUIREMENT_IDS.includes(requirementId)) {
    return uniqueStrings([...commands, W0_EXTERNAL_SUBMISSION_INTEGRITY_COMMAND]);
  }

  if (DEPENDENCY_WAITING_REQUIREMENT_IDS.includes(requirementId)) {
    return uniqueStrings([...commands, OPS_SUBMISSION_INTEGRITY_COMMAND]);
  }

  return commands;
}

function dependenciesForRequirement(requirementId, openRequirementIds = []) {
  if (requirementId === "required_platform_flows") {
    return ["cloudbase_live_smoke", "wave1_gui_evidence"];
  }

  if (requirementId === "telemetry_live") {
    return ["cloudbase_live_smoke"];
  }

  if (requirementId === "staging_load_test") {
    return ["cloudbase_live_smoke"];
  }

  if (requirementId === "release_decision_guard") {
    return uniqueStrings([
      "release_artifact_safety_scan",
      "blocking_input_request_freshness",
      "owner_command_integrity",
      ...openRequirementIds.filter((id) => id !== "release_decision_guard"),
    ]);
  }

  return [];
}

function withRequirementDependencies(requirements) {
  const openIds = requirements
    .filter((requirement) => requirement.status !== "pass")
    .map((requirement) => requirement.id);

  return requirements.map((requirement) => ({
    ...requirement,
    dependsOnRequirementIds: dependenciesForRequirement(requirement.id, openIds),
  }));
}

function outputRefsFromHandoff(items) {
  return uniqueStrings(items.flatMap((item) => item?.outputRefs || []));
}

function evidenceIndexSummariesForRefs(summary, refs) {
  const byPath = evidenceIndexesByPath(summary);

  return uniqueStrings(refs)
    .map((ref) => byPath.get(ref))
    .filter((index) => index && index.openItemCount > 0)
    .map(
      (index) =>
        `${index.path} remains ${index.status} with ${index.openItemCount} open items`,
    );
}

function guiSubmissionIntegrityEvidence(repoRoot, requirementId) {
  if (!existsSync(path.join(repoRoot, GUI_SUBMISSION_INTEGRITY_PATH))) {
    return [
      `${GUI_SUBMISSION_INTEGRITY_PATH} is missing; run GUI submission integrity before evidence-index writeback`,
    ];
  }

  const integrity = readJson(repoRoot, GUI_SUBMISSION_INTEGRITY_PATH);
  const submission = (integrity.submissions || []).find(
    (item) => item.requirementId === requirementId,
  );

  if (!submission) {
    return [
      `${GUI_SUBMISSION_INTEGRITY_PATH} has no submission row for ${requirementId}`,
    ];
  }

  return [
    `${GUI_SUBMISSION_INTEGRITY_PATH} remains ${integrity.status} for ${requirementId}; submissionStatus=${submission.status}; reportExists=${submission.reportExists}; resultExists=${submission.resultExists}; resultMatchesReport=${submission.resultMatchesReport}`,
  ];
}

function w0ExternalSubmissionIntegrityEvidence(repoRoot, requirementId) {
  if (!existsSync(path.join(repoRoot, W0_EXTERNAL_SUBMISSION_INTEGRITY_PATH))) {
    return [
      `${W0_EXTERNAL_SUBMISSION_INTEGRITY_PATH} is missing; run W0 external submission integrity before evidence-index writeback`,
    ];
  }

  const integrity = readJson(repoRoot, W0_EXTERNAL_SUBMISSION_INTEGRITY_PATH);
  const submissions = (integrity.submissions || []).filter(
    (item) => item.requirementId === requirementId,
  );

  if (submissions.length === 0) {
    return [
      `${W0_EXTERNAL_SUBMISSION_INTEGRITY_PATH} has no submission row for ${requirementId}`,
    ];
  }

  return submissions.map(
    (submission) =>
      `${W0_EXTERNAL_SUBMISSION_INTEGRITY_PATH} remains ${integrity.status} for ${requirementId}; draftId=${submission.draftId}; submissionStatus=${submission.status}; reportExists=${submission.reportExists}; resultExists=${submission.resultExists}; resultMatchesReport=${submission.resultMatchesReport}`,
  );
}

function opsSubmissionIntegrityEvidence(repoRoot, requirementId) {
  if (!existsSync(path.join(repoRoot, OPS_SUBMISSION_INTEGRITY_PATH))) {
    return [
      `${OPS_SUBMISSION_INTEGRITY_PATH} is missing; run OPS submission integrity before evidence-index writeback`,
    ];
  }

  const integrity = readJson(repoRoot, OPS_SUBMISSION_INTEGRITY_PATH);
  const submission = (integrity.submissions || []).find(
    (item) => item.requirementId === requirementId,
  );

  if (!submission) {
    return [
      `${OPS_SUBMISSION_INTEGRITY_PATH} has no submission row for ${requirementId}`,
    ];
  }

  return [
    `${OPS_SUBMISSION_INTEGRITY_PATH} remains ${integrity.status} for ${requirementId}; submissionStatus=${submission.status}; reportExists=${submission.reportExists}; resultExists=${submission.resultExists}; resultMatchesReport=${submission.resultMatchesReport}`,
  ];
}

function opsDecisionSubmissionIntegrityEvidence(repoRoot, requirementId) {
  if (!existsSync(path.join(repoRoot, OPS_DECISION_SUBMISSION_INTEGRITY_PATH))) {
    return [
      `${OPS_DECISION_SUBMISSION_INTEGRITY_PATH} is missing; run OPS decision submission integrity before closure/readiness or release decision review`,
    ];
  }

  const integrity = readJson(repoRoot, OPS_DECISION_SUBMISSION_INTEGRITY_PATH);
  const submission = (integrity.submissions || []).find(
    (item) => item.requirementId === requirementId,
  );

  if (!submission) {
    return [
      `${OPS_DECISION_SUBMISSION_INTEGRITY_PATH} has no submission row for ${requirementId}`,
    ];
  }

  return [
    `${OPS_DECISION_SUBMISSION_INTEGRITY_PATH} remains ${integrity.status} for ${requirementId}; submissionStatus=${submission.status}; reportExists=${submission.reportExists}; resultExists=${submission.resultExists}; resultMatchesReport=${submission.resultMatchesReport}`,
  ];
}

function statusForItems(items) {
  if (items.some((item) => item.status === "blocked")) {
    return "blocked";
  }

  if (items.some((item) => item.status === "needs_review")) {
    return "needs_review";
  }

  if (items.some((item) => item.status === "pass_local")) {
    return "pass_local";
  }

  return "pass";
}

function summarizeProductionBlocker({
  summary,
  handoffById,
  id,
  requirementId,
  description,
  extraSourceRefs = [],
  extraEvidence = [],
  nextCommandItems = null,
  commandScope = null,
}) {
  const blocker = blockerById(summary, id);
  const handoffItem = handoffById.get(id);
  const commandItems = nextCommandItems || [handoffItem];
  const sourceRefs = uniqueStrings([
    ...(blocker?.evidenceIndexes || []),
    ...outputRefsFromHandoff([handoffItem]),
    ...extraSourceRefs,
  ]);

  return {
    id: requirementId,
    sourceId: id,
    description,
    status: blocker?.status || "pass",
    owner: blocker?.owner || "",
    requiredForGoal: true,
    sourceRefs,
    evidence:
      blocker?.status === "pass"
        ? []
        : uniqueStrings([
            `${id} remains ${blocker?.status || "blocked"}; update ${
              blocker?.evidenceIndexes?.[0] || "release evidence index"
            } or record release-owner downgrade before go`,
            ...evidenceIndexSummariesForRefs(summary, sourceRefs),
            ...extraEvidence,
    ]),
    openItemIds: blocker?.status === "pass" ? [] : [id],
    nextCommands: commandsForRequirement(requirementId, commandItems),
    downgradeCommands: downgradeCommandsFromHandoff([handoffItem]),
    action: handoffItem?.action || "",
    degradation: blocker?.degradation || "",
    ...(commandScope ? { commandScope } : {}),
  };
}

function summarizeRequiredPlatformFlows(summary, handoffById, repoRoot) {
  const openFlows = summary.requiredPlatformFlowBlockers || [];
  const handoffItems = openFlows.map((flow) => handoffById.get(flow.id));
  const sourceRefs = uniqueStrings([
    "ops/release/w4-02-platform-evidence-index.json",
    ...openFlows.map((flow) => flow.evidenceIndex),
    ...outputRefsFromHandoff(handoffItems),
    OPS_CLOSURE_READINESS_PATH,
    OPS_REVIEW_DRAFT_PACK_PATH,
    OPS_SUBMISSION_INTEGRITY_PATH,
  ]);

  return {
    id: "required_platform_flows",
    description:
      "W4 required platform flows must have accepted live/WDT evidence or owner downgrade.",
    status: statusForItems(openFlows),
    owner: "release owner",
    requiredForGoal: true,
    sourceRefs,
    evidence: uniqueStrings([
      ...openFlows.map(
        (flow) =>
          `${flow.id} remains ${flow.status} via ${
            flow.remoteSwitch || "platform evidence"
          }; update ${
            flow.evidenceIndex || "ops/release/w4-02-platform-evidence-index.json"
          } or record release-owner downgrade before go`,
      ),
      ...evidenceIndexSummariesForRefs(summary, sourceRefs),
      ...opsSubmissionIntegrityEvidence(repoRoot, "required_platform_flows"),
    ]),
    openItemIds: openFlows.map((flow) => flow.id),
    nextCommands: commandsForRequirement("required_platform_flows", handoffItems),
    downgradeCommands: downgradeCommandsFromHandoff(handoffItems),
    action: "close_required_platform_flows_or_record_owner_downgrade",
    degradation:
      "Keep required platform flows disabled or no-go until missing evidence is accepted.",
  };
}

function summarizeRegression(checklist) {
  const regressionGate = gateById(checklist, "auto_regression");

  return {
    id: "mvp_regression",
    description: "Full local MVP regression must pass on the current launch baseline.",
    status: regressionGate?.status || "blocked",
    owner: regressionGate?.owner || "Codex",
    requiredForGoal: true,
    sourceRefs: [RC_CHECKLIST_PATH, "tools/test/mvp-regression.mjs"],
    evidence: regressionGate?.evidence || [],
    openItemIds: regressionGate?.status === "pass" ? [] : ["mvp_regression"],
    degradation: "Do not claim launch readiness while local regression is failing.",
  };
}

function sourceRefsFromEvidence(evidence = []) {
  return [
    RC_CHECKLIST_PATH,
    ...evidence
      .flatMap((item) => String(item).match(/[\w/-]+\.json/g) || [])
      .filter((item, index, all) => all.indexOf(item) === index),
  ];
}

function summarizeRcGate(checklist, gateId, requirementId, description) {
  const gate = gateById(checklist, gateId);
  const status = gate?.status || "blocked";

  return {
    id: requirementId,
    sourceId: gateId,
    description,
    status,
    owner: gate?.owner || "release owner",
    requiredForGoal: true,
    sourceRefs: sourceRefsFromEvidence(gate?.evidence || []),
    evidence: gate?.evidence || [],
    openItemIds: status === "pass" ? [] : [gateId],
    degradation: gate?.degradation || `Do not claim launch readiness while ${gateId} is not pass.`,
  };
}

function summarizeReleaseDayPolicy(checklist) {
  const policy = checklist.releaseDayPolicy || {};
  const blockedActions = policy.blockedActions || [];
  const allowedActions = policy.allowedActions || [];
  const requiredBlockedActions = [
    "new gameplay feature",
    "new payment or pass entry",
    "large UI rewrite",
    "unverified data source behavior change",
  ];
  const requiredAllowedActions = [
    "P0/P1 fix with owner approval",
    "feature flag rollback",
    "CloudBase config or data correction",
    "customer support and stability response",
  ];
  const missingPolicyItems = [
    ...(policy.noLargeFeatures === true ? [] : ["noLargeFeatures"]),
    ...requiredBlockedActions.filter((item) => !blockedActions.includes(item)),
    ...requiredAllowedActions.filter((item) => !allowedActions.includes(item)),
  ];

  return {
    id: "release_day_policy",
    description:
      "Launch day policy must block large features and payment/pass entries while allowing stability response only.",
    status: missingPolicyItems.length === 0 ? "pass" : "blocked",
    owner: "release owner",
    requiredForGoal: true,
    sourceRefs: [RC_CHECKLIST_PATH],
    evidence: [
      `date=${policy.date || "unknown"}`,
      `noLargeFeatures=${policy.noLargeFeatures === true}`,
      ...blockedActions.map((item) => `blocked:${item}`),
      ...allowedActions.map((item) => `allowed:${item}`),
    ],
    openItemIds: missingPolicyItems,
    degradation:
      "Do not ship launch-day changes outside P0/P1 fixes, feature-flag rollback, CloudBase corrections, support, and stability response.",
  };
}

function summarizeReleaseArtifactSafetyScan(repoRoot) {
  const absolutePath = path.join(repoRoot, RELEASE_SAFETY_SCAN_PATH);

  if (!existsSync(absolutePath)) {
    return {
      id: "release_artifact_safety_scan",
      description:
        "Generated release JSON artifacts must have no raw evidence paths, credentials, private identity data, official-event wording, or gambling wording.",
      status: "blocked",
      owner: "release owner",
      requiredForGoal: true,
      sourceRefs: [RELEASE_SAFETY_SCAN_PATH],
      evidence: ["release safety scan artifact is missing"],
      openItemIds: ["release_artifact_safety_scan"],
      nextCommands: [
        "node tools/release/v1-launch-release-safety-scan.mjs",
        "node tools/release/v1-launch-release-safety-scan.test.mjs",
      ],
      degradation:
        "Do not claim launch readiness until release artifacts pass the safety scan.",
    };
  }

  const scan = readJson(repoRoot, RELEASE_SAFETY_SCAN_PATH);
  const violationCount = scan.summary?.violationCount ?? scan.violations?.length ?? 0;
  const status =
    scan.status === "pass" &&
    violationCount === 0 &&
    scan.summary?.missingRequiredArtifactCount === 0
      ? "pass"
      : "blocked";

  return {
    id: "release_artifact_safety_scan",
    description:
      "Generated release JSON artifacts, launch-support JSON artifacts, source configuration JSON artifacts, committed Cocos profile JSON artifacts, Cocos asset JSON artifacts, client runtime TypeScript, CloudBase runtime JavaScript, shared package TypeScript, tool-support runtime MJS, poster preview HTML, release tooling runtime MJS, owner-facing Markdown docs, playtest reports, data-source live sample reports, raw evidence directories, and long-run harness state must have no raw evidence paths, credentials, private identity data, official-event wording, or gambling wording.",
    status,
    owner: "release owner",
    requiredForGoal: true,
    sourceRefs: [RELEASE_SAFETY_SCAN_PATH],
    evidence: [
      `status=${scan.status || "unknown"}`,
      `scannedArtifactCount=${scan.summary?.scannedArtifactCount ?? "unknown"}`,
      `violationCount=${violationCount}`,
      `rawEvidencePathMatches=${scan.summary?.rawEvidencePathMatches ?? "unknown"}`,
      `credentialLeakMatches=${scan.summary?.credentialLeakMatches ?? "unknown"}`,
      `privateIdentityMatches=${scan.summary?.privateIdentityMatches ?? "unknown"}`,
      `officialOrGamblingMatches=${
        scan.summary?.officialOrGamblingMatches ?? "unknown"
      }`,
      `rawEvidenceFileCount=${scan.summary?.rawEvidenceFileCount ?? "unknown"}`,
      `scannedLaunchSupportJsonArtifactCount=${
        scan.summary?.scannedLaunchSupportJsonArtifactCount ?? "unknown"
      }`,
      `launchSupportJsonViolationCount=${
        scan.summary?.launchSupportJsonViolationCount ?? "unknown"
      }`,
      `scannedSourceConfigJsonArtifactCount=${
        scan.summary?.scannedSourceConfigJsonArtifactCount ?? "unknown"
      }`,
      `sourceConfigJsonViolationCount=${
        scan.summary?.sourceConfigJsonViolationCount ?? "unknown"
      }`,
      `scannedCocosProfileJsonArtifactCount=${
        scan.summary?.scannedCocosProfileJsonArtifactCount ?? "unknown"
      }`,
      `cocosProfileJsonViolationCount=${
        scan.summary?.cocosProfileJsonViolationCount ?? "unknown"
      }`,
      `scannedCocosAssetJsonArtifactCount=${
        scan.summary?.scannedCocosAssetJsonArtifactCount ?? "unknown"
      }`,
      `cocosAssetJsonViolationCount=${
        scan.summary?.cocosAssetJsonViolationCount ?? "unknown"
      }`,
      `scannedClientRuntimeTypeScriptArtifactCount=${
        scan.summary?.scannedClientRuntimeTypeScriptArtifactCount ?? "unknown"
      }`,
      `clientRuntimeTypeScriptViolationCount=${
        scan.summary?.clientRuntimeTypeScriptViolationCount ?? "unknown"
      }`,
      `scannedCloudBaseRuntimeJavaScriptArtifactCount=${
        scan.summary?.scannedCloudBaseRuntimeJavaScriptArtifactCount ?? "unknown"
      }`,
      `cloudBaseRuntimeJavaScriptViolationCount=${
        scan.summary?.cloudBaseRuntimeJavaScriptViolationCount ?? "unknown"
      }`,
      `scannedSharedPackageTypeScriptArtifactCount=${
        scan.summary?.scannedSharedPackageTypeScriptArtifactCount ?? "unknown"
      }`,
      `sharedPackageTypeScriptViolationCount=${
        scan.summary?.sharedPackageTypeScriptViolationCount ?? "unknown"
      }`,
      `scannedToolSupportRuntimeMjsArtifactCount=${
        scan.summary?.scannedToolSupportRuntimeMjsArtifactCount ?? "unknown"
      }`,
      `toolSupportRuntimeMjsViolationCount=${
        scan.summary?.toolSupportRuntimeMjsViolationCount ?? "unknown"
      }`,
      `scannedPosterPreviewHtmlArtifactCount=${
        scan.summary?.scannedPosterPreviewHtmlArtifactCount ?? "unknown"
      }`,
      `posterPreviewHtmlViolationCount=${
        scan.summary?.posterPreviewHtmlViolationCount ?? "unknown"
      }`,
      `scannedReleaseToolingRuntimeMjsArtifactCount=${
        scan.summary?.scannedReleaseToolingRuntimeMjsArtifactCount ?? "unknown"
      }`,
      `releaseToolingRuntimeMjsViolationCount=${
        scan.summary?.releaseToolingRuntimeMjsViolationCount ?? "unknown"
      }`,
      `scannedMarkdownArtifactCount=${
        scan.summary?.scannedMarkdownArtifactCount ?? "unknown"
      }`,
      `markdownViolationCount=${
        scan.summary?.markdownViolationCount ?? "unknown"
      }`,
      `scannedReleaseMarkdownArtifactCount=${
        scan.summary?.scannedReleaseMarkdownArtifactCount ?? "unknown"
      }`,
      `docMarkdownViolationCount=${
        scan.summary?.docMarkdownViolationCount ?? "unknown"
      }`,
      `scannedHarnessArtifactCount=${
        scan.summary?.scannedHarnessArtifactCount ?? "unknown"
      }`,
      `harnessViolationCount=${scan.summary?.harnessViolationCount ?? "unknown"}`,
      `scannedDataSourceArtifactCount=${
        scan.summary?.scannedDataSourceArtifactCount ?? "unknown"
      }`,
      `dataSourceViolationCount=${
        scan.summary?.dataSourceViolationCount ?? "unknown"
      }`,
    ],
    openItemIds:
      status === "pass"
        ? []
        : [
            ...(scan.missingRequiredArtifacts || []),
            ...(scan.rawEvidenceFiles || []).map(
              (file) => file.path || file.artifactPath,
            ),
            ...(scan.violations || []).map(
              (violation) => `${violation.artifactPath}:${violation.type}`,
            ),
          ],
    nextCommands: scan.nextCommands || [
      "node tools/release/v1-launch-release-safety-scan.mjs",
      "node tools/release/v1-launch-release-safety-scan.test.mjs",
    ],
    degradation:
      "Do not claim launch readiness until release artifacts pass the safety scan.",
  };
}

function summarizeBlockingInputRequestFreshness(guard) {
  const freshnessGuard =
    blockingInputRequestFreshnessGuardFromReleaseGuard(guard);
  const status = freshnessGuard.canSatisfyReleaseGuard ? "pass" : "blocked";

  return {
    id: "blocking_input_request_freshness",
    description:
      "Blocking input request pack freshness must prove owner dispatch checkpoints agree before release decision can move toward go.",
    status,
    owner: "release owner",
    requiredForGoal: true,
    sourceRefs: [BLOCKING_INPUT_REQUEST_FRESHNESS_PATH, RELEASE_GUARD_PATH],
    evidence: blockingInputRequestFreshnessGuardEvidence(freshnessGuard),
    openItemIds:
      status === "pass"
        ? []
        : [
            "blocking_input_request_freshness",
            ...(freshnessGuard.blockingReasons || []),
          ],
    nextCommands: [
      BLOCKING_INPUT_REQUEST_FRESHNESS_COMMAND,
      "node tools/release/v1-launch-blocking-input-request-pack-freshness.test.mjs",
    ],
    degradation:
      "Do not claim launch readiness until blocking input request freshness is current and aligned across owner entrypoints.",
  };
}

function summarizeOwnerCommandIntegrity(repoRoot) {
  if (!existsSync(path.join(repoRoot, OWNER_COMMAND_INTEGRITY_PATH))) {
    return {
      id: "owner_command_integrity",
      description:
        "Owner-facing handoff, review, draft, readiness, evidence-index, blocking-input and completion-audit commands must point to safe scripts and approved output paths.",
      status: "blocked",
      owner: "release owner",
      requiredForGoal: true,
      sourceRefs: [OWNER_COMMAND_INTEGRITY_PATH],
      evidence: ["owner command integrity artifact is missing"],
      openItemIds: ["owner_command_integrity"],
      nextCommands: [
        "node tools/release/v1-launch-owner-command-integrity.mjs",
        "node tools/release/v1-launch-owner-command-integrity.test.mjs",
      ],
      degradation:
        "Do not claim launch readiness while owner command integrity has missing scripts, unsafe commands, invalid paths, or unsafe env assignments.",
    };
  }

  const integrity = readJson(repoRoot, OWNER_COMMAND_INTEGRITY_PATH);
  const summary = integrity.summary || {};
  const blockingCounts = [
    summary.scriptMissingCount,
    summary.unsafeCommandCount,
    summary.outputPathViolationCount,
    summary.validatePathViolationCount,
    summary.envAssignmentViolationCount,
  ].map((count) => (typeof count === "number" ? count : 1));
  const status =
    integrity.status === "pass" && blockingCounts.every((count) => count === 0)
      ? "pass"
      : "blocked";

  return {
    id: "owner_command_integrity",
    description:
      "Owner-facing handoff, review, draft, readiness, evidence-index, blocking-input and completion-audit commands must point to safe scripts and approved output paths.",
    status,
    owner: "release owner",
    requiredForGoal: true,
    sourceRefs: [OWNER_COMMAND_INTEGRITY_PATH],
    evidence: [
      `status=${integrity.status || "unknown"}`,
      `artifactCount=${summary.artifactCount ?? "unknown"}`,
      `commandCount=${summary.commandCount ?? "unknown"}`,
      `scriptMissingCount=${summary.scriptMissingCount ?? "unknown"}`,
      `unsafeCommandCount=${summary.unsafeCommandCount ?? "unknown"}`,
      `outputPathViolationCount=${summary.outputPathViolationCount ?? "unknown"}`,
      `validatePathViolationCount=${summary.validatePathViolationCount ?? "unknown"}`,
      `envAssignmentViolationCount=${
        summary.envAssignmentViolationCount ?? "unknown"
      }`,
      `stillNoGo=${summary.stillNoGo === true}`,
    ],
    openItemIds:
      status === "pass"
        ? []
        : [
            "owner_command_integrity",
            ...(integrity.violations || []).map(
              (violation) =>
                `${violation.sourcePath || OWNER_COMMAND_INTEGRITY_PATH}:${
                  violation.type || "violation"
                }`,
            ),
          ],
    nextCommands: [
      "node tools/release/v1-launch-owner-command-integrity.mjs",
      "node tools/release/v1-launch-owner-command-integrity.test.mjs",
    ],
    degradation:
      "Do not claim launch readiness while owner command integrity has missing scripts, unsafe commands, invalid paths, or unsafe env assignments.",
  };
}

function summarizeBlockingInputRequests(
  blockingInputRequestPack,
  reviewWindowCurrentness = null,
) {
  if (!blockingInputRequestPack) {
    return {
      sourcePath: BLOCKING_INPUT_REQUEST_PACK_PATH,
      owner: "release owner",
      status: "blocking_input_request_pack_missing",
      nextCommand: BLOCKING_INPUT_REQUEST_PACK_COMMAND,
      policy: {
        redactedRequestPackOnly: true,
        rawEvidenceCommitted: false,
        generatedReportsAreNotEvidence: true,
        doesNotCloseRequirements: true,
        safeForOwnerDispatch: false,
        noCredentialDoesNotMeanNoPrivateInput: true,
        stillNoGo: true,
      },
      summary: {
        requestCount: 0,
        ownerCount: 0,
        externalInputRequestCount: 0,
        manualEvidenceRequestCount: 0,
        privateInputRequestCount: 0,
        dependencyWaitingRequestCount: 0,
        releaseDecisionRequestCount: 0,
        readyWithoutPrivateInputRequestIds: [],
        privateInputRequiredRequestIds: [],
        blockedByExternalInputRequestIds: [],
        waitingOnDependencyRequestIds: [],
        allRequestsHaveOwnerDispatchCommand: false,
        allRequestsHaveRecordBoundary: false,
        allRequestsAreRedacted: true,
        noCredentialDoesNotMeanNoPrivateInput: true,
        stillNoGo: true,
      },
      ...(reviewWindowCurrentness ? { reviewWindowCurrentness } : {}),
    };
  }

  const summary = blockingInputRequestPack.summary || {};
  const policy = blockingInputRequestPack.policy || {};
  const releaseOwnerDowngradeGuard = (blockingInputRequestPack.requests || [])
    .find((request) => request.requestId === "release_decision_guard")
    ?.releaseOwnerDowngradeGuard;

  return {
    sourcePath: BLOCKING_INPUT_REQUEST_PACK_PATH,
    owner: "release owner",
    status: blockingInputRequestPack.status,
    nextCommand: BLOCKING_INPUT_REQUEST_PACK_COMMAND,
    policy: {
      redactedRequestPackOnly: policy.redactedRequestPackOnly === true,
      rawEvidenceCommitted: policy.rawEvidenceCommitted === true,
      generatedReportsAreNotEvidence:
        policy.generatedReportsAreNotEvidence === true,
      doesNotCloseRequirements: policy.doesNotCloseRequirements === true,
      safeForOwnerDispatch: policy.safeForOwnerDispatch === true,
      noCredentialDoesNotMeanNoPrivateInput:
        policy.noCredentialDoesNotMeanNoPrivateInput === true ||
        summary.noCredentialDoesNotMeanNoPrivateInput === true,
      stillNoGo: summary.stillNoGo === true,
    },
    summary: {
      requestCount: summary.requestCount,
      ownerCount: summary.ownerCount,
      externalInputRequestCount: summary.externalInputRequestCount,
      manualEvidenceRequestCount: summary.manualEvidenceRequestCount,
      privateInputRequestCount: summary.privateInputRequestCount,
      dependencyWaitingRequestCount: summary.dependencyWaitingRequestCount,
      releaseDecisionRequestCount: summary.releaseDecisionRequestCount,
      readyWithoutPrivateInputRequestIds:
        summary.readyWithoutPrivateInputRequestIds || [],
      privateInputRequiredRequestIds:
        summary.privateInputRequiredRequestIds || [],
      blockedByExternalInputRequestIds:
        summary.blockedByExternalInputRequestIds || [],
      waitingOnDependencyRequestIds:
        summary.waitingOnDependencyRequestIds || [],
      allRequestsHaveOwnerDispatchCommand:
        summary.allRequestsHaveOwnerDispatchCommand === true,
      allRequestsHaveRecordBoundary:
        summary.allRequestsHaveRecordBoundary === true,
      allRequestsAreRedacted: summary.allRequestsAreRedacted === true,
      noCredentialDoesNotMeanNoPrivateInput:
        summary.noCredentialDoesNotMeanNoPrivateInput === true ||
        policy.noCredentialDoesNotMeanNoPrivateInput === true,
      stillNoGo: summary.stillNoGo === true,
    },
    ...(reviewWindowCurrentness ? { reviewWindowCurrentness } : {}),
    ...(releaseOwnerDowngradeGuard ? { releaseOwnerDowngradeGuard } : {}),
  };
}

function aggregateReadinessCheckpointFromReviewSnapshot(
  reviewSnapshot,
  checkpointKey,
) {
  const checkpoint = reviewSnapshot?.[checkpointKey];

  if (!checkpoint) {
    return {
      sourcePath: REVIEW_SNAPSHOT_PATH,
      sourceCheckpointPath: "",
      owner: "release owner",
      status: "missing",
      nextCommand: "",
      policy: {
        doesNotCloseRequirements: true,
        canApplyAutomatically: false,
        stillNoGo: true,
      },
      summary: {},
      releasePreflightGuards: {
        stillNoGo: true,
        canApplyAutomatically: false,
      },
    };
  }

  return {
    sourcePath: REVIEW_SNAPSHOT_PATH,
    sourceCheckpointPath: checkpoint.sourcePath,
    owner: checkpoint.owner,
    status: checkpoint.status,
    nextCommand: checkpoint.nextCommand,
    policy: {
      doesNotCloseRequirements:
        checkpoint.policy?.doesNotCloseRequirements === true,
      canApplyAutomatically: checkpoint.policy?.canApplyAutomatically === true,
      stillNoGo: checkpoint.policy?.stillNoGo === true,
    },
    summary: checkpoint.summary || {},
    releasePreflightGuards: checkpoint.releasePreflightGuards || {},
  };
}

function summarizeOpsMapping(repoRoot, guard, handoffById, dryRunGuard) {
  const grayGuard = guard.grayExpansionGuard || {
    status: "no_go_to_full_gray",
    openItemIds: [],
    blockingReasons: [],
  };
  const handoffItem = handoffById.get("m17_mapping_review");
  const grayGuardReasons = grayGuard.blockingReasons || [];
  const includeRawDryRunReasons = !grayGuardReasons.some((reason) =>
    String(reason).includes("OPS-02 Dry Run readiness guard"),
  );
  const openItemIds = uniqueStrings([
    ...(grayGuard.openItemIds || []),
    ...(dryRunGuard.openBlockerIds || []),
  ]);
  const dryRunCommands = dryRunGuard.nextCommands || [];

  return {
    id: "ops_m17_mapping_review",
    description:
      "M17 mapping review and Dry Run readiness guard must be accepted before Dry Run or 100+ gray expansion.",
    status:
      grayGuard.status === "ready_for_gray_expansion_review" &&
      dryRunGuard.canExpand100Plus === true
        ? "pass"
        : "blocked",
    owner: "A",
    requiredForGoal: true,
    sourceRefs: uniqueStrings([
      RELEASE_GUARD_PATH,
      OPS_DECISION_DRAFT_PACK_PATH,
      OPS_DECISION_SUBMISSION_INTEGRITY_PATH,
      M17_MAPPING_CONTRACT_PATH,
      M17_DRYRUN_GUARD_PATH,
      ...outputRefsFromHandoff([handoffItem]),
    ]),
    evidence: uniqueStrings([
      ...grayGuardReasons,
      ...(includeRawDryRunReasons ? dryRunGuard.blockingReasons || [] : []),
      ...opsDecisionSubmissionIntegrityEvidence(repoRoot, "ops_m17_mapping_review"),
    ]),
    openItemIds,
    nextCommands: uniqueStrings([
      ...commandsFromHandoff([handoffItem]),
      ...dryRunCommands,
    ]),
    action:
      handoffItem?.action ||
      "close_mapping_review_then_execute_dryrun_before_full_gray",
    degradation:
      "Keep M17 Dry Run and 100+ gray expansion blocked until OPS-01 intake is accepted and OPS-02 metrics pass.",
  };
}

function summarizeReleaseGuard(
  repoRoot,
  guard,
  reviewWindowStaleness,
  reviewWindowCurrentness,
) {
  const evidenceIndexGuard = guard.evidenceIndexGuard || {
    status: "unknown",
    openIndexCount: 0,
    openItemCount: 0,
    openIndexPaths: [],
  };
  const releaseSafetyScanGuard = releaseSafetyScanGuardFromReleaseGuard(guard);
  const blockingInputRequestFreshnessGuard =
    blockingInputRequestFreshnessGuardFromReleaseGuard(guard);
  const ownerCommandIntegrityGuard =
    ownerCommandIntegrityGuardFromReleaseGuard(guard);
  const releaseOwnerDowngradeGuard = guard.releaseOwnerDowngradeGuard;
  const releaseOwnerDowngradeValidationEvidence = (
    releaseOwnerDowngradeGuard?.resultValidationReasons || []
  ).map((reason) => `release-owner downgrade guard: ${reason}`);

  return {
    id: "release_decision_guard",
    description:
      "Release decision guard must compute production go only after required items and production evidence indexes close.",
    status: guard.canEnterProductionRc === true ? "pass" : "blocked",
    owner: "release owner",
    requiredForGoal: true,
    sourceRefs: [
      RELEASE_GUARD_PATH,
      READINESS_SUMMARY_PATH,
      REVIEW_SNAPSHOT_PATH,
      REVIEW_WINDOW_CURRENTNESS_PATH,
      RELEASE_SAFETY_SCAN_PATH,
      BLOCKING_INPUT_REQUEST_FRESHNESS_PATH,
      OWNER_COMMAND_INTEGRITY_PATH,
      OPS_DECISION_DRAFT_PACK_PATH,
      OPS_DECISION_SUBMISSION_INTEGRITY_PATH,
    ],
    evidence: uniqueStrings([
      ...(guard.blockingReasons || []),
      ...releaseSafetyScanGuardEvidence(releaseSafetyScanGuard),
      ...blockingInputRequestFreshnessGuardEvidence(
        blockingInputRequestFreshnessGuard,
      ),
      ...ownerCommandIntegrityGuardEvidence(ownerCommandIntegrityGuard),
      ...releaseOwnerDowngradeValidationEvidence,
      ...reviewWindowStalenessEvidence(reviewWindowStaleness),
      ...reviewWindowCurrentnessEvidence(reviewWindowCurrentness),
      ...opsDecisionSubmissionIntegrityEvidence(
        repoRoot,
        "release_decision_guard",
      ),
    ]),
    openItemIds: uniqueStrings([
      ...(guard.requiredOpenItemIds || []),
      ...(evidenceIndexGuard.openIndexPaths || []),
    ]),
    canChangeToGo: guard.canChangeToGo === true,
    canEnterProductionRc: guard.canEnterProductionRc === true,
    statusMatchesComputed: guard.statusMatchesComputed === true,
    grayExpansionStatus: guard.grayExpansionGuard?.status || "unknown",
    evidenceIndexStatus: evidenceIndexGuard.status,
    evidenceIndexOpenCount: evidenceIndexGuard.openIndexCount,
    evidenceIndexOpenItemCount: evidenceIndexGuard.openItemCount,
    releaseSafetyScanGuard,
    blockingInputRequestFreshnessGuard,
    ownerCommandIntegrityGuard,
    ...(releaseOwnerDowngradeGuard ? { releaseOwnerDowngradeGuard } : {}),
    ...(reviewWindowStaleness ? { reviewWindowStaleness } : {}),
    ...(reviewWindowCurrentness ? { reviewWindowCurrentness } : {}),
    nextCommands: [
      "node tools/release/v1-launch-review-window-currentness.mjs --print",
      "node tools/release/v1-launch-release-safety-scan.mjs --print",
      BLOCKING_INPUT_REQUEST_FRESHNESS_COMMAND,
      OWNER_COMMAND_INTEGRITY_COMMAND,
      OPS_DECISION_SUBMISSION_INTEGRITY_COMMAND,
      "node tools/release/w4-02-release-decision-guard.mjs --print",
    ],
    degradation: "Keep releaseDecision no_go_to_production.",
  };
}

function summarizeUnresolvedP0(guard) {
  const invariant = guard.invariants.find(
    (item) => item.id === "unresolved_p0_zero_before_go",
  );

  return {
    id: "unresolved_p0_zero",
    description: "Unresolved P0 must be zero before launch or gray expansion.",
    status: invariant?.status || "blocked",
    owner: "release owner",
    requiredForGoal: true,
    sourceRefs: [RELEASE_GUARD_PATH],
    evidence: [`openItemCount=${invariant?.openItemCount ?? "unknown"}`],
    openItemIds: invariant?.openItemCount === 0 ? [] : ["unresolved_p0"],
    degradation: "Do not proceed while unresolved P0 count is non-zero.",
  };
}

function openRequirementIds(requirements, ids) {
  const openIds = new Set(
    requirements
      .filter((requirement) => requirement.status !== "pass")
      .map((requirement) => requirement.id),
  );

  return ids.filter((id) => openIds.has(id));
}

function summarizeNextLocalProgress({ requirements, canMarkGoalComplete }) {
  const noCredentialRequiredRequirementIds = openRequirementIds(
    requirements,
    LOCAL_PROGRESS_REQUIREMENT_IDS,
  );
  const privateInputRequiredRequirementIds = openRequirementIds(
    requirements,
    PRIVATE_INPUT_REQUIREMENT_IDS,
  );

  return {
    stillNoGo: canMarkGoalComplete !== true,
    noCredentialRequiredRequirementIds,
    readyWithoutPrivateInputRequirementIds:
      noCredentialRequiredRequirementIds.filter(
        (id) => !privateInputRequiredRequirementIds.includes(id),
      ),
    privateInputRequiredRequirementIds,
    externalInputBlockedRequirementIds: openRequirementIds(
      requirements,
      EXTERNAL_INPUT_REQUIREMENT_IDS,
    ),
    dependencyWaitingRequirementIds: openRequirementIds(
      requirements,
      DEPENDENCY_WAITING_REQUIREMENT_IDS,
    ),
    evidenceOnly: true,
    doesNotCloseRequirements: true,
    noCredentialDoesNotMeanNoPrivateInput: true,
  };
}

export function buildV1LaunchCompletionAudit({ repoRoot = repoRootDefault } = {}) {
  const checklist = readJson(repoRoot, RC_CHECKLIST_PATH);
  const summary = readJson(repoRoot, READINESS_SUMMARY_PATH);
  const guard = readJson(repoRoot, RELEASE_GUARD_PATH);
  const handoff = readJson(repoRoot, OWNER_HANDOFF_PATH);
  const reviewSnapshot = readJson(repoRoot, REVIEW_SNAPSHOT_PATH);
  const reviewWindowCurrentnessArtifact = readJson(
    repoRoot,
    REVIEW_WINDOW_CURRENTNESS_PATH,
  );
  const w0Readiness = readJson(repoRoot, W0_READINESS_PATH);
  const w0ExternalCurrentnessArtifact = readJson(
    repoRoot,
    W0_EXTERNAL_CURRENTNESS_PATH,
  );
  const blockingInputRequestPack = readOptionalJson(
    repoRoot,
    BLOCKING_INPUT_REQUEST_PACK_PATH,
  );
  const dryRunGuard = readJson(repoRoot, M17_DRYRUN_GUARD_PATH);
  const handoffById = handoffItemsById(handoff);
  const reviewWindowStaleness = reviewWindowStalenessFromSnapshot(reviewSnapshot);
  const reviewWindowCurrentness = reviewWindowCurrentnessFromArtifact(
    reviewWindowCurrentnessArtifact,
  );
  const w0ExternalReadinessCurrentness =
    w0ExternalReadinessCurrentnessFromArtifact(w0ExternalCurrentnessArtifact);
  const submissionReadiness = aggregateReadinessCheckpointFromReviewSnapshot(
    reviewSnapshot,
    "submissionReadiness",
  );
  const closureReadiness = aggregateReadinessCheckpointFromReviewSnapshot(
    reviewSnapshot,
    "closureReadiness",
  );

  const requirements = withRequirementDependencies([
    summarizeRegression(checklist),
    summarizeRcGate(
      checklist,
      "typecheck",
      "typecheck",
      "Shared and client TypeScript checks must pass on the current launch baseline.",
    ),
    summarizeRcGate(
      checklist,
      "build_matrix",
      "build_matrix",
      "Review, gray and production build matrix must be accepted with payment/pass disabled.",
    ),
    summarizeReleaseDayPolicy(checklist),
    summarizeReleaseArtifactSafetyScan(repoRoot),
    summarizeBlockingInputRequestFreshness(guard),
    summarizeOwnerCommandIntegrity(repoRoot),
    summarizeProductionBlocker({
      summary,
      handoffById,
      id: "cloudbase_live_smoke",
      requirementId: "cloudbase_live_smoke",
      description:
        "CloudBase dev/staging live smoke and index evidence must be accepted.",
      extraSourceRefs: [
        W0_EXTERNAL_CURRENTNESS_PATH,
        W0_EXTERNAL_CLOSURE_READINESS_PATH,
        W0_EXTERNAL_REVIEW_DRAFT_PACK_PATH,
        W0_EXTERNAL_SUBMISSION_INTEGRITY_PATH,
      ],
      extraEvidence: [
        ...w0ExternalReadinessCurrentnessEvidence(
          w0ExternalReadinessCurrentness,
        ),
        ...w0ExternalSubmissionIntegrityEvidence(
          repoRoot,
          "cloudbase_live_smoke",
        ),
      ],
    }),
    summarizeProductionBlocker({
      summary,
      handoffById,
      id: "data_source_live_sample",
      requirementId: "data_source_live_sample",
      description:
        "Real fixture provider samples or accepted manual-result fallback must be recorded.",
      extraSourceRefs: [
        W0_EXTERNAL_CURRENTNESS_PATH,
        W0_EXTERNAL_CLOSURE_READINESS_PATH,
        W0_EXTERNAL_REVIEW_DRAFT_PACK_PATH,
        W0_EXTERNAL_SUBMISSION_INTEGRITY_PATH,
      ],
      extraEvidence: [
        ...w0ExternalReadinessCurrentnessEvidence(
          w0ExternalReadinessCurrentness,
        ),
        ...w0ExternalSubmissionIntegrityEvidence(
          repoRoot,
          "data_source_live_sample",
        ),
      ],
    }),
    summarizeProductionBlocker({
      summary,
      handoffById,
      id: "cocos_wdt_manual",
      requirementId: "wave1_gui_evidence",
      description:
        "Fresh Cocos/WDT 720x1280 Wave 1 core-flow evidence must be accepted.",
      extraSourceRefs: [GUI_SUBMISSION_INTEGRITY_PATH],
      extraEvidence: guiSubmissionIntegrityEvidence(
        repoRoot,
        "wave1_gui_evidence",
      ),
      nextCommandItems: [
        handoffById.get("cocos_wdt_manual"),
        handoffById.get("ux_game_feel_review"),
      ],
      commandScope: GUI_EVIDENCE_COMMAND_SCOPE,
    }),
    summarizeProductionBlocker({
      summary,
      handoffById,
      id: "ux_game_feel_review",
      requirementId: "ux_game_feel_review",
      description:
        "UX Game-Feel Player Home review and Cocos information owner confirmation must be accepted.",
      extraSourceRefs: [GUI_SUBMISSION_INTEGRITY_PATH],
      extraEvidence: guiSubmissionIntegrityEvidence(
        repoRoot,
        "ux_game_feel_review",
      ),
      nextCommandItems: [
        handoffById.get("cocos_wdt_manual"),
        handoffById.get("ux_game_feel_review"),
      ],
      commandScope: GUI_EVIDENCE_COMMAND_SCOPE,
    }),
    summarizeRequiredPlatformFlows(summary, handoffById, repoRoot),
    summarizeProductionBlocker({
      summary,
      handoffById,
      id: "telemetry_live",
      requirementId: "telemetry_live",
      description:
        "Telemetry live persistence, privacy, retention, export and WDT evidence must be accepted.",
      extraSourceRefs: [
        OPS_CLOSURE_READINESS_PATH,
        OPS_REVIEW_DRAFT_PACK_PATH,
        OPS_SUBMISSION_INTEGRITY_PATH,
      ],
      extraEvidence: opsSubmissionIntegrityEvidence(repoRoot, "telemetry_live"),
    }),
    summarizeProductionBlocker({
      summary,
      handoffById,
      id: "staging_load_test",
      requirementId: "staging_load_test",
      description:
        "Staging load evidence must be accepted before claiming hot-match capacity.",
      extraSourceRefs: [
        OPS_CLOSURE_READINESS_PATH,
        OPS_REVIEW_DRAFT_PACK_PATH,
        OPS_SUBMISSION_INTEGRITY_PATH,
      ],
      extraEvidence: opsSubmissionIntegrityEvidence(repoRoot, "staging_load_test"),
    }),
    summarizeOpsMapping(repoRoot, guard, handoffById, dryRunGuard),
    summarizeReleaseGuard(
      repoRoot,
      guard,
      reviewWindowStaleness,
      reviewWindowCurrentness,
    ),
    summarizeUnresolvedP0(guard),
  ]);
  const blockingRequirements = requirements.filter(
    (requirement) => requirement.status !== "pass",
  );
  const canEnterProductionRc = guard.canEnterProductionRc === true;
  const canExpandFullGray =
    guard.grayExpansionGuard?.status === "ready_for_gray_expansion_review" &&
    dryRunGuard.canExpand100Plus === true;
  const canMarkGoalComplete =
    canEnterProductionRc &&
    canExpandFullGray &&
    blockingRequirements.length === 0;

  return {
    version: "v1-launch-completion-audit-20260520",
    project: checklist.project,
    releaseDate: checklist.releaseDate,
    generatedAt: "2026-05-20T01:00:00.000Z",
    status: canMarkGoalComplete ? "complete" : "not_complete",
    canMarkGoalComplete,
    canEnterProductionRc,
    canExpandFullGray,
    policy: {
      redactedAuditOnly: true,
      rawEvidenceCommitted: false,
      sourceOfTruth: RELEASE_GUARD_PATH,
    },
    reviewWindowStaleness,
    reviewWindowCurrentness,
    w0ExternalReadinessCurrentness,
    blockingInputRequests: summarizeBlockingInputRequests(
      blockingInputRequestPack,
      reviewWindowCurrentness,
    ),
    submissionReadiness,
    closureReadiness,
    blockingSummary: {
      productionRequiredOpenCount: guard.requiredOpenItemCount,
      productionEvidenceIndexOpenCount: guard.evidenceIndexGuard?.openIndexCount || 0,
      grayExpansionOpenCount: guard.grayExpansionGuard?.openItemIds?.length || 0,
      opsDryRunOpenCount: dryRunGuard.openBlockerIds?.length || 0,
      externalInputBlockerIds: (w0Readiness.blockedTasks || []).map((task) => task.id),
      evidenceIndexOpenCount: summary.evidenceIndexes.filter(
        (index) => index.openItemCount > 0,
      ).length,
    },
    requirements,
    blockingRequirementIds: blockingRequirements.map((requirement) => requirement.id),
    nextLocalProgress: summarizeNextLocalProgress({
      requirements,
      canMarkGoalComplete,
    }),
    nextRequiredActions: [
      "Provide dev/staging CloudBase environment and close W0-01 live evidence intake.",
      "Provide provider credentials and close W0-02 live sample intake.",
      "Collect fresh Cocos/WDT 720x1280 Wave 1 and UX game-feel owner evidence.",
      "Close W4 platform evidence for required live sharing and group flows.",
      "Accept OPS-01 M17 mapping review and close OPS-02 Dry Run readiness before 100+ gray expansion.",
    ],
    generatedFrom: [
      RC_CHECKLIST_PATH,
      READINESS_SUMMARY_PATH,
      RELEASE_GUARD_PATH,
      OWNER_HANDOFF_PATH,
      REVIEW_SNAPSHOT_PATH,
      REVIEW_WINDOW_CURRENTNESS_PATH,
      W0_READINESS_PATH,
      W0_EXTERNAL_CURRENTNESS_PATH,
      W0_EXTERNAL_CLOSURE_READINESS_PATH,
      W0_EXTERNAL_REVIEW_DRAFT_PACK_PATH,
      W0_EXTERNAL_SUBMISSION_INTEGRITY_PATH,
      OPS_CLOSURE_READINESS_PATH,
      OPS_REVIEW_DRAFT_PACK_PATH,
      OPS_SUBMISSION_INTEGRITY_PATH,
      OPS_DECISION_DRAFT_PACK_PATH,
      OPS_DECISION_SUBMISSION_INTEGRITY_PATH,
      SUBMISSION_READINESS_INDEX_PATH,
      CLOSURE_READINESS_INDEX_PATH,
      RELEASE_SAFETY_SCAN_PATH,
      BLOCKING_INPUT_REQUEST_PACK_PATH,
      OWNER_COMMAND_INTEGRITY_PATH,
      GUI_SUBMISSION_INTEGRITY_PATH,
      M17_MAPPING_CONTRACT_PATH,
      M17_DRYRUN_GUARD_PATH,
    ],
  };
}

export function filterV1LaunchCompletionAuditByRequirement(audit, requirementId) {
  const requirement =
    audit.requirements.find((candidate) => candidate.id === requirementId) || null;
  const scopedRequirements = requirement ? [requirement] : [];
  const scopedBlockingRequirementIds =
    requirement && requirement.status !== "pass" ? [requirement.id] : [];

  return {
    version: audit.version,
    project: audit.project,
    releaseDate: audit.releaseDate,
    generatedAt: audit.generatedAt,
    status: requirement ? "requirement_view" : "requirement_not_found",
    policy: {
      ...audit.policy,
      scopedRequirementOnly: true,
      doesNotCloseRequirements: true,
    },
    sourceAudit: {
      status: audit.status,
      canMarkGoalComplete: audit.canMarkGoalComplete,
      canEnterProductionRc: audit.canEnterProductionRc,
      canExpandFullGray: audit.canExpandFullGray,
      blockingRequirementCount: audit.blockingRequirementIds.length,
    },
    reviewWindowStaleness: audit.reviewWindowStaleness,
    reviewWindowCurrentness: audit.reviewWindowCurrentness,
    w0ExternalReadinessCurrentness: audit.w0ExternalReadinessCurrentness,
    requirement,
    blockingRequirementIds: scopedBlockingRequirementIds,
    nextLocalProgress: summarizeNextLocalProgress({
      requirements: scopedRequirements,
      canMarkGoalComplete: false,
    }),
    generatedFrom: [AUDIT_PATH],
  };
}

function parseArgs(argv) {
  const args = {
    output: AUDIT_PATH,
    print: false,
    requirement: "",
  };

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];

    if (value === "--output") {
      args.output = argv[index + 1] || AUDIT_PATH;
      index += 1;
    } else if (value === "--print") {
      args.print = true;
    } else if (value === "--requirement") {
      args.requirement = argv[index + 1] || "";
      index += 1;
    }
  }

  return args;
}

function writeAudit(repoRoot, outputPath = AUDIT_PATH) {
  const audit = buildV1LaunchCompletionAudit({ repoRoot });
  const absolutePath = path.join(repoRoot, outputPath);

  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, `${JSON.stringify(audit, null, 2)}\n`);

  return audit;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const audit = writeAudit(repoRootDefault, args.output);

  if (args.print) {
    const printable = args.requirement
      ? filterV1LaunchCompletionAuditByRequirement(audit, args.requirement)
      : audit;
    console.log(JSON.stringify(printable, null, 2));
  }
}
