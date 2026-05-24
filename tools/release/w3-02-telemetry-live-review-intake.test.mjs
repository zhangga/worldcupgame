import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildW302TelemetryLiveReviewIntakeContract,
  validateW302TelemetryLiveReview,
} from "./w3-02-telemetry-live-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/release/w3-02-telemetry-live-review-intake-contract.json",
);

const requiredRequirementIds = [
  "cloudbase_telemetry_persistence",
  "telemetry_ttl_retention",
  "telemetry_export_permission",
  "wdt_runtime_visibility",
  "privacy_redaction_live_sample",
];

function sourceTypeForEvidenceKey(evidenceKey) {
  if (evidenceKey.includes("wdt")) {
    return "wdt";
  }

  if (
    evidenceKey.includes("owner") ||
    evidenceKey.includes("signoff") ||
    evidenceKey.includes("retention") ||
    evidenceKey.includes("ttl") ||
    evidenceKey.includes("export")
  ) {
    return "owner_signoff";
  }

  return "cloudbase_live";
}

function evidenceRefsForRequirement(requirement) {
  return requirement.requiredEvidenceKeys.map((evidenceKey) => ({
    id: `W3-02-TEL-${requirement.targetId}-${evidenceKey}`,
    evidenceKey,
    sourceType: sourceTypeForEvidenceKey(evidenceKey),
    ref: `external-private://w3-02-telemetry/${requirement.targetId}/${evidenceKey}`,
    viewport: evidenceKey.includes("wdt") ? "720x1280" : undefined,
    result: "accepted",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
  }));
}

function makeAcceptedReview(contract) {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    reviewedAt: "2026-05-19T18:00:00.000Z",
    rawPayloadCommitted: false,
    rawEvidenceCommitted: false,
    requirements: contract.requirementTargets.map((requirement) => ({
      requirementId: requirement.targetId,
      evidenceRefs: evidenceRefsForRequirement(requirement),
      redactionVerified: true,
      ownerConclusion: "accepted",
      rawPayloadCommitted: false,
      rawEvidenceCommitted: false,
    })),
  };
}

async function main() {
  const contract = await buildW302TelemetryLiveReviewIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(
    contract.version,
    "w3-02-telemetry-live-review-intake-contract-20260519",
  );
  assert.equal(contract.status, "awaiting_telemetry_live_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.equal(contract.taskId, "W3-02");
  assert.deepEqual(contract.requiredRequirementIds, requiredRequirementIds);
  assert.equal(contract.requiredProductionRequirementIds.length, requiredRequirementIds.length);
  assert.equal(contract.requirementTargets.length, requiredRequirementIds.length);
  assert.equal(contract.releaseGateRefs.rawPayloadCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);

  for (const requirementId of requiredRequirementIds) {
    const target = contract.requirementTargets.find(
      (requirement) => requirement.targetId === requirementId,
    );

    assert.ok(target, `missing requirement target: ${requirementId}`);
    assert.equal(target.requiredEvidenceKeys.length > 0, true);
    assert.equal(
      target.requiredEvidenceKeys.some((key) => key.includes("owner_conclusion")),
      true,
      `${requirementId} should require owner conclusion evidence`,
    );
    assert.equal(
      target.outputRefs.includes(
        "ops/release/w3-02-telemetry-live-review-intake-contract.json",
      ),
      true,
      `${requirementId} should cite the telemetry live review intake contract`,
    );
    assert.equal(
      target.outputRefs.includes(
        "ops/release/w3-02-telemetry-live-review-intake-result.json",
      ),
      true,
      `${requirementId} should cite the telemetry live review intake result`,
    );
  }

  const accepted = validateW302TelemetryLiveReview({
    review: makeAcceptedReview(contract),
    reviewPath: "ops/release/w3-02-telemetry-live-review-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_owner_review");
  assert.equal(accepted.canUpdateEvidenceIndex, true);
  assert.equal(accepted.canCloseTelemetryLiveGate, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(
    accepted.indexUpdates.map((item) => [item.targetId, item.status]),
    requiredRequirementIds.map((requirementId) => [
      requirementId,
      "candidate_evidence_ready",
    ]),
  );

  const templateOnly = makeAcceptedReview(contract);
  templateOnly.status = "draft_template_not_evidence";
  templateOnly.templateOnly = true;

  const blockedTemplate = validateW302TelemetryLiveReview({
    review: templateOnly,
    reviewPath: "ops/release/w3-02-telemetry-live-review-intake-report.json",
    contract,
  });

  assert.equal(blockedTemplate.status, "blocked_unsafe_review_record");
  assert.equal(blockedTemplate.canUpdateEvidenceIndex, false);
  assert.equal(blockedTemplate.canCloseTelemetryLiveGate, false);
  assert.ok(
    blockedTemplate.blockingReasons.includes(
      "review is a template skeleton, not telemetry live evidence",
    ),
  );
  assert.ok(
    blockedTemplate.indexUpdates.every((item) => item.status === "blocked"),
  );

  const placeholderOnly = makeAcceptedReview(contract);
  placeholderOnly.requirements[0].evidenceRefs[0].ref =
    "<redacted telemetry live request id>";

  const blockedPlaceholder = validateW302TelemetryLiveReview({
    review: placeholderOnly,
    reviewPath: "ops/release/w3-02-telemetry-live-review-intake-report.json",
    contract,
  });

  assert.equal(blockedPlaceholder.status, "blocked_unsafe_review_record");
  assert.equal(blockedPlaceholder.canUpdateEvidenceIndex, false);
  assert.equal(blockedPlaceholder.canCloseTelemetryLiveGate, false);
  assert.ok(
    blockedPlaceholder.blockingReasons.includes(
      "review contains unresolved template placeholders",
    ),
  );
  assert.ok(
    blockedPlaceholder.indexUpdates.every((item) => item.status === "blocked"),
  );

  const tempDir = await mkdtemp(
    path.join(tmpdir(), "w3-telemetry-live-review-intake-"),
  );
  const reviewPath = path.join(
    tempDir,
    "w3-02-telemetry-live-review-intake-report.json",
  );
  const resultPath = path.join(
    tempDir,
    "w3-02-telemetry-live-review-intake-result.json",
  );

  await writeFile(
    reviewPath,
    `${JSON.stringify(makeAcceptedReview(contract), null, 2)}\n`,
  );

  execFileSync(
    process.execPath,
    [
      "tools/release/w3-02-telemetry-live-review-intake.mjs",
      "--validate",
      reviewPath,
      "--output",
      resultPath,
    ],
    { cwd: repoRoot, stdio: "pipe" },
  );

  const cliResult = JSON.parse(await readFile(resultPath, "utf8"));
  assert.equal(
    cliResult.version,
    "w3-02-telemetry-live-review-intake-result-20260519",
  );
  assert.equal(cliResult.status, "accepted_for_owner_review");
  assert.equal(cliResult.canUpdateEvidenceIndex, true);
  assert.equal(cliResult.canCloseTelemetryLiveGate, true);
  assert.equal(cliResult.reviewPath, reviewPath);

  const partialReview = makeAcceptedReview(contract);
  const persistence = partialReview.requirements.find(
    (requirement) => requirement.requirementId === "cloudbase_telemetry_persistence",
  );
  persistence.evidenceRefs = persistence.evidenceRefs.filter(
    (evidence) => evidence.evidenceKey !== "telemetry_log_live_request_id",
  );
  persistence.ownerConclusion = "needs_review";

  const partial = validateW302TelemetryLiveReview({
    review: partialReview,
    reviewPath: "ops/release/w3-02-telemetry-live-review-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_owner_review");
  assert.equal(partial.canUpdateEvidenceIndex, true);
  assert.equal(partial.canCloseTelemetryLiveGate, false);
  assert.ok(partial.blockingReasons.includes("missing evidence: telemetry_log_live_request_id"));
  assert.ok(
    partial.blockingReasons.includes(
      "requirement cloudbase_telemetry_persistence owner conclusion is not accepted",
    ),
  );
  assert.equal(
    partial.indexUpdates.find(
      (item) => item.targetId === "cloudbase_telemetry_persistence",
    ).status,
    "candidate_partial_evidence_ready",
  );

  const redactionMissing = makeAcceptedReview(contract);
  redactionMissing.requirements.find(
    (requirement) => requirement.requirementId === "privacy_redaction_live_sample",
  ).redactionVerified = false;

  const redactionBlocked = validateW302TelemetryLiveReview({
    review: redactionMissing,
    reviewPath: "ops/release/w3-02-telemetry-live-review-intake-report.json",
    contract,
  });

  assert.equal(redactionBlocked.canUpdateEvidenceIndex, true);
  assert.equal(redactionBlocked.canCloseTelemetryLiveGate, false);
  assert.ok(
    redactionBlocked.blockingReasons.includes(
      "requirement privacy_redaction_live_sample redaction verification is missing",
    ),
  );

  const unsafe = makeAcceptedReview(contract);
  unsafe.requirements[0].evidenceRefs[0].ref =
    "ops/playtest/m15-gui-qa/evidence/telemetry-raw.json";
  unsafe.requirements[4].notes = "raw payload contains openid and stack trace";

  const rejected = validateW302TelemetryLiveReview({
    review: unsafe,
    reviewPath: "ops/release/w3-02-telemetry-live-review-intake-report.json",
    contract,
  });

  assert.equal(rejected.status, "blocked_unsafe_review_record");
  assert.equal(rejected.canUpdateEvidenceIndex, false);
  assert.equal(rejected.canCloseTelemetryLiveGate, false);
  assert.ok(
    rejected.blockingReasons.includes(
      "review contains raw telemetry payload or sensitive content",
    ),
  );

  const wrongViewport = makeAcceptedReview(contract);
  wrongViewport.requirements
    .find((requirement) => requirement.requirementId === "wdt_runtime_visibility")
    .evidenceRefs.find((evidence) => evidence.evidenceKey.includes("wdt")).viewport =
    "750x1334";

  const blockedViewport = validateW302TelemetryLiveReview({
    review: wrongViewport,
    reviewPath: "ops/release/w3-02-telemetry-live-review-intake-report.json",
    contract,
  });

  assert.equal(blockedViewport.canUpdateEvidenceIndex, true);
  assert.equal(blockedViewport.canCloseTelemetryLiveGate, false);
  assert.ok(
    blockedViewport.blockingReasons.some((reason) =>
      reason.includes("viewport is not 720x1280"),
    ),
  );

  const serializedContract = JSON.stringify(contract);
  assert.match(serializedContract, /cloudbase_telemetry_persistence/);
  assert.doesNotMatch(serializedContract, /sid=|ops\/playtest\/.*\/evidence\//i);
  assert.doesNotMatch(
    serializedContract,
    /API_KEY|SECRET|TOKEN|session_key|session key|openid|unionid|phone|mobile|1[3-9]\d{9}/i,
  );
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i);
}

await main();
