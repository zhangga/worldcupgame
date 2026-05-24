import assert from "node:assert/strict";

const {
  TELEMETRY_EVENT_NAMES,
  sanitizeTelemetryPayload,
} = await import("../../../../client/assets/scripts/services/telemetry/TelemetryService.ts");

const requiredW3Events = [
  "app_started",
  "schedule_viewed",
  "poster_generated",
  "group_share_opened",
  "pk_report_viewed",
  "leaderboard_viewed",
  "rewarded_video_completed",
  "critical_error",
];

for (const eventName of requiredW3Events) {
  assert.equal(
    TELEMETRY_EVENT_NAMES.includes(eventName),
    true,
    `W3 telemetry coverage should include ${eventName}`,
  );
}

assert.deepEqual(
  sanitizeTelemetryPayload("poster_generated", {
    userId: "user_mock_001",
    playerId: "player_mock_001",
    templateId: "poster_promotion_static",
    posterId: "poster_001",
    status: "success",
    openid: "raw_openid_should_not_persist",
    avatarUrl: "https://example.com/avatar.png",
  }),
  {
    userId: "user_mock_001",
    playerId: "player_mock_001",
    templateId: "poster_promotion_static",
    posterId: "poster_001",
    status: "success",
  },
);

assert.deepEqual(
  sanitizeTelemetryPayload("group_share_opened", {
    userId: "user_mock_001",
    matchId: "match_001",
    sourceGroupKey: "mock_group_summer_cup",
    groupName: "真实群名不应写入",
    source: "group_prediction_card",
  }),
  {
    userId: "user_mock_001",
    matchId: "match_001",
    sourceGroupKey: "mock_group_summer_cup",
    source: "group_prediction_card",
  },
);

assert.deepEqual(
  sanitizeTelemetryPayload("critical_error", {
    userId: "not_internal_openid",
    surface: "match_detail",
    errorCode: "MATCH_LOCKED",
    severity: "warn",
    recoverable: true,
    stack: "stack should be dropped",
    phone: "13800000000",
  }),
  {
    surface: "match_detail",
    errorCode: "MATCH_LOCKED",
    severity: "warn",
    recoverable: true,
  },
);

assert.deepEqual(
  sanitizeTelemetryPayload("rewarded_video_completed", {
    userId: "user_mock_001",
    rewardId: "reward_001",
    adScene: "settlement_double_reward",
    watchStatus: "completed",
    requestId: "req_ad_001",
    wxOpenid: "raw_openid_should_not_persist",
  }),
  {
    userId: "user_mock_001",
    rewardId: "reward_001",
    adScene: "settlement_double_reward",
    watchStatus: "completed",
    requestId: "req_ad_001",
  },
);

console.log("W3 telemetry coverage passed");
