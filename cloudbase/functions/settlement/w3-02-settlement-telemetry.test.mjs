import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const settlementFunction = require("./index.js");
const telemetryFunction = require("../telemetry/index.js");
const {
  memoryState,
  resetMemoryStore,
} = require("../_shared/store.js");

const now = "2026-05-17T10:00:00.000Z";
const context = {
  requestId: "req_w3_settlement_telemetry",
};

resetMemoryStore();
telemetryFunction.resetTelemetryEvents();

memoryState.matches = [
  {
    id: "match_w3_telemetry",
    status: "finished",
    score: {
      home: 1,
      away: 0,
      outcome: "home_win",
    },
    result: {
      specialEvents: [],
    },
    createdAt: now,
    updatedAt: now,
  },
];
memoryState.predictions = [
  {
    id: "prediction_w3_telemetry",
    userId: "user_w3_telemetry",
    playerId: "player_w3_telemetry",
    matchId: "match_w3_telemetry",
    level: "L1",
    pick: {
      level: "L1",
      outcome: "home_win",
    },
    status: "submitted",
    submittedAt: now,
    createdAt: now,
    updatedAt: now,
  },
];

const settled = await settlementFunction.main(
  {
    __store: "memory",
    __mockSystem: true,
    __mockNow: now,
    action: "settleMatch",
    matchId: "match_w3_telemetry",
  },
  context,
);

assert.equal(settled.ok, true);
assert.equal(settled.data.settledCount, 1);

const events = telemetryFunction.getTelemetryEvents();
assert.equal(events.length, 1);
assert.equal(events[0].eventName, "settlement_triggered");
assert.deepEqual(events[0].payload, {
  matchId: "match_w3_telemetry",
  settledCount: 1,
  skippedCount: 0,
  failedCount: 0,
  rewardCount: 1,
  idempotent: false,
  requestId: "req_w3_settlement_telemetry",
});

const repeated = await settlementFunction.main(
  {
    __store: "memory",
    __mockSystem: true,
    __mockNow: now,
    action: "settleMatch",
    matchId: "match_w3_telemetry",
  },
  context,
);

assert.equal(repeated.ok, true);
assert.equal(repeated.data.idempotent, true);

const repeatedEvents = telemetryFunction.getTelemetryEvents();
assert.equal(repeatedEvents.length, 2);
assert.equal(repeatedEvents[1].payload.idempotent, true);
assert.equal(repeatedEvents[1].payload.skippedCount, 1);

console.log("W3 settlement telemetry passed");
