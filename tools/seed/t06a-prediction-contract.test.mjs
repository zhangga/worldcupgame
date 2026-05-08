import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const predictionFunction = require("../../cloudbase/functions/prediction/index.js");
const { resetMockStore } = require("../../cloudbase/functions/match/mock-store.js");

const mockContext = {
  requestId: "req_t06a_contract",
};

const baseEvent = {
  __mockOpenid: "openid_t06a_user",
  __mockNow: "2026-04-28T02:00:00.000Z",
};

function submit(payload, overrides = {}) {
  return predictionFunction.main(
    {
      ...baseEvent,
      ...overrides,
      action: "submit",
      ...payload,
    },
    mockContext,
  );
}

resetMockStore();

const l1 = await submit({
  matchId: "match_mock_001",
  playerId: "player_t06a_user",
  level: "L1",
  pick: {
    level: "L1",
    outcome: "home_win",
  },
});

assert.equal(l1.ok, true);
assert.equal(l1.data.prediction.level, "L1");
assert.deepEqual(l1.data.prediction.pick, {
  level: "L1",
  outcome: "home_win",
});

const l2 = await submit({
  matchId: "match_mock_001",
  playerId: "player_t06a_user",
  level: "L2",
  pick: {
    level: "L2",
    outcome: "home_win",
    homeScore: 2,
    awayScore: 1,
  },
});

assert.equal(l2.ok, true);
assert.equal(l2.data.prediction.level, "L2");
assert.deepEqual(l2.data.prediction.pick, {
  level: "L2",
  outcome: "home_win",
  homeScore: 2,
  awayScore: 1,
});

const l3 = await submit({
  matchId: "match_mock_001",
  playerId: "player_t06a_user",
  level: "L3",
  pick: {
    level: "L3",
    outcome: "draw",
    homeScore: 1,
    awayScore: 1,
    specialEvent: "red_card",
  },
});

assert.equal(l3.ok, true);
assert.equal(l3.data.prediction.level, "L3");
assert.deepEqual(l3.data.prediction.pick, {
  level: "L3",
  outcome: "draw",
  homeScore: 1,
  awayScore: 1,
  specialEvent: "red_card",
});

const superPick = await submit({
  matchId: "match_mock_001",
  playerId: "player_t06a_user",
  level: "SUPER",
  pick: {
    level: "SUPER",
    outcome: "away_win",
    homeScore: 0,
    awayScore: 2,
    specialEvent: "late_goal",
    confidenceTag: "last_10_minutes",
  },
});

assert.equal(superPick.ok, true);
assert.equal(superPick.data.prediction.level, "SUPER");
assert.deepEqual(superPick.data.prediction.pick, {
  level: "SUPER",
  outcome: "away_win",
  homeScore: 0,
  awayScore: 2,
  specialEvent: "late_goal",
  confidenceTag: "last_10_minutes",
});

const duplicate = await submit({
  matchId: "match_mock_001",
  playerId: "player_t06a_user",
  level: "L2",
  pick: {
    level: "L2",
    outcome: "draw",
    homeScore: 0,
    awayScore: 0,
  },
});

assert.equal(duplicate.ok, false);
assert.equal(duplicate.errorCode, "PREDICTION_DUPLICATE");

const invalidScore = await submit({
  matchId: "match_mock_002",
  playerId: "player_t06a_user",
  level: "L2",
  pick: {
    level: "L2",
    outcome: "home_win",
    homeScore: 0,
    awayScore: 1,
  },
});

assert.equal(invalidScore.ok, false);
assert.equal(invalidScore.errorCode, "PREDICTION_INVALID");

const disabledEvent = await submit({
  matchId: "match_mock_002",
  playerId: "player_t06a_user",
  level: "L3",
  pick: {
    level: "L3",
    outcome: "home_win",
    homeScore: 3,
    awayScore: 0,
    specialEvent: "penalty_awarded",
  },
});

assert.equal(disabledEvent.ok, false);
assert.equal(disabledEvent.errorCode, "PREDICTION_INVALID");

const mvpEvent = await submit({
  matchId: "match_mock_002",
  playerId: "player_t06a_user",
  level: "SUPER",
  pick: {
    level: "SUPER",
    outcome: "home_win",
    homeScore: 2,
    awayScore: 0,
    specialEvent: "mvp",
  },
});

assert.equal(mvpEvent.ok, false);
assert.equal(mvpEvent.errorCode, "PREDICTION_INVALID");

const locked = await submit({
  matchId: "match_mock_004",
  playerId: "player_t06a_user",
  level: "SUPER",
  pick: {
    level: "SUPER",
    outcome: "draw",
    homeScore: 1,
    awayScore: 1,
    specialEvent: "clean_sheet",
  },
});

assert.equal(locked.ok, false);
assert.equal(locked.errorCode, "MATCH_LOCKED");

console.log("T06A prediction contract passed");
