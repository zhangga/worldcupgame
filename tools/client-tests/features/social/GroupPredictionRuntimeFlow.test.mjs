import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const repoRoot = process.cwd();

const groupPredictionCard = await import(
  "../../../../client/assets/scripts/features/social/GroupPredictionCard.ts"
);

const {
  buildGroupPredictionSharePayload,
  formatGroupRankFailureMessage,
  toGroupRankViewModel,
} = groupPredictionCard;

const rankViewModel = toGroupRankViewModel({
  matchId: "match_mock_001",
  sourceGroupKey: "mock_group_alpha",
  groupKeyMode: "mock",
  entries: [
    {
      rank: 1,
      userId: "user_super",
      playerId: "player_super",
      playerName: "神预测门将",
      score: 4,
      predictionCount: 1,
      bestLevel: "SUPER",
    },
    {
      rank: 2,
      userId: "user_l3",
      playerId: "player_l3",
      playerName: "三档队长",
      score: 3,
      predictionCount: 1,
      bestLevel: "L3",
    },
  ],
  updatedAt: "2026-05-18T11:00:00.000Z",
});

assert.equal(rankViewModel.title, "本场群榜 TOP3");
assert.deepEqual(
  rankViewModel.rows.map((row) => row.displayText),
  [
    "1. 神预测门将 · SUPER · 4分",
    "2. 三档队长 · L3 · 3分",
  ],
);

const emptyViewModel = toGroupRankViewModel({
  matchId: "match_mock_001",
  sourceGroupKey: "mock_group_alpha",
  groupKeyMode: "mock",
  entries: [],
});

assert.equal(
  emptyViewModel.emptyText,
  "本群本场还没有预测，先发起一条趣味预测",
);
assert.doesNotMatch(emptyViewModel.emptyText, /mock|placeholder|占位|debug|调试/i);

const sharePayload = buildGroupPredictionSharePayload({
  matchId: "match_mock_001",
  sourceGroupKey: "mock_group_alpha",
  matchTitle: "夏日红队 vs 海风蓝队",
  playerName: "神预测门将",
});

assert.equal(sharePayload.query?.source, "group_prediction_card");
assert.equal(sharePayload.query?.matchId, "match_mock_001");
assert.equal(JSON.stringify(sharePayload).includes("reward"), false);

assert.equal(typeof formatGroupRankFailureMessage, "function");
assert.equal(
  formatGroupRankFailureMessage({
    errorCode: "INTERNAL_ERROR",
    message: "predictions collection stack trace",
  }),
  "群榜暂时加载失败，请稍后再试；预测主流程不受影响",
);
assert.doesNotMatch(
  formatGroupRankFailureMessage({
    errorCode: "INTERNAL_ERROR",
    message: "predictions collection stack trace",
  }),
  /predictions|collection|stack|trace|mock|debug|调试/i,
);

const groupPredictionEntrySource = await readFile(
  path.join(
    repoRoot,
    "client/assets/scripts/features/social/GroupPredictionMvpEntry.ts",
  ),
  "utf8",
);

assert.match(groupPredictionEntrySource, /formatGroupRankFailureMessage/);
assert.doesNotMatch(
  groupPredictionEntrySource,
  /response\.message\s*\|\|\s*"读取群榜失败"/,
);

console.log("GroupPredictionRuntimeFlow passed");
