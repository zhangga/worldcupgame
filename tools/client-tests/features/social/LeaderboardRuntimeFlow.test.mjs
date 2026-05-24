import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const repoRoot = process.cwd();

const {
  formatLeaderboardDisplay,
  formatLeaderboardFailureMessage,
  toLeaderboardViewModel,
} = await import("../../../../client/assets/scripts/features/social/LeaderboardViewModel.ts");

const now = "2026-05-18T11:00:00.000Z";

const rankScoreBoard = toLeaderboardViewModel({
  boardId: "leaderboard_world_rankScore_2026-05-18",
  scope: "world",
  scoreType: "rankScore",
  dateKey: "2026-05-18",
  timezone: "Asia/Shanghai",
  entries: [
    {
      rank: 1,
      userId: "user_top",
      playerId: "player_top",
      displayName: "海风射手",
      score: 1280,
      rankLabel: "主力",
      profileMode: "authorized",
      updatedAt: now,
    },
    {
      rank: 2,
      userId: "user_second",
      playerId: "player_second",
      displayName: "",
      playerName: "浪花中场",
      score: 990,
      bestLevel: "L3",
      updatedAt: now,
    },
  ],
  myEntry: {
    rank: 8,
    userId: "user_self",
    playerId: "player_self",
    displayName: "我的前锋",
    score: 760,
    rankLabel: "预备队",
  },
  totalCount: 24,
  rankSource: "cached_daily",
  updatedAt: now,
});

assert.equal(rankScoreBoard.title, "全服段位分每日榜");
assert.equal(rankScoreBoard.rows.length, 2);
assert.equal(rankScoreBoard.rows[0].displayText, "1. 海风射手 · 主力 · 1280分");
assert.equal(rankScoreBoard.rows[1].displayText, "2. 浪花中场 · L3 · 990分");
assert.equal(rankScoreBoard.myRankText, "我的名次 8 · 我的前锋 · 760分");
assert.equal(rankScoreBoard.totalCountText, "共 24 人");
assert.equal(formatLeaderboardDisplay(rankScoreBoard).includes("cached_daily"), false);

const friendsUnavailable = toLeaderboardViewModel({
  scope: "friends",
  scoreType: "rankScore",
  dateKey: "2026-05-18",
  entries: [],
  rankSource: "mock_unavailable",
  updatedAt: now,
});

assert.equal(friendsUnavailable.rows.length, 0);
assert.equal(
  formatLeaderboardDisplay(friendsUnavailable),
  "好友榜即将开启，先看全服每日榜",
);

const teamUnavailable = toLeaderboardViewModel({
  scope: "team",
  scoreType: "predictionScore",
  dateKey: "2026-05-18",
  entries: [],
  rankSource: "mock_unavailable",
  emptyText: "战队榜暂未开放，MVP 先保留入口",
  updatedAt: now,
});

assert.equal(
  formatLeaderboardDisplay(teamUnavailable),
  "战队榜暂未开放，先看全服每日榜",
);
assert.doesNotMatch(
  formatLeaderboardDisplay(teamUnavailable),
  /MVP|mock|placeholder|占位|debug|调试/i,
);

assert.equal(
  formatLeaderboardFailureMessage({
    errorCode: "INTERNAL_ERROR",
    message: "leaderboards collection stack trace",
  }),
  "榜单暂时加载失败，请稍后再试；预测和成长流程不受影响",
);
assert.doesNotMatch(
  formatLeaderboardFailureMessage({
    errorCode: "INTERNAL_ERROR",
    message: "leaderboards collection stack trace",
  }),
  /leaderboards|collection|stack|trace|mock|debug|调试/i,
);

const leaderboardEntrySource = await readFile(
  path.join(
    repoRoot,
    "client/assets/scripts/features/social/LeaderboardMvpEntry.ts",
  ),
  "utf8",
);

assert.match(leaderboardEntrySource, /formatLeaderboardFailureMessage/);
assert.doesNotMatch(
  leaderboardEntrySource,
  /response\.message\s*\|\|\s*"读取排行榜失败"/,
);

console.log("LeaderboardRuntimeFlow passed");
