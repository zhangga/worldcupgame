import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const predictionFunction = require("./index.js");
const matchFunction = require("../match/index.js");
const {
  resetMockStore,
  state,
} = require("../match/mock-store.js");

const mockContext = {
  requestId: "req_w3_01_prediction_guard",
};
const baseEvent = {
  __mockOpenid: "openid_w3_01_prediction_guard",
  __mockNow: "2026-04-28T02:00:00.000Z",
};
const userId = "user_openid_w3_01_prediction_guard";

resetMockStore();
state.securityReviewLogs = [];

const guardedMatch = state.matches.find((match) => match.id === "match_mock_001");
assert.ok(guardedMatch, "mock match should exist");
guardedMatch.status = "live";
guardedMatch.lockAt = "2026-04-28T03:00:00.000Z";

const detail = await matchFunction.main(
  {
    ...baseEvent,
    action: "getDetail",
    matchId: guardedMatch.id,
  },
  mockContext,
);

assert.equal(detail.ok, true);
assert.equal(
  detail.data.canSubmitPrediction,
  false,
  "non-scheduled matches should never advertise prediction submission",
);

const submit = await predictionFunction.main(
  {
    ...baseEvent,
    action: "submit",
    matchId: guardedMatch.id,
    playerId: "player_w3_01_prediction_guard",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
  },
  mockContext,
);

assert.equal(submit.ok, false);
assert.equal(submit.errorCode, "MATCH_LOCKED");
assert.equal(submit.message, "比赛已锁盘");
assert.equal(state.predictions.length, 0);
assert.equal(state.securityReviewLogs.length, 1);
assert.equal(state.securityReviewLogs[0].operation, "prediction_submit_guard");
assert.equal(state.securityReviewLogs[0].reason, "match_status_not_predictable");
assert.equal(state.securityReviewLogs[0].requestId, mockContext.requestId);
assert.equal(state.securityReviewLogs[0].userId, userId);
assert.equal(state.securityReviewLogs[0].matchId, guardedMatch.id);
assert.equal(state.securityReviewLogs[0].matchStatus, "live");

console.log("W3-01 prediction submit guards passed");
