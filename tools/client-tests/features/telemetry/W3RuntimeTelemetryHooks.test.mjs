import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const {
  trackAppStarted,
  trackCriticalError,
  trackScheduleViewed,
} = await import("../../../../client/assets/scripts/app/AppTelemetry.ts");
const {
  trackGroupShareOpened,
  trackLeaderboardViewed,
  trackPkReportViewed,
  trackPosterGenerated,
} = await import("../../../../client/assets/scripts/features/social/SocialTelemetry.ts");
const { trackRewardedVideoCompleted } = await import(
  "../../../../client/assets/scripts/features/monetization/MonetizationTelemetry.ts"
);
const { trackRewardClaimed } = await import(
  "../../../../client/assets/scripts/features/settlement/SettlementTelemetry.ts"
);

function createTelemetryRecorder() {
  const events = [];

  return {
    events,
    tracker: {
      track: async (eventName, payload) => {
        events.push({ eventName, payload });
        return { ok: true, requestId: "w3_runtime_hook_test" };
      },
    },
  };
}

const appTelemetry = createTelemetryRecorder();
await trackAppStarted(
  {
    userId: "user_001",
    route: "match_center",
    clientVersion: "v1-local",
    environment: "client:gray",
    channel: "wechat_devtools",
    openid: "raw_openid_should_not_persist",
  },
  appTelemetry.tracker,
);
await trackScheduleViewed(
  {
    userId: "user_001",
    playerId: "player_001",
    matchCount: 4,
    dateKey: "2026-06-11",
    source: "today_schedule",
    location: "Shanghai should not persist",
  },
  appTelemetry.tracker,
);
await trackCriticalError(
  {
    userId: "user_001",
    playerId: "player_001",
    surface: "bootstrap",
    errorCode: "AUTH_REQUIRED",
    severity: "error",
    recoverable: false,
    requestId: "req_boot_fail",
    stack: "stack should not persist",
  },
  appTelemetry.tracker,
);

assert.deepEqual(appTelemetry.events, [
  {
    eventName: "app_started",
    payload: {
      userId: "user_001",
      route: "match_center",
      clientVersion: "v1-local",
      environment: "client:gray",
      channel: "wechat_devtools",
    },
  },
  {
    eventName: "schedule_viewed",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      matchCount: 4,
      dateKey: "2026-06-11",
      source: "today_schedule",
    },
  },
  {
    eventName: "critical_error",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      surface: "bootstrap",
      errorCode: "AUTH_REQUIRED",
      severity: "error",
      recoverable: false,
      requestId: "req_boot_fail",
    },
  },
]);

const socialTelemetry = createTelemetryRecorder();
await trackPosterGenerated(
  {
    userId: "user_001",
    playerId: "player_001",
    templateId: "poster_promotion_static",
    posterId: "poster_runtime_001",
    status: "success",
    avatarUrl: "https://example.com/raw-avatar.png",
  },
  socialTelemetry.tracker,
);
await trackGroupShareOpened(
  {
    userId: "user_001",
    playerId: "player_001",
    matchId: "match_001",
    sourceGroupKey: "group_hash_001",
    source: "group_prediction_card",
    groupName: "完整群名不应进入埋点",
  },
  socialTelemetry.tracker,
);
await trackPkReportViewed(
  {
    userId: "user_001",
    playerId: "player_001",
    opponentPlayerId: "player_002",
    opponentSource: "leaderboard",
    result: "left",
    opponentAvatarUrl: "https://example.com/opponent.png",
  },
  socialTelemetry.tracker,
);
await trackLeaderboardViewed(
  {
    userId: "user_001",
    playerId: "player_001",
    scope: "world",
    scoreType: "rankScore",
    dateKey: "2026-06-11",
    avatarUrl: "https://example.com/raw-avatar.png",
  },
  socialTelemetry.tracker,
);

assert.deepEqual(socialTelemetry.events, [
  {
    eventName: "poster_generated",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      templateId: "poster_promotion_static",
      posterId: "poster_runtime_001",
      status: "success",
    },
  },
  {
    eventName: "group_share_opened",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      matchId: "match_001",
      sourceGroupKey: "group_hash_001",
      source: "group_prediction_card",
    },
  },
  {
    eventName: "pk_report_viewed",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      opponentPlayerId: "player_002",
      opponentSource: "leaderboard",
      result: "left",
    },
  },
  {
    eventName: "leaderboard_viewed",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      scope: "world",
      scoreType: "rankScore",
      dateKey: "2026-06-11",
    },
  },
]);

const monetizationTelemetry = createTelemetryRecorder();
await trackRewardedVideoCompleted(
  {
    userId: "user_001",
    rewardId: "reward_001",
    adScene: "settlement_double_reward",
    watchStatus: "completed",
    requestId: "req_ad_001",
    wxOpenid: "raw_openid_should_not_persist",
  },
  monetizationTelemetry.tracker,
);

assert.deepEqual(monetizationTelemetry.events, [
  {
    eventName: "rewarded_video_completed",
    payload: {
      userId: "user_001",
      rewardId: "reward_001",
      adScene: "settlement_double_reward",
      watchStatus: "completed",
      requestId: "req_ad_001",
    },
  },
]);

const settlementTelemetry = createTelemetryRecorder();
await trackRewardClaimed(
  {
    userId: "user_001",
    playerId: "player_001",
    rewardId: "reward_001",
    settlementId: "settlement_001",
    trainingPoint: 18,
    coin: 0,
    requestId: "req_claim_001",
    realName: "不应写入埋点",
  },
  settlementTelemetry.tracker,
);

assert.deepEqual(settlementTelemetry.events, [
  {
    eventName: "reward_claimed",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      rewardId: "reward_001",
      settlementId: "settlement_001",
      trainingPoint: 18,
      coin: 0,
      requestId: "req_claim_001",
    },
  },
]);

const repoRoot = process.cwd();
const sourceChecks = [
  {
    file: "client/assets/scripts/app/AppBootstrap.ts",
    patterns: [
      /trackAppStarted/,
      /trackScheduleViewed/,
      /trackCriticalError/,
    ],
  },
  {
    file: "client/assets/scripts/features/social/PosterMvpEntry.ts",
    patterns: [/trackPosterGenerated/],
  },
  {
    file: "client/assets/scripts/features/social/GroupPredictionMvpEntry.ts",
    patterns: [/trackGroupShareOpened/],
  },
  {
    file: "client/assets/scripts/features/social/FriendPkMvpEntry.ts",
    patterns: [/trackPkReportViewed/],
  },
  {
    file: "client/assets/scripts/features/social/LeaderboardMvpEntry.ts",
    patterns: [/trackLeaderboardViewed/],
  },
  {
    file: "client/assets/scripts/features/monetization/RewardedVideoDoubleReward.ts",
    patterns: [/trackRewardedVideoCompleted/],
  },
  {
    file: "client/assets/scripts/features/settlement/SettlementClaimController.ts",
    patterns: [/trackRewardClaimed/],
  },
];

for (const check of sourceChecks) {
  const source = await readFile(path.join(repoRoot, check.file), "utf8");

  for (const pattern of check.patterns) {
    assert.match(source, pattern, `${check.file} should call ${pattern}`);
  }
}

console.log("W3 runtime telemetry hooks passed");
