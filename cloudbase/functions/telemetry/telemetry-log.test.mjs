import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const telemetryFunction = require("./index.js");

const mockContext = {
  requestId: "req_t12_telemetry",
};

telemetryFunction.resetTelemetryEvents();

const validLog = await telemetryFunction.main(
  {
    action: "log",
    __mockOpenid: "openid_t12_user",
    __mockNow: "2026-05-08T09:30:00.000Z",
    eventName: "prediction_error",
    payload: {
      matchId: "match_mock_001",
      playerId: "player_mock_001",
      level: "L1",
      errorCode: "MATCH_LOCKED",
      requestId: "req_prediction_submit",
      openid: "raw_openid_should_not_persist",
      phone: "13800000000",
      email: "tester@example.com",
    },
  },
  mockContext,
);

assert.equal(validLog.ok, true);
assert.equal(validLog.requestId, "req_t12_telemetry");
assert.equal(validLog.data.accepted, true);
assert.equal(validLog.data.event.eventName, "prediction_error");
assert.equal(validLog.data.event.userId, "user_openid_t12_user");
assert.equal(validLog.data.event.recordedAt, "2026-05-08T09:30:00.000Z");
assert.deepEqual(validLog.data.event.payload, {
  matchId: "match_mock_001",
  playerId: "player_mock_001",
  level: "L1",
  errorCode: "MATCH_LOCKED",
  requestId: "req_prediction_submit",
});

const storedEvents = telemetryFunction.getTelemetryEvents();

assert.equal(storedEvents.length, 1);
assert.deepEqual(storedEvents[0], validLog.data.event);

const invalidEvent = await telemetryFunction.main(
  {
    action: "log",
    eventName: "phone_collected",
    payload: {},
  },
  mockContext,
);

assert.equal(invalidEvent.ok, false);
assert.equal(invalidEvent.errorCode, "REQUEST_INVALID");

const w3Event = await telemetryFunction.main(
  {
    action: "log",
    __mockOpenid: "openid_t12_user",
    eventName: "group_share_opened",
    payload: {
      userId: "user_openid_t12_user",
      playerId: "player_t12",
      matchId: "match_t12",
      sourceGroupKey: "group_hash_t12",
      source: "group_prediction_card",
      groupName: "完整群名不应写入",
      openid: "raw_openid_should_not_persist",
    },
  },
  mockContext,
);

assert.equal(w3Event.ok, true);
assert.deepEqual(w3Event.data.event.payload, {
  userId: "user_openid_t12_user",
  playerId: "player_t12",
  matchId: "match_t12",
  sourceGroupKey: "group_hash_t12",
  source: "group_prediction_card",
});

const missingName = await telemetryFunction.main(
  {
    action: "log",
    payload: {},
  },
  mockContext,
);

assert.equal(missingName.ok, false);
assert.equal(missingName.errorCode, "REQUEST_INVALID");
