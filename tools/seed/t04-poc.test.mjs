import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const matchFunction = require("../../cloudbase/functions/match/index.js");
const predictionFunction = require("../../cloudbase/functions/prediction/index.js");
const { resetMockStore } = require("../../cloudbase/functions/match/mock-store.js");

const mockContext = {
  requestId: "req_t04_poc",
};

const baseEvent = {
  __mockOpenid: "openid_t04_user",
  __mockNow: "2026-04-28T02:00:00.000Z",
};

resetMockStore();

const today = await matchFunction.main(
  {
    ...baseEvent,
    action: "getToday",
    timezone: "Asia/Shanghai",
  },
  mockContext,
);

assert.equal(today.ok, true);
assert.equal(today.data.matches.length, 4);
assert.equal(today.data.serverTime, baseEvent.__mockNow);

const wrappedDetail = await matchFunction.main(
  {
    __mockOpenid: baseEvent.__mockOpenid,
    __mockNow: baseEvent.__mockNow,
    data: {
      action: "getDetail",
      matchId: "match_mock_001",
    },
  },
  mockContext,
);

assert.equal(wrappedDetail.ok, true);
assert.equal(wrappedDetail.data.match.id, "match_mock_001");

const submit = await predictionFunction.main(
  {
    ...baseEvent,
    action: "submit",
    matchId: "match_mock_001",
    playerId: "player_t04_user",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
  },
  mockContext,
);

assert.equal(submit.ok, true);
assert.equal(submit.data.prediction.level, "L1");
assert.equal(submit.data.prediction.pick.outcome, "home_win");

const duplicate = await predictionFunction.main(
  {
    ...baseEvent,
    action: "submit",
    matchId: "match_mock_001",
    playerId: "player_t04_user",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "away_win",
    },
  },
  mockContext,
);

assert.equal(duplicate.ok, false);
assert.equal(duplicate.errorCode, "PREDICTION_DUPLICATE");

const locked = await predictionFunction.main(
  {
    ...baseEvent,
    action: "submit",
    matchId: "match_mock_004",
    playerId: "player_t04_user",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "draw",
    },
  },
  mockContext,
);

assert.equal(locked.ok, false);
assert.equal(locked.errorCode, "MATCH_LOCKED");

const l2Submit = await predictionFunction.main(
  {
    ...baseEvent,
    action: "submit",
    matchId: "match_mock_002",
    playerId: "player_t04_user",
    level: "L2",
    pick: {
      level: "L2",
      outcome: "home_win",
      homeScore: 2,
      awayScore: 1,
    },
  },
  mockContext,
);

assert.equal(l2Submit.ok, true);
assert.equal(l2Submit.data.prediction.level, "L2");
assert.deepEqual(l2Submit.data.prediction.pick, {
  level: "L2",
  outcome: "home_win",
  homeScore: 2,
  awayScore: 1,
});

const missingMatch = await predictionFunction.main(
  {
    ...baseEvent,
    action: "submit",
    matchId: "match_missing",
    playerId: "player_t04_user",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
  },
  mockContext,
);

assert.equal(missingMatch.ok, false);
assert.equal(missingMatch.errorCode, "MATCH_NOT_FOUND");

const mine = await predictionFunction.main(
  {
    ...baseEvent,
    action: "listMine",
  },
  mockContext,
);

assert.equal(mine.ok, true);
assert.equal(mine.data.predictions.length, 2);

console.log("T04 POC passed");
