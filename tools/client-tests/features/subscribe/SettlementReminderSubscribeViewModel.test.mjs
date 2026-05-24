import assert from "node:assert/strict";

const {
  shouldRequestSettlementReminderAuthorization,
  toSettlementReminderSubscribeViewModel,
} = await import("../../../../client/assets/scripts/features/subscribe/SettlementReminderSubscribeViewModel.ts");
const {
  getClosedFeatureEntryNodeNames,
  normalizeClientFeatureConfig,
} = await import("../../../../client/assets/scripts/services/api/ApiClient.ts");

const baseConfig = normalizeClientFeatureConfig({
  environment: "gray",
  version: "w2-05-test",
  featureFlags: {
    payment: { enabled: false },
    pass: { enabled: false },
    ad: { enabled: true },
    poster: { enabled: true },
    groupShare: { enabled: true },
    leaderboard: { enabled: true },
    subscribe: { enabled: true },
  },
  subscribe: {
    settlementReminder: {
      templateStatus: "ready",
      templateId: "tmpl_settlement_result_ready",
    },
  },
  maintenance: {
    enabled: false,
  },
  fetchedAt: "2026-05-18T08:00:00.000Z",
});

const readyViewModel = toSettlementReminderSubscribeViewModel({
  config: baseConfig,
  authorizationStatus: "unknown",
});

assert.equal(readyViewModel.visible, true);
assert.equal(readyViewModel.buttonEnabled, true);
assert.equal(readyViewModel.statusText, "赛后结算后提醒你领奖");
assert.equal(readyViewModel.templateId, "tmpl_settlement_result_ready");
assert.equal(shouldRequestSettlementReminderAuthorization(readyViewModel), true);

const missingTemplateConfig = normalizeClientFeatureConfig({
  ...baseConfig,
  subscribe: {
    settlementReminder: {
      templateStatus: "missing",
    },
  },
});
const missingTemplateViewModel = toSettlementReminderSubscribeViewModel({
  config: missingTemplateConfig,
  authorizationStatus: "unknown",
});

assert.equal(missingTemplateViewModel.visible, false);
assert.equal(missingTemplateViewModel.hiddenReason, "template_missing");
assert.equal(
  getClosedFeatureEntryNodeNames(missingTemplateConfig).includes("SubscribeReminderRoot"),
  true,
);

const deniedViewModel = toSettlementReminderSubscribeViewModel({
  config: baseConfig,
  authorizationStatus: "denied",
});

assert.equal(deniedViewModel.visible, true);
assert.equal(deniedViewModel.buttonEnabled, false);
assert.equal(deniedViewModel.statusText, "已关闭赛后提醒，不再打扰");
assert.equal(shouldRequestSettlementReminderAuthorization(deniedViewModel), false);

const featureDisabledConfig = normalizeClientFeatureConfig({
  ...baseConfig,
  featureFlags: {
    ...baseConfig.featureFlags,
    subscribe: { enabled: false },
  },
});
const featureDisabledViewModel = toSettlementReminderSubscribeViewModel({
  config: featureDisabledConfig,
  authorizationStatus: "unknown",
});

assert.equal(featureDisabledViewModel.visible, false);
assert.equal(featureDisabledViewModel.hiddenReason, "feature_disabled");

console.log("SettlementReminderSubscribeViewModel passed");
