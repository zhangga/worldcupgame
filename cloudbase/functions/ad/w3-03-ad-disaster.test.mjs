import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adFunction = require("./index.js");

const now = "2026-05-18T12:00:00.000Z";
const openid = "openid_w303_ad";
const userId = `user_${openid}`;
const rewardId = "reward_w303_ad";
const adScene = "settlement_double_reward";
const watchId = "ad_watch_w303_ready";

function createAdDisasterDb({ failAddCollection } = {}) {
  const docs = {
    rewards: [
      {
        id: rewardId,
        userId,
        sourceType: "prediction_settlement",
        sourceId: "settlement_w303_ad",
        items: [
          {
            resourceType: "training_point",
            amount: 18,
          },
        ],
        status: "claimed",
        createdAt: now,
        updatedAt: now,
      },
    ],
    inventories: [
      {
        id: `inventory_${userId}`,
        userId,
        balances: {
          training_point: 18,
        },
        itemIds: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
    adRewardGrants: [],
    adRewardWatches: [
      {
        id: watchId,
        userId,
        rewardId,
        adScene,
        status: "ready",
        createdAt: now,
        updatedAt: now,
      },
    ],
  };

  return {
    collection(collectionName) {
      return {
        where(query) {
          return {
            limit() {
              return {
                async get() {
                  return {
                    data: (docs[collectionName] || []).filter((doc) =>
                      Object.entries(query || {}).every(
                        ([key, value]) => doc[key] === value,
                      ),
                    ),
                  };
                },
              };
            },
            async update({ data }) {
              for (const doc of docs[collectionName] || []) {
                if (
                  Object.entries(query || {}).every(
                    ([key, value]) => doc[key] === value,
                  )
                ) {
                  Object.assign(doc, data);
                }
              }

              return {
                stats: {
                  updated: 1,
                },
              };
            },
          };
        },
        async add({ data }) {
          if (collectionName === failAddCollection) {
            throw new Error(`${collectionName} write unavailable`);
          }

          docs[collectionName] = docs[collectionName] || [];
          docs[collectionName].push(data);
          return {
            id: data.id,
          };
        },
      };
    },
  };
}

const verifyUnavailable = await adFunction.main(
  {
    __store: "cloudbase",
    __mockOpenid: openid,
    __mockNow: now,
    action: "verifyReward",
    rewardId,
    adScene,
  },
  {
    requestId: "req_w303_ad_verify",
    __cloudbaseDb: createAdDisasterDb({
      failAddCollection: "adRewardWatches",
    }),
  },
);

assert.equal(verifyUnavailable.ok, false);
assert.equal(verifyUnavailable.errorCode, "INTERNAL_ERROR");
assert.equal(verifyUnavailable.requestId, "req_w303_ad_verify");
assert.match(verifyUnavailable.message, /广告奖励暂时不可用/);
assert.doesNotMatch(verifyUnavailable.message, /adRewardWatches/);

const grantUnavailable = await adFunction.main(
  {
    __store: "cloudbase",
    __mockOpenid: openid,
    __mockNow: now,
    action: "grantReward",
    rewardId,
    adScene,
    watchId,
  },
  {
    requestId: "req_w303_ad_grant",
    __cloudbaseDb: createAdDisasterDb({
      failAddCollection: "adRewardGrants",
    }),
  },
);

assert.equal(grantUnavailable.ok, false);
assert.equal(grantUnavailable.errorCode, "INTERNAL_ERROR");
assert.equal(grantUnavailable.requestId, "req_w303_ad_grant");
assert.match(grantUnavailable.message, /广告奖励暂时发放失败/);
assert.doesNotMatch(grantUnavailable.message, /adRewardGrants/);

console.log("W3-03 ad disaster fallback passed");
