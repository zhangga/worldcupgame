import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const leaderboardFunction = require("./index.js");
const {
  createStore,
  resetMemoryStore,
} = require("../_shared/store.js");
const {
  formatLeaderboardDisplay,
  toLeaderboardViewModel,
} = await import("../../../client/assets/scripts/features/social/LeaderboardViewModel.ts");

const mockContext = {
  requestId: "req_m11_leaderboard",
};
const now = "2026-05-11T08:00:00.000Z";
const dateKey = "2026-05-11";

function makePlayer(index, overrides = {}) {
  const userId = overrides.userId || `user_m11_${index}`;
  const playerId = overrides.playerId || `player_m11_${index}`;

  return {
    id: playerId,
    userId,
    name: overrides.name || `夏日球员${index}`,
    templateId: "balanced_rookie",
    appearance: {
      templateId: "balanced_rookie",
    },
    attributes: {
      attack: 12,
      defense: 12,
      technique: 12,
      stamina: 12,
      mentality: 12,
    },
    rank: overrides.rank || "reserve",
    rankScore: overrides.rankScore ?? 1000 - index,
    totalTrainingPointsSpent: overrides.totalTrainingPointsSpent ?? 0,
    profileAuthorized: overrides.profileAuthorized,
    profile: overrides.profile,
    createdAt: now,
    updatedAt: now,
  };
}

async function seedRankScorePlayers() {
  const store = createStore({ __store: "memory" }, mockContext);

  for (let index = 1; index <= 55; index += 1) {
    await store.upsertPlayer(makePlayer(index));
  }

  await store.upsertPlayer(
    makePlayer(1, {
      name: "榜首球员名",
      profileAuthorized: true,
      profile: {
        nickname: "授权榜首",
        avatarUrl: "https://example.com/avatar-first.png",
      },
      rank: "starter",
      rankScore: 2000,
    }),
  );
  await store.upsertPlayer(
    makePlayer(2, {
      name: "静默中场",
      profileAuthorized: false,
      profile: {
        nickname: "不应展示的昵称",
        avatarUrl: "https://example.com/private-avatar.png",
      },
      rankScore: 1990,
    }),
  );
  await store.upsertPlayer(
    makePlayer(52, {
      userId: "user_openid_m11_me",
      playerId: "player_m11_me",
      name: "我的门将",
      rank: "training_camp",
      rankScore: 949,
    }),
  );
}

function makePrediction(index, overrides = {}) {
  return {
    id: overrides.id || `prediction_m11_${index}`,
    userId: overrides.userId || `user_m11_${index}`,
    playerId: overrides.playerId || `player_m11_${index}`,
    matchId: overrides.matchId || "match_mock_001",
    level: overrides.level || "L1",
    pick: {
      level: overrides.level || "L1",
      outcome: "home_win",
    },
    status: "settled",
    settlementResult: overrides.settlementResult,
    submittedAt: overrides.submittedAt || now,
    createdAt: overrides.submittedAt || now,
    updatedAt: overrides.submittedAt || now,
  };
}

async function seedPredictionScoreData() {
  const store = createStore({ __store: "memory" }, mockContext);

  await store.upsertPlayer(
    makePlayer(80, {
      userId: "user_m11_prediction_top",
      playerId: "player_m11_prediction_top",
      name: "神预测射手",
      rankScore: 10,
    }),
  );
  await store.upsertPlayer(
    makePlayer(81, {
      userId: "user_m11_prediction_second",
      playerId: "player_m11_prediction_second",
      name: "稳健后卫",
      rankScore: 5000,
    }),
  );
  await store.createPrediction(
    makePrediction(80, {
      userId: "user_m11_prediction_top",
      playerId: "player_m11_prediction_top",
      level: "SUPER",
      settlementResult: {
        correct: true,
        perfect: true,
      },
    }),
  );
  await store.createPrediction(
    makePrediction(81, {
      userId: "user_m11_prediction_second",
      playerId: "player_m11_prediction_second",
      level: "L1",
      settlementResult: {
        correct: true,
        perfect: false,
      },
    }),
  );
}

resetMemoryStore();
await seedRankScorePlayers();

const manualRecalculate = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockSystem: true,
    __mockNow: now,
    action: "recalculateDaily",
    scoreType: "rankScore",
  },
  mockContext,
);

assert.equal(manualRecalculate.ok, true);
assert.equal(manualRecalculate.data.dateKey, dateKey);
assert.equal(manualRecalculate.data.scoreType, "rankScore");
assert.equal(manualRecalculate.data.entries.length, 50);
assert.equal(manualRecalculate.data.entries[0].displayName, "授权榜首");
assert.equal(manualRecalculate.data.entries[0].avatarUrl, "https://example.com/avatar-first.png");
assert.equal(manualRecalculate.data.entries[0].profileMode, "authorized");
assert.equal(manualRecalculate.data.entries[1].displayName, "静默中场");
assert.equal(manualRecalculate.data.entries[1].avatarUrl, undefined);
assert.equal(manualRecalculate.data.entries[1].profileMode, "fallback");

const rankScoreBoard = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m11_me",
    __mockNow: now,
    action: "getDaily",
    scoreType: "rankScore",
  },
  mockContext,
);

assert.equal(rankScoreBoard.ok, true);
assert.equal(rankScoreBoard.data.rankSource, "cached_daily");
assert.equal(rankScoreBoard.data.entries.length, 50);
assert.equal(rankScoreBoard.data.myEntry.rank, 52);
assert.equal(rankScoreBoard.data.myEntry.displayName, "我的门将");
assert.equal(rankScoreBoard.data.myEntry.score, 949);

const rankScoreViewModel = toLeaderboardViewModel(rankScoreBoard.data);

assert.equal(rankScoreViewModel.title, "全服段位分每日榜");
assert.equal(rankScoreViewModel.rows.length, 50);
assert.equal(rankScoreViewModel.rows[0].displayText, "1. 授权榜首 · 主力 · 2000分");
assert.equal(rankScoreViewModel.myRankText, "我的名次 52 · 我的门将 · 949分");
assert.equal(
  formatLeaderboardDisplay(rankScoreViewModel).startsWith("1. 授权榜首"),
  true,
);

resetMemoryStore();
await seedPredictionScoreData();

const predictionScoreBoard = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m11_prediction_top",
    __mockNow: now,
    action: "getDaily",
    scoreType: "predictionScore",
  },
  mockContext,
);

assert.equal(predictionScoreBoard.ok, true);
assert.equal(predictionScoreBoard.data.rankSource, "computed_live");
assert.equal(predictionScoreBoard.data.entries[0].displayName, "神预测射手");
assert.equal(predictionScoreBoard.data.entries[0].score, 80);
assert.equal(predictionScoreBoard.data.entries[1].displayName, "稳健后卫");
assert.equal(predictionScoreBoard.data.entries[1].score, 10);

const emptyViewModel = toLeaderboardViewModel({
  scope: "world",
  scoreType: "rankScore",
  dateKey,
  entries: [],
  totalCount: 0,
  rankSource: "computed_live",
  emptyText: "今日榜单还在热身，完成预测或升级后再来看",
});

assert.equal(emptyViewModel.rows.length, 0);
assert.equal(
  formatLeaderboardDisplay(emptyViewModel),
  "今日榜单还在热身，完成预测或升级后再来看",
);

const friendBoard = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m11_me",
    __mockNow: now,
    action: "getDaily",
    scope: "friends",
  },
  mockContext,
);

assert.equal(friendBoard.ok, true);
assert.equal(friendBoard.data.rankSource, "mock_unavailable");
assert.equal(friendBoard.data.entries.length, 0);
assert.match(friendBoard.data.emptyText, /好友榜/);

const teamBoard = await leaderboardFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m11_me",
    __mockNow: now,
    action: "getDaily",
    scope: "team",
  },
  mockContext,
);

assert.equal(teamBoard.ok, true);
assert.equal(teamBoard.data.rankSource, "mock_unavailable");
assert.equal(teamBoard.data.entries.length, 0);
assert.equal(teamBoard.data.emptyText, "战队榜暂未开放，先看全服每日榜");
assert.doesNotMatch(teamBoard.data.emptyText, /MVP|mock|placeholder|占位|debug|调试/i);

console.log("M11 leaderboard MVP passed");
