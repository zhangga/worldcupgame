import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const configFunction = require("./index.js");

const frozenEnvironments = [
  {
    input: "review",
    expectedEnvironment: "review",
    expectedVersion: "review-20260517-frozen",
    expectedFlags: {
      payment: false,
      pass: false,
      ad: false,
      poster: true,
      groupShare: false,
      pk: false,
      leaderboard: false,
      subscribe: false,
    },
  },
  {
    input: "grayscale",
    expectedEnvironment: "gray",
    expectedVersion: "gray-20260517-frozen",
    expectedFlags: {
      payment: false,
      pass: false,
      ad: true,
      poster: true,
      groupShare: true,
      pk: true,
      leaderboard: true,
      subscribe: true,
    },
  },
  {
    input: "prod",
    expectedEnvironment: "production",
    expectedVersion: "production-20260517-frozen",
    expectedFlags: {
      payment: false,
      pass: false,
      ad: true,
      poster: true,
      groupShare: true,
      pk: true,
      leaderboard: true,
      subscribe: true,
    },
  },
];

for (const item of frozenEnvironments) {
  const response = await configFunction.main(
    {
      action: "getClientConfig",
      environment: item.input,
      __mockNow: "2026-05-17T08:00:00.000Z",
    },
    {
      requestId: `req_w0_03_${item.expectedEnvironment}`,
    },
  );

  assert.equal(response.ok, true);
  assert.equal(response.data.environment, item.expectedEnvironment);
  assert.equal(response.data.version, item.expectedVersion);

  for (const [key, enabled] of Object.entries(item.expectedFlags)) {
    assert.equal(
      response.data.featureFlags[key].enabled,
      enabled,
      `${item.expectedEnvironment}.${key}`,
    );
    assert.equal(typeof response.data.featureFlags[key].owner, "string");
    assert.equal(typeof response.data.featureFlags[key].reason, "string");
  }
}

const remotePaymentAttempt = await configFunction.main(
  {
    action: "getClientConfig",
    environment: "production",
    __mockNow: "2026-05-17T09:00:00.000Z",
    __mockConfigDocument: {
      version: "production-remote-attempt",
      featureFlags: {
        payment: {
          enabled: true,
          owner: "测试误配置",
          reason: "should_not_enable",
        },
        pass: {
          enabled: true,
          owner: "测试误配置",
          reason: "should_not_enable",
        },
        ad: {
          enabled: false,
          owner: "商业化负责人",
          reason: "ad_slot_pending",
        },
      },
    },
  },
  {
    requestId: "req_w0_03_remote_payment_attempt",
  },
);

assert.equal(remotePaymentAttempt.ok, true);
assert.equal(remotePaymentAttempt.data.version, "production-remote-attempt");
assert.equal(
  remotePaymentAttempt.data.featureFlags.payment.enabled,
  false,
);
assert.equal(
  remotePaymentAttempt.data.featureFlags.payment.reason,
  "v1_payment_disabled",
);
assert.equal(remotePaymentAttempt.data.featureFlags.pass.enabled, false);
assert.equal(
  remotePaymentAttempt.data.featureFlags.pass.reason,
  "v1_pass_disabled",
);
assert.equal(remotePaymentAttempt.data.featureFlags.ad.enabled, false);
assert.equal(
  remotePaymentAttempt.data.featureFlags.ad.reason,
  "ad_slot_pending",
);

console.log("W0-03 client config freeze passed");
