import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const configFunction = require("../../../../cloudbase/functions/config/index.js");

const {
  CLIENT_FEATURE_ENTRY_NODE_NAMES,
  getClosedFeatureEntryNodeNames,
  normalizeClientFeatureConfig,
} = await import("../../../../client/assets/scripts/services/api/ApiClient.ts");
const {
  getClientFeatureEntryVisibility,
} = await import("../../../../client/assets/scripts/app/FeatureGateVisibility.ts");

const remotelyClosableFeatures = [
  "poster",
  "groupShare",
  "pk",
  "leaderboard",
  "ad",
  "subscribe",
];

const remoteClosureConfig = await configFunction.main(
  {
    action: "getClientConfig",
    environment: "production",
    __mockNow: "2026-05-19T12:00:00.000Z",
    __mockConfigDocument: {
      version: "production-remote-closure",
      featureFlags: {
        payment: {
          enabled: true,
          owner: "release-owner",
          reason: "misconfigured_payment_open",
        },
        pass: {
          enabled: true,
          owner: "release-owner",
          reason: "misconfigured_pass_open",
        },
        poster: {
          enabled: false,
          owner: "social-owner",
          reason: "poster_live_evidence_missing",
        },
        groupShare: {
          enabled: false,
          owner: "social-owner",
          reason: "group_code2session_evidence_missing",
        },
        pk: {
          enabled: false,
          owner: "social-owner",
          reason: "pk_gui_evidence_missing",
        },
        leaderboard: {
          enabled: false,
          owner: "social-owner",
          reason: "leaderboard_live_cache_missing",
        },
        ad: {
          enabled: false,
          owner: "monetization-owner",
          reason: "rewarded_video_full_watch_evidence_missing",
        },
        subscribe: {
          enabled: false,
          owner: "recall-owner",
          reason: "settlement_reminder_template_not_ready",
        },
      },
      subscribe: {
        settlementReminder: {
          templateStatus: "ready",
          templateId: "tmpl_ready_but_remote_closed",
        },
      },
    },
  },
  {
    requestId: "req_w4_02_remote_switch_closure",
  },
);

assert.equal(remoteClosureConfig.ok, true);
assert.equal(remoteClosureConfig.data.environment, "production");
assert.equal(remoteClosureConfig.data.version, "production-remote-closure");
assert.equal(remoteClosureConfig.data.featureFlags.payment.enabled, false);
assert.equal(remoteClosureConfig.data.featureFlags.pass.enabled, false);
assert.equal(
  remoteClosureConfig.data.featureFlags.payment.reason,
  "v1_payment_disabled",
);
assert.equal(
  remoteClosureConfig.data.featureFlags.pass.reason,
  "v1_pass_disabled",
);

for (const feature of remotelyClosableFeatures) {
  assert.equal(
    remoteClosureConfig.data.featureFlags[feature].enabled,
    false,
    `${feature} should accept remote closure in production.`,
  );
}

const closedNodeNames = new Set(
  getClosedFeatureEntryNodeNames(remoteClosureConfig.data),
);
const visibility = getClientFeatureEntryVisibility(remoteClosureConfig.data);

for (const feature of remotelyClosableFeatures) {
  for (const nodeName of CLIENT_FEATURE_ENTRY_NODE_NAMES[feature]) {
    assert.equal(
      closedNodeNames.has(nodeName),
      true,
      `${nodeName} should be in the closed entry set when ${feature} is disabled.`,
    );
    assert.equal(
      visibility[nodeName],
      false,
      `${nodeName} should be hidden when ${feature} is remotely closed.`,
    );
  }
}

const safeDefault = normalizeClientFeatureConfig(null);
const safeDefaultVisibility = getClientFeatureEntryVisibility(safeDefault);

for (const feature of remotelyClosableFeatures) {
  for (const nodeName of CLIENT_FEATURE_ENTRY_NODE_NAMES[feature]) {
    assert.equal(
      safeDefaultVisibility[nodeName],
      false,
      `${nodeName} should fail closed before remote config is loaded.`,
    );
  }
}

console.log("W4-02 remote switch closure passed");
