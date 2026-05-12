import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const configFunction = require("./index.js");
const {
  CLIENT_FEATURE_FLAG_KEYS,
  getClosedFeatureEntryNodeNames,
  isFeatureEnabled,
  normalizeClientFeatureConfig,
} = await import(
  "../../../client/assets/scripts/services/api/ApiClient.ts"
);

const mockContext = {
  requestId: "req_m13_config",
};

const defaultReview = await configFunction.main(
  {
    action: "getClientConfig",
    environment: "review",
    __mockNow: "2026-05-12T09:00:00.000Z",
  },
  mockContext,
);

assert.equal(defaultReview.ok, true);
assert.equal(defaultReview.data.environment, "review");
assert.equal(defaultReview.data.featureFlags.payment.enabled, false);
assert.equal(defaultReview.data.featureFlags.pass.enabled, false);
assert.equal(defaultReview.data.featureFlags.ad.enabled, false);
assert.equal(defaultReview.data.featureFlags.poster.enabled, true);
assert.equal(defaultReview.data.featureFlags.groupShare.enabled, false);
assert.equal(defaultReview.data.featureFlags.leaderboard.enabled, false);
assert.deepEqual(Object.keys(defaultReview.data.featureFlags).sort(), [
  ...CLIENT_FEATURE_FLAG_KEYS,
].sort());

const grayWithRemoteOverrides = await configFunction.main(
  {
    action: "getClientConfig",
    environment: "grayscale",
    __mockNow: "2026-05-12T10:00:00.000Z",
    __mockConfigDocuments: {
      gray: {
        version: "gray-20260512-a",
        featureFlags: {
          ad: {
            enabled: false,
            reason: "ad_slot_pending",
          },
          leaderboard: {
            enabled: false,
          },
          payment: {
            enabled: true,
          },
        },
      },
    },
  },
  mockContext,
);

assert.equal(grayWithRemoteOverrides.ok, true);
assert.equal(grayWithRemoteOverrides.data.environment, "gray");
assert.equal(grayWithRemoteOverrides.data.version, "gray-20260512-a");
assert.equal(grayWithRemoteOverrides.data.featureFlags.ad.enabled, false);
assert.equal(
  grayWithRemoteOverrides.data.featureFlags.ad.reason,
  "ad_slot_pending",
);
assert.equal(
  grayWithRemoteOverrides.data.featureFlags.leaderboard.enabled,
  false,
);
assert.equal(grayWithRemoteOverrides.data.featureFlags.poster.enabled, true);
assert.equal(
  grayWithRemoteOverrides.data.featureFlags.payment.enabled,
  true,
);

const productionWithDbDocument = await configFunction.main(
  {
    action: "getClientConfig",
    environment: "prod",
    __mockNow: "2026-05-12T11:00:00.000Z",
  },
  {
    requestId: "req_m13_config_db",
    __cloudbaseDb: {
      collection(collectionName) {
        assert.equal(collectionName, "remoteConfigs");

        return {
          where(query) {
            assert.equal(query.id, "client:production");

            return {
              limit(count) {
                assert.equal(count, 1);

                return {
                  async get() {
                    return {
                      data: [
                        {
                          id: "client:production",
                          version: "prod-20260512-b",
                          featureFlags: {
                            ad: {
                              enabled: true,
                            },
                            poster: {
                              enabled: false,
                            },
                            groupShare: {
                              enabled: true,
                            },
                          },
                        },
                      ],
                    };
                  },
                };
              },
            };
          },
        };
      },
    },
  },
);

assert.equal(productionWithDbDocument.ok, true);
assert.equal(productionWithDbDocument.data.environment, "production");
assert.equal(productionWithDbDocument.data.version, "prod-20260512-b");
assert.equal(productionWithDbDocument.data.featureFlags.payment.enabled, false);
assert.equal(productionWithDbDocument.data.featureFlags.pass.enabled, false);
assert.equal(productionWithDbDocument.data.featureFlags.ad.enabled, true);
assert.equal(productionWithDbDocument.data.featureFlags.poster.enabled, false);
assert.equal(
  productionWithDbDocument.data.featureFlags.groupShare.enabled,
  true,
);
assert.equal(
  productionWithDbDocument.data.featureFlags.leaderboard.enabled,
  true,
);

const normalized = normalizeClientFeatureConfig(
  productionWithDbDocument.data,
);

assert.equal(isFeatureEnabled(normalized, "ad"), true);
assert.equal(isFeatureEnabled(normalized, "poster"), false);
assert.deepEqual(getClosedFeatureEntryNodeNames(normalized), [
  "PaymentRoot",
  "PaymentButton",
  "ShopButton",
  "PassPaymentButton",
  "PassRoot",
  "PassButton",
  "SeasonPassButton",
  "PosterRoot",
  "PosterMvpRoot",
  "PosterButton",
  "SharePosterButton",
]);

const invalidAction = await configFunction.main(
  {
    action: "setClientConfig",
  },
  mockContext,
);

assert.equal(invalidAction.ok, false);
assert.equal(invalidAction.errorCode, "REQUEST_INVALID");

console.log("M13 feature flags passed");
