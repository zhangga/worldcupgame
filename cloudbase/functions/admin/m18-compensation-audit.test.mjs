import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adminFunction = require("./index.js");
const { resetMemoryStore } = require("../_shared/store.js");

const mockContext = {
  requestId: "req_m18_compensation_audit",
};
const now = "2026-05-17T08:00:00.000Z";

resetMemoryStore();

const nonAdmin = await adminFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_user",
    __mockNow: now,
    action: "recordCompensationAction",
    operation: "manual_review",
    matchId: "match_mock_001",
    reason: "ordinary user should not write audit",
  },
  mockContext,
);

assert.equal(nonAdmin.ok, false);
assert.equal(nonAdmin.errorCode, "AUTH_REQUIRED");

const manualReview = await adminFunction.main(
  {
    __store: "memory",
    __mockAdmin: true,
    __mockOpenid: "openid_m18_admin",
    __mockNow: now,
    action: "recordCompensationAction",
    operation: "manual_review",
    matchId: "match_mock_001",
    targetId: "prediction_m18_target",
    reason: "主备比分冲突，等待人工确认最终比分",
    evidenceIds: ["FEISHU-M18-EVIDENCE-001"],
  },
  mockContext,
);

assert.equal(manualReview.ok, true);
assert.equal(manualReview.data.auditLog.operation, "manual_review");
assert.equal(manualReview.data.auditLog.operator, "user_openid_m18_admin");
assert.equal(manualReview.data.auditLog.requestId, mockContext.requestId);
assert.equal(manualReview.data.auditLog.reason, "主备比分冲突，等待人工确认最终比分");
assert.equal(manualReview.data.auditLog.evidenceIds[0], "FEISHU-M18-EVIDENCE-001");
assert.equal(manualReview.data.auditLog.status, "recorded");

const retrySettlement = await adminFunction.main(
  {
    __store: "memory",
    __mockAdmin: true,
    __mockOpenid: "openid_m18_admin",
    __mockNow: now,
    action: "recordCompensationAction",
    operation: "retry_settlement",
    matchId: "match_mock_001",
    reason: "部分用户结算失败，补跑同一 matchId",
  },
  mockContext,
);

assert.equal(retrySettlement.ok, true);
assert.equal(retrySettlement.data.auditLog.operation, "retry_settlement");
assert.equal(retrySettlement.data.auditLog.matchId, "match_mock_001");

const missingReason = await adminFunction.main(
  {
    __store: "memory",
    __mockAdmin: true,
    __mockOpenid: "openid_m18_admin",
    __mockNow: now,
    action: "recordCompensationAction",
    operation: "rollback_settlement",
    matchId: "match_mock_001",
  },
  mockContext,
);

assert.equal(missingReason.ok, false);
assert.equal(missingReason.errorCode, "REQUEST_INVALID");

console.log("M18 admin compensation audit passed");
