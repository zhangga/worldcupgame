import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const subscribeFunction = require("./index.js");

const missingTemplate = await subscribeFunction.main(
  {
    action: "getSettlementReminderConfig",
    __mockNow: "2026-05-18T09:00:00.000Z",
  },
  {
    requestId: "req_w2_05_missing_template",
  },
);

assert.equal(missingTemplate.ok, true);
assert.equal(missingTemplate.data.available, false);
assert.equal(missingTemplate.data.templateStatus, "missing");
assert.equal(missingTemplate.data.hiddenReason, "template_missing");
assert.equal(missingTemplate.data.scene, "settlement_result_ready");
assert.equal(missingTemplate.data.requestedAt, "2026-05-18T09:00:00.000Z");
assert.equal("templateId" in missingTemplate.data, false);

const readyTemplate = await subscribeFunction.main(
  {
    action: "getSettlementReminderConfig",
    templateId: "tmpl_settlement_result_ready",
    __mockNow: "2026-05-18T09:05:00.000Z",
  },
  {
    requestId: "req_w2_05_ready_template",
  },
);

assert.equal(readyTemplate.ok, true);
assert.equal(readyTemplate.data.available, true);
assert.equal(readyTemplate.data.templateStatus, "ready");
assert.equal(readyTemplate.data.templateId, "tmpl_settlement_result_ready");

const deniedPreference = await subscribeFunction.main(
  {
    action: "recordSettlementReminderPreference",
    templateId: "tmpl_settlement_result_ready",
    matchId: "match_20260611_001",
    status: "denied",
    __mockNow: "2026-05-18T09:10:00.000Z",
  },
  {
    requestId: "req_w2_05_denied_preference",
    OPENID: "openid_subscribe_user",
  },
);

assert.equal(deniedPreference.ok, true);
assert.equal(deniedPreference.data.status, "denied");
assert.equal(deniedPreference.data.shouldRequestAgain, false);
assert.equal(deniedPreference.data.message, "已关闭赛后提醒，不再打扰");
assert.match(deniedPreference.data.preferenceKey, /user_openid_subscribe_user/);

const invalidPreference = await subscribeFunction.main(
  {
    action: "recordSettlementReminderPreference",
    templateId: "tmpl_settlement_result_ready",
    matchId: "match_20260611_001",
    status: "unknown",
  },
  {
    requestId: "req_w2_05_invalid_preference",
    OPENID: "openid_subscribe_user",
  },
);

assert.equal(invalidPreference.ok, false);
assert.equal(invalidPreference.errorCode, "REQUEST_INVALID");

console.log("W2-05 subscribe placeholder passed");
