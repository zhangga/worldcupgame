import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const {
  toFriendPkOpponentSceneViewModel,
  loadFriendPkOpponentCandidates,
  simulateFriendPkWithCandidate,
  toFriendPkOpponentViewModel,
} = await import("../../../../client/assets/scripts/features/social/FriendPkOpponentFlow.ts");

const repoRoot = process.cwd();
const playerId = "player_self";
const sourceGroupKey = "mock_group_alpha";
const now = "2026-05-18T11:00:00.000Z";

const candidateResponse = {
  playerId,
  sourceGroupKey,
  fallbackText: "微信好友链未就绪时，先用群内预测和全服榜单推荐 PK 对手",
  updatedAt: now,
  candidates: [
    {
      playerId: "player_group_top",
      userId: "user_group_top",
      playerName: "群内强敌",
      rank: "starter",
      rankLabel: "主力",
      rankScore: 1200,
      overallPower: 82,
      source: "group",
      reason: "来自同一群预测入口",
    },
    {
      playerId: "player_world_top",
      userId: "user_world_top",
      playerName: "全服高手",
      rank: "starter",
      rankLabel: "主力",
      rankScore: 1400,
      overallPower: 88,
      source: "leaderboard",
      reason: "来自全服段位榜候选",
    },
  ],
};

const viewModel = toFriendPkOpponentViewModel(candidateResponse);

assert.equal(viewModel.playerId, playerId);
assert.equal(viewModel.rows.length, 2);
assert.equal(viewModel.rows[0].sourceLabel, "群内对手");
assert.equal(viewModel.rows[1].sourceLabel, "全服榜单");
assert.equal(viewModel.rows[0].title, "群内强敌 · 主力");
assert.equal(viewModel.rows[0].subtitle.includes("综合 82"), true);
assert.equal(viewModel.selectedCandidate?.playerId, "player_group_top");
assert.equal(viewModel.canSimulate, true);
assert.equal(viewModel.fallbackText.includes("好友链"), true);

const sceneViewModel = toFriendPkOpponentSceneViewModel(viewModel);

assert.equal(sceneViewModel.title, "好友 PK");
assert.equal(sceneViewModel.subtitle.includes("群内强敌"), true);
assert.equal(sceneViewModel.rows[0].selected, true);
assert.equal(sceneViewModel.rows[0].buttonLabel, "已选择");
assert.equal(sceneViewModel.rows[1].buttonLabel, "选择对手");
assert.equal(sceneViewModel.actions.primary.label, "发起 PK 战报");
assert.equal(sceneViewModel.actions.primary.enabled, true);
assert.equal(sceneViewModel.actions.secondary.label, "换一批对手");
assert.equal(sceneViewModel.actions.secondary.enabled, true);
assert.equal(
  JSON.stringify(sceneViewModel).includes("胜率") ||
    JSON.stringify(sceneViewModel).includes("胜负"),
  false,
  "client scene model must not imply client-side outcome decisions",
);

let listRequest = null;
let simulateRequest = null;
const api = {
  listOpponentCandidates: async (request) => {
    listRequest = request;
    return {
      ok: true,
      requestId: "req_pk_candidates",
      data: candidateResponse,
    };
  },
  simulate: async (request) => {
    simulateRequest = request;
    return {
      ok: true,
      requestId: "req_pk_simulate",
      data: {
        reportId: "pk_report_001",
        seed: request.seed,
        simulatedAt: now,
        leftPlayer: {
          id: request.leftPlayerId,
          name: "我的前锋",
          rankLabel: "预备队",
        },
        rightPlayer: {
          id: request.rightPlayerId,
          name: "群内强敌",
          rankLabel: "主力",
        },
        score: {
          left: 2,
          right: 1,
        },
        scoreText: "2 : 1",
        winner: "left",
        winnerPlayerId: request.leftPlayerId,
        events: [
          {
            minute: 18,
            type: "goal",
            side: "left",
            playerId: request.leftPlayerId,
            playerName: "我的前锋",
            text: "18' 我的前锋抓住空当破门",
          },
          {
            minute: 57,
            type: "save",
            side: "right",
            playerId: request.rightPlayerId,
            playerName: "群内强敌",
            text: "57' 群内强敌门前完成扑救",
          },
          {
            minute: 79,
            type: "counter",
            side: "left",
            playerId: request.leftPlayerId,
            playerName: "我的前锋",
            text: "79' 我的前锋快速反击打穿边路",
          },
        ],
        posterTemplateId: "poster_pk_report_static",
      },
    };
  },
};

const loaded = await loadFriendPkOpponentCandidates({
  api,
  playerId,
  sourceGroupKey,
  limit: 3,
});

assert.equal(loaded.ok, true);
assert.equal(listRequest.playerId, playerId);
assert.equal(listRequest.sourceGroupKey, sourceGroupKey);
assert.equal(listRequest.limit, 3);
assert.equal(loaded.viewModel.selectedCandidate?.source, "group");

const simulated = await simulateFriendPkWithCandidate({
  api,
  playerId,
  candidate: loaded.viewModel.selectedCandidate,
  seed: "pk_seed_w2_03",
});

assert.equal(simulated.ok, true);
assert.equal(simulateRequest.leftPlayerId, playerId);
assert.equal(simulateRequest.rightPlayerId, "player_group_top");
assert.equal(simulateRequest.seed, "pk_seed_w2_03");
assert.equal(simulated.report.rightPlayer.id, "player_group_top");
assert.equal(simulated.opponentSource, "group");

const empty = toFriendPkOpponentViewModel({
  playerId,
  candidates: [],
  fallbackText: "暂无可推荐对手，请稍后再试",
});

assert.equal(empty.canSimulate, false);
assert.equal(empty.statusText, "暂无可推荐 PK 对手");

const emptySceneViewModel = toFriendPkOpponentSceneViewModel(empty);

assert.equal(emptySceneViewModel.rows.length, 0);
assert.equal(emptySceneViewModel.emptyText, "暂无可推荐 PK 对手，请稍后再来挑战");
assert.equal(emptySceneViewModel.actions.primary.enabled, false);
assert.equal(emptySceneViewModel.actions.secondary.enabled, true);

const apiFailure = await loadFriendPkOpponentCandidates({
  api: {
    listOpponentCandidates: async () => ({
      ok: false,
      requestId: "req_pk_error",
      errorCode: "INTERNAL_ERROR",
      message: "players collection stack trace",
    }),
    simulate: api.simulate,
  },
  playerId,
});

assert.equal(apiFailure.ok, false);
assert.equal(apiFailure.message, "PK 对手暂不可用，请稍后重试");
assert.equal(apiFailure.message.includes("players"), false);

const simulateFailure = await simulateFriendPkWithCandidate({
  api: {
    listOpponentCandidates: api.listOpponentCandidates,
    simulate: async () => ({
      ok: false,
      requestId: "req_pk_simulate_error",
      errorCode: "INTERNAL_ERROR",
      message: "pk simulate stack trace",
    }),
  },
  playerId,
  candidate: loaded.viewModel.selectedCandidate,
});

assert.equal(simulateFailure.ok, false);
assert.equal(simulateFailure.message, "PK 战报生成失败，请稍后重试");
assert.equal(simulateFailure.message.includes("simulate"), false);
assert.equal(simulateFailure.message.includes("模拟"), false);

const friendPkMvpEntrySource = await readFile(
  path.join(
    repoRoot,
    "client/assets/scripts/features/social/FriendPkMvpEntry.ts",
  ),
  "utf8",
);

assert.doesNotMatch(friendPkMvpEntrySource, /PK 模拟失败/);
assert.match(friendPkMvpEntrySource, /PK 战报生成失败/);

const { MockApiClient } = await import("../../../../client/assets/scripts/services/api/MockApiClient.ts");

const mockApi = new MockApiClient();
await mockApi.player.create({
  name: "我的前锋",
  templateId: "balanced_rookie",
});

const mockCandidates = await loadFriendPkOpponentCandidates({
  api: mockApi.pk,
  playerId: "player_mock_001",
  sourceGroupKey,
});

assert.equal(mockCandidates.ok, true);
assert.equal(mockCandidates.viewModel.rows.length >= 2, true);
assert.equal(mockCandidates.viewModel.rows.some((row) => row.source === "group"), true);
assert.equal(
  mockCandidates.viewModel.rows.some((row) => row.source === "leaderboard"),
  true,
);

const mockReport = await simulateFriendPkWithCandidate({
  api: mockApi.pk,
  playerId: "player_mock_001",
  candidate: mockCandidates.viewModel.selectedCandidate,
  seed: "mock_pk_seed",
});

assert.equal(mockReport.ok, true);
assert.equal(mockReport.report.leftPlayer.id, "player_mock_001");
assert.equal(mockReport.report.posterTemplateId, "poster_pk_report_static");

console.log("FriendPkOpponentFlow passed");
