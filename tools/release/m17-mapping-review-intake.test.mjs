import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACCEPTED_REVIEW_VERSION,
  buildM17MappingReviewIntakeContract,
  validateM17MappingReview,
} from "./m17-mapping-review-intake.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contractPath = path.join(
  repoRoot,
  "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json",
);

const REQUIRED_ANONYMOUS_IDS = Array.from({ length: 20 }, (_, index) =>
  `U${String(index + 1).padStart(3, "0")}`,
);

function makeAcceptedReview() {
  return {
    version: ACCEPTED_REVIEW_VERSION,
    generatedAt: "2026-05-19T13:00:00.000Z",
    reviewIds: [
      "FEISHU-M17-MAP-001",
      "FEISHU-M17-OPS-001",
      "FEISHU-M17-EVIDENCE-001",
    ],
    rawContactCommitted: false,
    rawEvidenceCommitted: false,
    rawFeishuUrlCommitted: false,
    mappingReview: {
      totalRows: 20,
      mappedRows: 20,
      duplicateAnonymousIds: [],
      missingAnonymousIds: [],
      realContactFieldsCommitted: false,
      permissionScopeAccepted: true,
      ownerConclusion: "accepted",
      rows: REQUIRED_ANONYMOUS_IDS.map((anonymousId) => ({
        anonymousId,
        privateMappingPresent: true,
        consentStatusRecorded: true,
        inviteOwnerCodeRecorded: true,
        publicFieldsOnly: true,
      })),
    },
    opsRecordSmoke: {
      smokeRecordId: "M17-OPS-SMOKE-001",
      privateTableLinked: true,
      feedbackRecordLinked: true,
      evidenceDirectoryLinked: true,
      publicEvidenceIdLinked: true,
      redactionVerified: true,
      ownerConclusion: "accepted",
    },
    evidenceDirectoryReview: {
      evidenceId: "FEISHU-M17-EVIDENCE-001",
      permissionReviewed: true,
      redactionPolicyAccepted: true,
      withdrawalProcessAccepted: true,
      rawMediaCommitted: false,
      ownerConclusion: "accepted",
    },
    dryRunDecision: {
      status: "conditional_go_to_10_20_after_mapping_review",
      inviteScope: "U001-U020",
      ownerConclusion: "accepted",
      noGoToFullGray: true,
    },
  };
}

async function main() {
  const contract = await buildM17MappingReviewIntakeContract({ repoRoot });
  const persisted = JSON.parse(await readFile(contractPath, "utf8"));

  assert.deepEqual(persisted, contract);
  assert.equal(
    contract.version,
    "m17-mapping-review-intake-contract-20260519",
  );
  assert.equal(contract.status, "awaiting_feishu_mapping_review");
  assert.equal(contract.acceptedReviewVersion, ACCEPTED_REVIEW_VERSION);
  assert.deepEqual(contract.requiredReviewIds, [
    "FEISHU-M17-MAP-001",
    "FEISHU-M17-OPS-001",
    "FEISHU-M17-EVIDENCE-001",
  ]);
  assert.deepEqual(contract.requiredAnonymousIds, REQUIRED_ANONYMOUS_IDS);
  assert.equal(contract.releaseGateRefs.rawContactCommitted, false);
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false);
  assert.equal(contract.releaseGateRefs.redactedReviewOnly, true);
  assert.deepEqual(
    contract.flowTargets.map((target) => target.targetId),
    [
      "feishu_private_mapping",
      "ops_record_smoke",
      "evidence_directory_privacy",
      "dryrun_invite_decision",
    ],
  );

  const accepted = validateM17MappingReview({
    review: makeAcceptedReview(),
    reviewPath: "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    contract,
  });

  assert.equal(accepted.status, "accepted_for_dryrun_review");
  assert.equal(accepted.canUpdateDryRunReports, true);
  assert.equal(accepted.canCloseMappingBlocker, true);
  assert.deepEqual(accepted.blockingReasons, []);
  assert.deepEqual(accepted.evidenceSummary.readyFlowIds, [
    "feishu_private_mapping",
    "ops_record_smoke",
    "evidence_directory_privacy",
    "dryrun_invite_decision",
  ]);
  assert.deepEqual(accepted.mappingSummary, {
    totalRows: 20,
    mappedRows: 20,
    missingAnonymousIds: [],
    duplicateAnonymousIds: [],
  });

  const templateOnly = makeAcceptedReview();
  templateOnly.templateOnly = true;

  const rejectedTemplate = validateM17MappingReview({
    review: templateOnly,
    reviewPath: "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    contract,
  });

  assert.equal(rejectedTemplate.status, "blocked_unsafe_review_record");
  assert.equal(rejectedTemplate.canUpdateDryRunReports, false);
  assert.equal(rejectedTemplate.canCloseMappingBlocker, false);
  assert.ok(
    rejectedTemplate.blockingReasons.includes(
      "review is a template skeleton, not M17 mapping evidence",
    ),
  );
  assert.ok(
    rejectedTemplate.reportUpdates.every((item) => item.status === "blocked"),
  );

  const placeholder = makeAcceptedReview();
  placeholder.opsRecordSmoke.smokeRecordId = "<redacted ops smoke record id>";

  const rejectedPlaceholder = validateM17MappingReview({
    review: placeholder,
    reviewPath: "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    contract,
  });

  assert.equal(rejectedPlaceholder.status, "blocked_unsafe_review_record");
  assert.equal(rejectedPlaceholder.canUpdateDryRunReports, false);
  assert.equal(rejectedPlaceholder.canCloseMappingBlocker, false);
  assert.ok(
    rejectedPlaceholder.blockingReasons.includes(
      "review contains unresolved template placeholders",
    ),
  );
  assert.ok(
    rejectedPlaceholder.reportUpdates.every((item) => item.status === "blocked"),
  );

  const tempDir = await mkdtemp(path.join(tmpdir(), "m17-mapping-review-intake-"));
  const reviewPath = path.join(tempDir, "m17-mapping-review-intake-report.json");
  const resultPath = path.join(tempDir, "m17-mapping-review-intake-result.json");
  await writeFile(reviewPath, `${JSON.stringify(makeAcceptedReview(), null, 2)}\n`);
  execFileSync("node", [
    "tools/release/m17-mapping-review-intake.mjs",
    "--validate",
    reviewPath,
    "--output",
    resultPath,
  ], { cwd: repoRoot, stdio: "pipe" });
  const cliResult = JSON.parse(await readFile(resultPath, "utf8"));

  assert.equal(cliResult.version, "m17-mapping-review-intake-result-20260519");
  assert.equal(cliResult.status, "accepted_for_dryrun_review");
  assert.equal(cliResult.canUpdateDryRunReports, true);
  assert.equal(cliResult.canCloseMappingBlocker, true);
  assert.equal(cliResult.reviewPath, reviewPath);

  const partialReview = makeAcceptedReview();
  partialReview.mappingReview.mappedRows = 19;
  partialReview.mappingReview.rows = partialReview.mappingReview.rows.slice(0, -1);
  partialReview.mappingReview.missingAnonymousIds = ["U020"];
  partialReview.dryRunDecision.ownerConclusion = "blocked";

  const partial = validateM17MappingReview({
    review: partialReview,
    reviewPath: "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    contract,
  });

  assert.equal(partial.status, "accepted_partial_for_dryrun_review");
  assert.equal(partial.canUpdateDryRunReports, true);
  assert.equal(partial.canCloseMappingBlocker, false);
  assert.ok(partial.blockingReasons.includes("missing anonymous id: U020"));
  assert.ok(
    partial.blockingReasons.includes(
      "dryrun invite decision owner conclusion is not accepted",
    ),
  );
  assert.ok(
    partial.reportUpdates.some(
      (item) =>
        item.targetId === "feishu_private_mapping" &&
        item.status === "candidate_partial_evidence_ready",
    ),
  );

  const unsafe = makeAcceptedReview();
  unsafe.mappingReview.rows[0].realContact = "张三 13800138000 wxid_raw_contact";

  const rejected = validateM17MappingReview({
    review: unsafe,
    reviewPath: "ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json",
    contract,
  });

  assert.equal(rejected.status, "blocked_unsafe_review_record");
  assert.equal(rejected.canUpdateDryRunReports, false);
  assert.ok(
    rejected.blockingReasons.includes(
      "review contains raw contact, private evidence, or sensitive content",
    ),
  );

  const serializedContract = JSON.stringify(contract);
  assert.doesNotMatch(serializedContract, /1[3-9]\d{9}/);
  assert.doesNotMatch(serializedContract, /wxid|wechat|微信|手机号|真实姓名/i);
  assert.doesNotMatch(serializedContract, /ops\/playtest\/.*\/evidence\//);
  assert.doesNotMatch(serializedContract, /feishu\.cn|larksuite/i);
}

await main();
