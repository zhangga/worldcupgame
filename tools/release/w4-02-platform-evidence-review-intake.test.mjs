import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildW402PlatformEvidenceReviewIntakeContract,
  validateW402PlatformEvidenceReview,
} from "./w4-02-platform-evidence-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/w4-02-platform-evidence-review-intake-contract.json",
);

const requiredFlowIds = [
  "cocos_wdt_rc_flow",
  "poster_save_share",
  "group_code2session_decrypt",
  "pk_opponent_gui",
  "ad_complete_watch",
  "leaderboard_recalculate",
];

const remoteSwitchByFlow = {
  cocos_wdt_rc_flow: "buildMatrix.profile",
  poster_save_share: "poster.enabled",
  group_code2session_decrypt: "groupShare.enabled",
  pk_opponent_gui: "pk.enabled",
  ad_complete_watch: "ad.enabled",
  leaderboard_recalculate: "leaderboard.enabled",
};

function sourceTypeForEvidenceKey(evidenceKey) {
  if (evidenceKey.includes("staging") || evidenceKey.includes("recalculate")) {
    return "staging_live";
  }

  if (
    evidenceKey.includes("cloudbase") ||
    evidenceKey.includes("request_id") ||
    evidenceKey.includes("requestId")
  ) {
    return "cloudbase_live";
  }

  if (evidenceKey.includes("real_device")) {
    return "real_device";
  }

  if (evidenceKey.includes("owner_conclusion")) {
    return "owner_signoff";
  }

  return "wdt";
}

function evidenceRefsForFlow(flow) {
  return flow.requiredEvidenceKeys.map((evidenceKey) => ({
    id: `W4-02-PLATFORM-${flow.targetId}-${evidenceKey}`,
    evidenceKey,
    sourceType: sourceTypeForEvidenceKey(evidenceKey),
    ref: `external-private://w4-02-platform/${flow.targetId}/${evidenceKey}`,
    viewport: evidenceKey.includes("wdt") || evidenceKey.includes("cocos")
      ? "720x1280"
      : undefined,
    result: "accepted",
    rawEvidenceCommitted: false,
  }));
}

function makeAcceptedReview(contract) {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    reviewedAt: "2026-05-19T16:30:00.000Z",
    rawEvidenceCommitted: false,
    flows: contract.indexTargets.map((flow) => ({
      flowId: flow.targetId,
      remoteSwitch: remoteSwitchByFlow[flow.targetId],
      remoteSwitchFallbackVerified: true,
      evidenceRefs: evidenceRefsForFlow(flow),
      ownerConclusion: "accepted",
      rawEvidenceCommitted: false,
    })),
  };
}

async function main() {
  const contract = await buildW402PlatformEvidenceReviewIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(
    contract.version,
    "w4-02-platform-evidence-review-intake-contract-20260519",
  );
  assert.equal(contract.status, "awaiting_platform_evidence_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.equal(contract.taskId, "W4-02");
  assert.deepEqual(contract.requiredFlowIds, requiredFlowIds);
  assert.equal(contract.requiredProductionFlowIds.includes("poster_save_share"), true);
  assert.equal(contract.requiredProductionFlowIds.includes("group_code2session_decrypt"), true);
  assert.equal(contract.remoteSwitches.includes("groupShare.enabled"), true);
  assert.equal(contract.remoteSwitches.includes("leaderboard.enabled"), true);
  assert.equal(contract.indexTargets.length, requiredFlowIds.length);
  assert.equal(
    contract.releaseGateRefs.evidenceIndexPath,
    "ops/release/w4-02-platform-evidence-index.json",
  );
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);

  for (const flowId of requiredFlowIds) {
    const target = contract.indexTargets.find((flow) => flow.targetId === flowId);

    assert.ok(target, `missing index target: ${flowId}`);
    assert.equal(target.requiredEvidenceKeys.length > 0, true);
    assert.equal(
      target.requiredEvidenceKeys.some((key) => key.includes("owner_conclusion")),
      true,
      `${flowId} should require an owner conclusion evidence key`,
    );
    assert.equal(
      target.outputRefs.includes(
        "ops/release/w4-02-platform-evidence-review-intake-result.json",
      ),
      true,
      `${flowId} should cite the real platform review intake result`,
    );
  }

  const accepted = validateW402PlatformEvidenceReview({
    review: makeAcceptedReview(contract),
    reviewPath: "ops/release/w4-02-platform-evidence-review-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_owner_review");
  assert.equal(accepted.canUpdateEvidenceIndex, true);
  assert.equal(accepted.canClosePlatformEvidenceGate, true);
  assert.equal(accepted.canCloseRequiredProductionFlows, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(
    accepted.indexUpdates.map((item) => [item.targetId, item.status]),
    requiredFlowIds.map((flowId) => [flowId, "candidate_evidence_ready"]),
  );

  const templateOnly = makeAcceptedReview(contract);
  templateOnly.status = "draft_template_not_evidence";
  templateOnly.templateOnly = true;

  const templateBlocked = validateW402PlatformEvidenceReview({
    review: templateOnly,
    reviewPath: "ops/release/w4-02-platform-evidence-review-intake-report.json",
    contract,
  });

  assert.equal(templateBlocked.status, "blocked_unsafe_review_record");
  assert.equal(templateBlocked.canUpdateEvidenceIndex, false);
  assert.equal(templateBlocked.canClosePlatformEvidenceGate, false);
  assert.equal(templateBlocked.canCloseRequiredProductionFlows, false);
  assert.ok(
    templateBlocked.blockingReasons.includes(
      "review is a template skeleton, not platform evidence",
    ),
  );
  assert.equal(
    templateBlocked.indexUpdates.every((item) => item.status === "blocked"),
    true,
  );

  const placeholderOnly = makeAcceptedReview(contract);
  placeholderOnly.flows[0].notes = "<redacted owner conclusion>";

  const placeholderBlocked = validateW402PlatformEvidenceReview({
    review: placeholderOnly,
    reviewPath: "ops/release/w4-02-platform-evidence-review-intake-report.json",
    contract,
  });

  assert.equal(placeholderBlocked.status, "blocked_unsafe_review_record");
  assert.equal(placeholderBlocked.canUpdateEvidenceIndex, false);
  assert.equal(placeholderBlocked.canClosePlatformEvidenceGate, false);
  assert.equal(placeholderBlocked.canCloseRequiredProductionFlows, false);
  assert.ok(
    placeholderBlocked.blockingReasons.includes(
      "review contains unresolved template placeholders",
    ),
  );
  assert.equal(
    placeholderBlocked.indexUpdates.every((item) => item.status === "blocked"),
    true,
  );

  const tempDir = await mkdtemp(path.join(tmpdir(), "w4-platform-review-intake-"));
  const reviewPath = path.join(
    tempDir,
    "w4-02-platform-evidence-review-intake-report.json",
  );
  const resultPath = path.join(
    tempDir,
    "w4-02-platform-evidence-review-intake-result.json",
  );
  await writeFile(reviewPath, `${JSON.stringify(makeAcceptedReview(contract), null, 2)}\n`);
  execFileSync(process.execPath, [
    "tools/release/w4-02-platform-evidence-review-intake.mjs",
    "--validate",
    reviewPath,
    "--output",
    resultPath,
  ], {
    cwd: repoRoot,
    stdio: "pipe",
  });
  const cliResult = JSON.parse(await readFile(resultPath, "utf8"));
  assert.equal(
    cliResult.version,
    "w4-02-platform-evidence-review-intake-result-20260519",
  );
  assert.equal(cliResult.status, "accepted_for_owner_review");
  assert.equal(cliResult.canUpdateEvidenceIndex, true);
  assert.equal(cliResult.canClosePlatformEvidenceGate, true);
  assert.equal(cliResult.canCloseRequiredProductionFlows, true);
  assert.equal(cliResult.reviewPath, reviewPath);

  const partialReview = makeAcceptedReview(contract);
  const posterFlow = partialReview.flows.find(
    (flow) => flow.flowId === "poster_save_share",
  );
  posterFlow.evidenceRefs = posterFlow.evidenceRefs.filter(
    (evidence) => evidence.evidenceKey !== "wdt_share_payload_result",
  );
  posterFlow.ownerConclusion = "needs_review";

  const partial = validateW402PlatformEvidenceReview({
    review: partialReview,
    reviewPath: "ops/release/w4-02-platform-evidence-review-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_owner_review");
  assert.equal(partial.canUpdateEvidenceIndex, true);
  assert.equal(partial.canClosePlatformEvidenceGate, false);
  assert.equal(partial.canCloseRequiredProductionFlows, false);
  assert.ok(partial.blockingReasons.includes("missing evidence: wdt_share_payload_result"));
  assert.ok(
    partial.blockingReasons.includes(
      "flow poster_save_share owner conclusion is not accepted",
    ),
  );
  assert.equal(
    partial.indexUpdates.find((item) => item.targetId === "poster_save_share").status,
    "candidate_partial_evidence_ready",
  );

  const fallbackMissing = makeAcceptedReview(contract);
  fallbackMissing.flows.find(
    (flow) => flow.flowId === "group_code2session_decrypt",
  ).remoteSwitchFallbackVerified = false;

  const fallbackBlocked = validateW402PlatformEvidenceReview({
    review: fallbackMissing,
    reviewPath: "ops/release/w4-02-platform-evidence-review-intake-report.json",
    contract,
  });

  assert.equal(fallbackBlocked.canClosePlatformEvidenceGate, false);
  assert.equal(fallbackBlocked.canCloseRequiredProductionFlows, false);
  assert.ok(
    fallbackBlocked.blockingReasons.includes(
      "flow group_code2session_decrypt remote fallback verification is missing",
    ),
  );

  const unsafe = makeAcceptedReview(contract);
  unsafe.flows[0].evidenceRefs[0].ref =
    "ops/playtest/m15-gui-qa/evidence/platform-raw.png";
  unsafe.flows[2].notes = "session key and encryptedData are present here";

  const rejected = validateW402PlatformEvidenceReview({
    review: unsafe,
    reviewPath: "ops/release/w4-02-platform-evidence-review-intake-report.json",
    contract,
  });

  assert.equal(rejected.status, "blocked_unsafe_review_record");
  assert.equal(rejected.canUpdateEvidenceIndex, false);
  assert.equal(rejected.canClosePlatformEvidenceGate, false);
  assert.equal(rejected.canCloseRequiredProductionFlows, false);
  assert.ok(
    rejected.blockingReasons.includes(
      "review contains raw platform payload or sensitive content",
    ),
  );

  const wrongViewport = makeAcceptedReview(contract);
  wrongViewport.flows
    .find((flow) => flow.flowId === "cocos_wdt_rc_flow")
    .evidenceRefs.find((evidence) => evidence.evidenceKey.includes("cocos")).viewport =
    "750x1334";

  const blockedViewport = validateW402PlatformEvidenceReview({
    review: wrongViewport,
    reviewPath: "ops/release/w4-02-platform-evidence-review-intake-report.json",
    contract,
  });

  assert.equal(blockedViewport.canUpdateEvidenceIndex, true);
  assert.equal(blockedViewport.canClosePlatformEvidenceGate, false);
  assert.ok(
    blockedViewport.blockingReasons.some((reason) =>
      reason.includes("viewport is not 720x1280"),
    ),
  );

  const serializedContract = JSON.stringify(contract);
  assert.match(serializedContract, /group_code2session_decrypt/);
  assert.doesNotMatch(serializedContract, /sid=|ops\/playtest\/.*\/evidence\//i);
  assert.doesNotMatch(
    serializedContract,
    /API_KEY|SECRET|TOKEN|session_key|session key|openid|unionid|encryptedData|openGId|1[3-9]\d{9}/i,
  );
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i);
}

await main();
