import assert from "node:assert/strict";

const {
  MockTelemetryTransport,
  Telemetry,
} = await import("../../../../client/assets/scripts/services/telemetry/TelemetryService.ts");

const transport = new MockTelemetryTransport({
  print: false,
});
const telemetry = new Telemetry({
  transport,
  now: () => "2026-05-08T09:45:00.000Z",
});

const result = await telemetry.track("player_created", {
  userId: "user_mock_001",
  playerId: "player_mock_001",
  templateId: "balanced_rookie",
  nickname: "测试用户",
  openid: "raw_openid_should_not_persist",
  phone: "13800000000",
});

assert.equal(result.ok, true);
assert.equal(result.data?.accepted, true);
assert.equal(result.data?.event.eventName, "player_created");
assert.equal(result.data?.event.clientTime, "2026-05-08T09:45:00.000Z");
assert.deepEqual(result.data?.event.payload, {
  userId: "user_mock_001",
  playerId: "player_mock_001",
  templateId: "balanced_rookie",
  nickname: "测试用户",
});

const bufferedEvents = transport.getBufferedEvents();

assert.equal(bufferedEvents.length, 1);
assert.deepEqual(bufferedEvents[0], result.data?.event);

const invalidResult = await telemetry.track("phone_collected", {});

assert.equal(invalidResult.ok, false);
assert.equal(invalidResult.errorCode, "REQUEST_INVALID");
