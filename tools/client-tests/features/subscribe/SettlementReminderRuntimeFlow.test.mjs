import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const repoRoot = process.cwd();

const {
  normalizeClientFeatureConfig,
} = await import("../../../../client/assets/scripts/services/api/ApiClient.ts");
const {
  requestSettlementReminderAuthorization,
  formatSettlementReminderRuntimeFailureMessage,
} = await import(
  "../../../../client/assets/scripts/features/subscribe/SettlementReminderSubscribeFlow.ts"
);
const {
  POST_MATCH_SHARE_BAND_LAYOUT,
} = await import("../../../../client/assets/scripts/app/PostMatchShareBandLayout.ts");

const appBootstrapSource = await readFile(
  path.join(repoRoot, "client/assets/scripts/app/AppBootstrap.ts"),
  "utf8",
);
const platformAdapterSource = await readFile(
  path.join(repoRoot, "client/assets/scripts/services/platform/PlatformAdapter.ts"),
  "utf8",
);
const cocosPlatformSource = await readFile(
  path.join(repoRoot, "client/assets/scripts/services/platform/CocosPlatformAdapter.ts"),
  "utf8",
);

const readyConfig = normalizeClientFeatureConfig({
  environment: "gray",
  version: "w2-05-runtime-test",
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
  fetchedAt: "2026-05-18T09:30:00.000Z",
});

function createSubscribeApi(recorded) {
  return {
    recordSettlementReminderPreference: async (request) => {
      recorded.push(request);
      return {
        ok: true,
        data: {
          preferenceKey: [
            "subscribe",
            "user_runtime",
            request.matchId,
            request.templateId,
          ].join("_"),
          templateId: request.templateId,
          matchId: request.matchId,
          status: request.status,
          shouldRequestAgain: request.status !== "denied",
          message:
            request.status === "denied"
              ? "已关闭赛后提醒，不再打扰"
              : "赛后结算提醒已开启",
          recordedAt: "2026-05-18T09:31:00.000Z",
        },
        requestId: `req_${request.status}`,
      };
    },
  };
}

const authorizedPreferences = [];
const authorizedResult = await requestSettlementReminderAuthorization({
  config: readyConfig,
  authorizationStatus: "unknown",
  matchId: "match_subscribe_001",
  subscribeApi: createSubscribeApi(authorizedPreferences),
  platform: {
    requestSubscribeMessage: async (templateId) => ({
      ok: true,
      templateId,
      status: "authorized",
    }),
  },
});

assert.equal(authorizedResult.status, "authorized");
assert.equal(authorizedResult.viewModel.visible, true);
assert.equal(authorizedResult.viewModel.buttonEnabled, false);
assert.equal(authorizedResult.viewModel.statusText, "已订阅赛后结算提醒");
assert.deepEqual(authorizedPreferences, [
  {
    templateId: "tmpl_settlement_result_ready",
    matchId: "match_subscribe_001",
    status: "authorized",
  },
]);

const deniedPreferences = [];
let deniedPlatformCalls = 0;
const deniedResult = await requestSettlementReminderAuthorization({
  config: readyConfig,
  authorizationStatus: "unknown",
  matchId: "match_subscribe_001",
  subscribeApi: createSubscribeApi(deniedPreferences),
  platform: {
    requestSubscribeMessage: async (templateId) => {
      deniedPlatformCalls += 1;
      return {
        ok: true,
        templateId,
        status: "denied",
      };
    },
  },
});

assert.equal(deniedResult.status, "denied");
assert.equal(deniedResult.viewModel.buttonEnabled, false);
assert.equal(deniedResult.viewModel.statusText, "已关闭赛后提醒，不再打扰");
assert.equal(deniedResult.recordedPreference?.shouldRequestAgain, false);
assert.equal(deniedPlatformCalls, 1);
assert.equal(deniedPreferences[0].status, "denied");

const repeatedDeniedResult = await requestSettlementReminderAuthorization({
  config: readyConfig,
  authorizationStatus: "denied",
  matchId: "match_subscribe_001",
  subscribeApi: createSubscribeApi(deniedPreferences),
  platform: {
    requestSubscribeMessage: async () => {
      deniedPlatformCalls += 1;
      return {
        ok: true,
        templateId: "tmpl_settlement_result_ready",
        status: "authorized",
      };
    },
  },
});

assert.equal(repeatedDeniedResult.status, "skipped");
assert.equal(deniedPlatformCalls, 1);
assert.equal(deniedPreferences.length, 1);

const hiddenResult = await requestSettlementReminderAuthorization({
  config: normalizeClientFeatureConfig({
    ...readyConfig,
    subscribe: {
      settlementReminder: {
        templateStatus: "missing",
      },
    },
  }),
  authorizationStatus: "unknown",
  matchId: "match_subscribe_001",
  subscribeApi: createSubscribeApi([]),
  platform: {
    requestSubscribeMessage: async () => {
      throw new Error("hidden subscribe entry must not request authorization");
    },
  },
});

assert.equal(hiddenResult.status, "skipped");
assert.equal(hiddenResult.viewModel.visible, false);
assert.equal(hiddenResult.viewModel.hiddenReason, "template_missing");

const runtimeFailureCopy = formatSettlementReminderRuntimeFailureMessage({
  message: "requestSubscribeMessage failed with template tmpl_debug stack trace",
});
assert.equal(runtimeFailureCopy, "赛后提醒暂时无法开启，请稍后再试");
assert.equal(
  /requestSubscribeMessage|template|tmpl|stack|debug|mock|调试/.test(
    runtimeFailureCopy,
  ),
  false,
);

assert.match(
  platformAdapterSource,
  /requestSubscribeMessage\?/,
  "PlatformAdapter should expose optional subscribe-message authorization.",
);
assert.match(
  cocosPlatformSource,
  /wx\.requestSubscribeMessage/,
  "CocosPlatformAdapter should call the WeChat subscribe-message API when available.",
);
assert.match(
  appBootstrapSource,
  /SubscribeReminderRoot/,
  "AppBootstrap fallback UI should create a managed subscribe reminder entry.",
);
assert.match(
  appBootstrapSource,
  /requestSettlementReminderSubscribe/,
  "AppBootstrap should wire the subscribe reminder button to runtime authorization.",
);
assert.deepEqual(
  POST_MATCH_SHARE_BAND_LAYOUT.slots.map((slot) => slot.name),
  [
    "PosterRoot",
    "GroupPredictionRoot",
    "FriendPkRoot",
    "LeaderboardRoot",
    "AdRewardRoot",
    "SubscribeReminderRoot",
  ],
  "Post-match share band should reserve a stable subscribe reminder slot.",
);

console.log("SettlementReminderRuntimeFlow passed");
