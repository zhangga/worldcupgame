import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adFunction = require("./index.js");
const {
  createStore,
  memoryState,
  resetMemoryStore,
} = require("../_shared/store.js");
const {
  REWARDED_VIDEO_DOUBLE_SCENE,
  RewardedVideoDoubleRewardController,
  canShowSettlementDoubleReward,
  formatDoubleRewardText,
} = await import(
  "../../../client/assets/scripts/features/monetization/RewardedVideoDoubleReward.ts"
);
const { WxRewardedVideoAdapter } = await import(
  "../../../client/assets/scripts/features/monetization/WxRewardedVideoAdapter.ts"
);

const mockContext = {
  requestId: "req_m12_rewarded_video",
};
const now = "2026-05-11T08:00:00.000Z";
const openid = "openid_m12_ad";
const userId = `user_${openid}`;
const rewardId = "reward_m12_prediction";

function resetAdTestState() {
  resetMemoryStore();
  memoryState.adRewardWatches = [];
  memoryState.adRewardGrants = [];
}

function seedReward(status = "claimed") {
  memoryState.rewards = [
    {
      id: rewardId,
      userId,
      sourceType: "prediction_settlement",
      sourceId: "settlement_m12_prediction",
      items: [
        {
          resourceType: "training_point",
          amount: 18,
        },
      ],
      status,
      claimedAt: status === "claimed" ? now : undefined,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

async function seedInventory(trainingPoint = 18) {
  const store = createStore(
    {
      __store: "memory",
    },
    mockContext,
  );

  await store.upsertInventory({
    id: `inventory_${userId}`,
    userId,
    balances: {
      training_point: trainingPoint,
      coin: 0,
      rank_score: 0,
      equipment_token: 0,
    },
    itemIds: [],
    createdAt: now,
    updatedAt: now,
  });
}

async function verifyReward() {
  return adFunction.main(
    {
      __store: "memory",
      __mockOpenid: openid,
      __mockNow: now,
      action: "verifyReward",
      rewardId,
      adScene: REWARDED_VIDEO_DOUBLE_SCENE,
    },
    mockContext,
  );
}

async function grantReward(watchId) {
  return adFunction.main(
    {
      __store: "memory",
      __mockOpenid: openid,
      __mockNow: now,
      action: "grantReward",
      rewardId,
      adScene: REWARDED_VIDEO_DOUBLE_SCENE,
      watchId,
    },
    mockContext,
  );
}

resetAdTestState();
seedReward("claimed");
await seedInventory(18);

assert.equal(canShowSettlementDoubleReward(memoryState.rewards[0]), true);
assert.equal(formatDoubleRewardText(memoryState.rewards[0]), "观看视频，训练点再得 +18");

const verified = await verifyReward();
assert.equal(verified.ok, true);
assert.equal(verified.data.eligible, true);
assert.equal(verified.data.adScene, REWARDED_VIDEO_DOUBLE_SCENE);
assert.equal(verified.data.grantPreview.items[0].amount, 18);
assert.equal(typeof verified.data.watchId, "string");

const granted = await grantReward(verified.data.watchId);
assert.equal(granted.ok, true);
assert.equal(granted.data.grantStatus, "granted");
assert.equal(granted.data.inventory.balances.training_point, 36);
assert.equal(granted.data.grant.items[0].amount, 18);

const repeated = await grantReward(verified.data.watchId);
assert.equal(repeated.ok, true);
assert.equal(repeated.data.grantStatus, "already_granted");
assert.equal(repeated.data.inventory.balances.training_point, 36);
assert.equal(memoryState.adRewardGrants.length, 1);

const invalidScene = await adFunction.main(
  {
    __store: "memory",
    __mockOpenid: openid,
    __mockNow: now,
    action: "verifyReward",
    rewardId,
    adScene: "share_fallback",
  },
  mockContext,
);
assert.equal(invalidScene.ok, false);
assert.equal(invalidScene.errorCode, "REQUEST_INVALID");

resetAdTestState();
seedReward("claimed");
await seedInventory(18);

const missingWatch = await adFunction.main(
  {
    __store: "memory",
    __mockOpenid: openid,
    __mockNow: now,
    action: "grantReward",
    rewardId,
    adScene: REWARDED_VIDEO_DOUBLE_SCENE,
    watchId: "ad_watch_missing",
  },
  mockContext,
);
assert.equal(missingWatch.ok, false);
assert.equal(missingWatch.errorCode, "REQUEST_INVALID");
assert.equal(memoryState.inventories[0].balances.training_point, 18);

resetAdTestState();
seedReward("pending");
await seedInventory(0);

const clientCalls = {
  verify: 0,
  grant: 0,
};
const adApi = {
  verifyReward: async () => {
    clientCalls.verify += 1;
    return {
      ok: true,
      data: {
        eligible: true,
        rewardId,
        adScene: REWARDED_VIDEO_DOUBLE_SCENE,
        watchId: "client_watch_completed",
        grantPreview: {
          items: memoryState.rewards[0].items,
          rewardText: "训练点 +18",
        },
      },
    };
  },
  grantReward: async (request) => {
    clientCalls.grant += 1;
    assert.equal(request.watchId, "client_watch_completed");
    return {
      ok: true,
      data: {
        grantStatus: "granted",
        grant: {
          id: "ad_grant_client",
          rewardId,
          adScene: REWARDED_VIDEO_DOUBLE_SCENE,
          items: memoryState.rewards[0].items,
        },
        inventory: {
          id: `inventory_${userId}`,
          userId,
          balances: {
            training_point: 18,
          },
          itemIds: [],
          createdAt: now,
          updatedAt: now,
        },
      },
    };
  },
};
const completedController = new RewardedVideoDoubleRewardController({
  adApi,
  videoAd: {
    showRewardedVideo: async () => ({
      completed: true,
    }),
  },
});
const completedClientResult = await completedController.requestDoubleReward(
  memoryState.rewards[0],
);
assert.equal(completedClientResult.status, "granted");
assert.equal(completedClientResult.inventory?.balances.training_point, 18);
assert.deepEqual(clientCalls, {
  verify: 1,
  grant: 1,
});

clientCalls.verify = 0;
clientCalls.grant = 0;
const closedController = new RewardedVideoDoubleRewardController({
  adApi,
  videoAd: {
    showRewardedVideo: async () => ({
      completed: false,
      reason: "closed",
    }),
  },
});
const closedClientResult = await closedController.requestDoubleReward(
  memoryState.rewards[0],
);
assert.equal(closedClientResult.status, "not_completed");
assert.deepEqual(clientCalls, {
  verify: 1,
  grant: 0,
});

clientCalls.verify = 0;
clientCalls.grant = 0;
const failedController = new RewardedVideoDoubleRewardController({
  adApi,
  videoAd: {
    showRewardedVideo: async () => ({
      completed: false,
      reason: "load_failed",
      message: "ad load failed",
    }),
  },
});
const failedClientResult = await failedController.requestDoubleReward(
  memoryState.rewards[0],
);
assert.equal(failedClientResult.status, "ad_failed");
assert.deepEqual(clientCalls, {
  verify: 1,
  grant: 0,
});

clientCalls.verify = 0;
clientCalls.grant = 0;
const rejectedAdController = new RewardedVideoDoubleRewardController({
  adApi,
  videoAd: {
    showRewardedVideo: async () => {
      throw new Error("rewarded video show failed");
    },
  },
});
const rejectedAdResult = await rejectedAdController.requestDoubleReward(
  memoryState.rewards[0],
);
assert.equal(rejectedAdResult.status, "ad_failed");
assert.deepEqual(clientCalls, {
  verify: 1,
  grant: 0,
});

let capturedAdUnitId = "";
let closeHandler = null;
const wxCompletedAdapter = new WxRewardedVideoAdapter({
  adUnitId: "adunit_m12_double",
  wxApi: {
    createRewardedVideoAd: (options) => {
      capturedAdUnitId = options.adUnitId;
      return {
        onClose: (handler) => {
          closeHandler = handler;
        },
        onError: () => {},
        show: async () => {
          queueMicrotask(() => closeHandler?.({ isEnded: true }));
        },
      };
    },
  },
});
const wxCompletedResult = await wxCompletedAdapter.showRewardedVideo({
  rewardId,
  adScene: REWARDED_VIDEO_DOUBLE_SCENE,
  watchId: "watch_wx_completed",
});
assert.equal(capturedAdUnitId, "adunit_m12_double");
assert.equal(wxCompletedResult.completed, true);

closeHandler = null;
const wxClosedAdapter = new WxRewardedVideoAdapter({
  adUnitId: "adunit_m12_double",
  wxApi: {
    createRewardedVideoAd: () => ({
      onClose: (handler) => {
        closeHandler = handler;
      },
      onError: () => {},
      show: async () => {
        queueMicrotask(() => closeHandler?.({ isEnded: false }));
      },
    }),
  },
});
const wxClosedResult = await wxClosedAdapter.showRewardedVideo({
  rewardId,
  adScene: REWARDED_VIDEO_DOUBLE_SCENE,
  watchId: "watch_wx_closed",
});
assert.equal(wxClosedResult.completed, false);
assert.equal(wxClosedResult.reason, "closed");

const wxUnavailableAdapter = new WxRewardedVideoAdapter({
  adUnitId: "adunit_m12_double",
  wxApi: {},
});
const wxUnavailableResult = await wxUnavailableAdapter.showRewardedVideo({
  rewardId,
  adScene: REWARDED_VIDEO_DOUBLE_SCENE,
  watchId: "watch_wx_unavailable",
});
assert.equal(wxUnavailableResult.completed, false);
assert.equal(wxUnavailableResult.reason, "unavailable");

assert.equal(
  canShowSettlementDoubleReward({
    ...memoryState.rewards[0],
    sourceType: "starter_grant",
  }),
  false,
);

console.log("M12 rewarded video double reward passed");
