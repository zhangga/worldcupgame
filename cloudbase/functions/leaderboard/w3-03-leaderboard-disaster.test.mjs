import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const leaderboardFunction = require("./index.js");

const now = "2026-05-18T10:30:00.000Z";
const context = {
  requestId: "req_w303_leaderboard_disaster",
  __cloudbaseDb: createFailingLeaderboardDb(),
};

function createFailingLeaderboardDb() {
  return {
    collection: (collectionName) => ({
      where: () => ({
        limit: () => ({
          get: async () => {
            throw new Error(`${collectionName} collection unavailable`);
          },
        }),
      }),
    }),
  };
}

let response;

try {
  response = await leaderboardFunction.main(
    {
      __store: "cloudbase",
      __mockOpenid: "openid_w303_leaderboard",
      __mockNow: now,
      action: "getDaily",
      scope: "world",
      scoreType: "rankScore",
      dateKey: "2026-05-18",
    },
    context,
  );
} catch (error) {
  response = {
    ok: "threw",
    error,
  };
}

assert.equal(response.ok, true);
assert.equal(response.data.rankSource, "degraded_unavailable");
assert.equal(response.data.degraded, true);
assert.equal(response.data.degradedReason, "leaderboard_unavailable");
assert.equal(response.data.entries.length, 0);
assert.equal(response.data.totalCount, 0);
assert.match(response.data.emptyText, /榜单暂时加载失败/);
assert.equal(response.data.dateKey, "2026-05-18");
assert.equal(response.requestId, context.requestId);

console.log("W3-03 leaderboard disaster path passed");
