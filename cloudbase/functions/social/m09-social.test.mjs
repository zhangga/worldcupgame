import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const predictionFunction = require("../prediction/index.js");
const socialFunction = require("./index.js");
const {
  createStore,
  resetMemoryStore,
} = require("../_shared/store.js");

const {
  buildGroupPredictionSharePayload,
  parseGroupPredictionLaunchContext,
  toGroupRankViewModel,
} = await import("../../../client/assets/scripts/features/social/GroupPredictionCard.ts");
const {
  MatchPredictionController,
} = await import("../../../client/assets/scripts/features/prediction/MatchPredictionController.ts");

const mockContext = {
  requestId: "req_m09_social",
};
const matchId = "match_mock_001";
const sourceGroupKey = "mock_group_alpha";
const beforeLock = "2026-04-28T02:00:00.000Z";

function userId(openid) {
  return `user_${openid}`;
}

async function seedPlayer({ openid, playerId, name, rankScore }) {
  const store = createStore({ __store: "memory" }, mockContext);

  await store.upsertPlayer({
    id: playerId,
    userId: userId(openid),
    name,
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
    rank: "reserve",
    rankScore,
    totalTrainingPointsSpent: 0,
    createdAt: beforeLock,
    updatedAt: beforeLock,
  });
}

async function submitPrediction({
  openid,
  playerId,
  level,
  pick,
  groupKey = sourceGroupKey,
}) {
  return predictionFunction.main(
    {
      __store: "memory",
      __mockOpenid: openid,
      __mockNow: beforeLock,
      action: "submit",
      matchId,
      playerId,
      level,
      pick,
      sourceGroupKey: groupKey,
    },
    mockContext,
  );
}

resetMemoryStore();

await seedPlayer({
  openid: "openid_m09_l2",
  playerId: "player_m09_l2",
  name: "二档射手",
  rankScore: 120,
});
await seedPlayer({
  openid: "openid_m09_l3",
  playerId: "player_m09_l3",
  name: "三档队长",
  rankScore: 180,
});
await seedPlayer({
  openid: "openid_m09_super",
  playerId: "player_m09_super",
  name: "神预测门将",
  rankScore: 220,
});
await seedPlayer({
  openid: "openid_m09_other_group",
  playerId: "player_m09_other_group",
  name: "隔壁群高手",
  rankScore: 999,
});

const l2 = await submitPrediction({
  openid: "openid_m09_l2",
  playerId: "player_m09_l2",
  level: "L2",
  pick: {
    level: "L2",
    outcome: "home_win",
    homeScore: 2,
    awayScore: 1,
  },
});
assert.equal(l2.ok, true);
assert.equal(l2.data.prediction.sourceGroupKey, sourceGroupKey);

const l3 = await submitPrediction({
  openid: "openid_m09_l3",
  playerId: "player_m09_l3",
  level: "L3",
  pick: {
    level: "L3",
    outcome: "home_win",
    homeScore: 1,
    awayScore: 0,
    specialEvent: "clean_sheet",
  },
});
assert.equal(l3.ok, true);

const superPick = await submitPrediction({
  openid: "openid_m09_super",
  playerId: "player_m09_super",
  level: "SUPER",
  pick: {
    level: "SUPER",
    outcome: "home_win",
    homeScore: 2,
    awayScore: 1,
    specialEvent: "red_card",
    confidenceTag: "high_risk_high_reward",
  },
});
assert.equal(superPick.ok, true);

const otherGroup = await submitPrediction({
  openid: "openid_m09_other_group",
  playerId: "player_m09_other_group",
  level: "SUPER",
  groupKey: "mock_group_beta",
  pick: {
    level: "SUPER",
    outcome: "home_win",
    homeScore: 3,
    awayScore: 1,
    specialEvent: "late_goal",
  },
});
assert.equal(otherGroup.ok, true);

const sharePayload = buildGroupPredictionSharePayload({
  matchId,
  sourceGroupKey,
  matchTitle: "夏日红队 vs 海风蓝队",
  playerName: "神预测门将",
});

assert.equal(sharePayload.query?.matchId, matchId);
assert.equal(sharePayload.query?.sourceGroupKey, sourceGroupKey);
assert.equal(sharePayload.query?.source, "group_prediction_card");
assert.equal(JSON.stringify(sharePayload).includes("reward"), false);

const launchTarget = parseGroupPredictionLaunchContext({
  query: sharePayload.query,
});

assert.deepEqual(launchTarget, {
  source: "group_prediction_card",
  matchId,
  sourceGroupKey,
  openMatchDetail: true,
});
assert.equal(
  parseGroupPredictionLaunchContext({
    query: {
      matchId,
      sourceGroupKey,
    },
  }),
  null,
);

const rankResponse = await socialFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m09_l2",
    action: "getGroupRank",
    matchId,
    sourceGroupKey,
  },
  mockContext,
);

assert.equal(rankResponse.ok, true);
assert.equal(rankResponse.data.matchId, matchId);
assert.equal(rankResponse.data.sourceGroupKey, sourceGroupKey);
assert.equal(rankResponse.data.entries.length, 3);
assert.deepEqual(
  rankResponse.data.entries.map((entry) => entry.playerName),
  ["神预测门将", "三档队长", "二档射手"],
);
assert.equal(JSON.stringify(rankResponse.data).includes("reward"), false);

const rankViewModel = toGroupRankViewModel(rankResponse.data);
assert.equal(rankViewModel.title, "本场群榜 TOP3");
assert.deepEqual(
  rankViewModel.rows.map((row) => row.displayText),
  [
    "1. 神预测门将 · SUPER · 4分",
    "2. 三档队长 · L3 · 3分",
    "3. 二档射手 · L2 · 2分",
  ],
);

const clientRequests = [];
const controller = new MatchPredictionController();
controller.configure({
  api: {
    auth: {},
    player: {},
    match: {},
    settlement: {},
    prediction: {
      submit: async (request) => {
        clientRequests.push(request);

        return {
          ok: true,
          data: {
            prediction: {
              id: "prediction_client_group_key",
              userId: "user_client_group_key",
              playerId: request.playerId,
              matchId: request.matchId,
              level: request.level,
              pick: request.pick,
              sourceGroupKey: request.sourceGroupKey,
              status: "submitted",
              submittedAt: beforeLock,
              createdAt: beforeLock,
              updatedAt: beforeLock,
            },
          },
          requestId: "req_client_group_key",
        };
      },
      listMine: async () => ({
        ok: true,
        data: {
          predictions: [],
        },
        requestId: "req_client_group_key_list",
      }),
    },
  },
  getPlayerId: () => "player_client_group_key",
  getSourceGroupKey: () => sourceGroupKey,
  telemetry: {
    track: async () => ({
      ok: true,
    }),
  },
});

const clientSubmit = await controller.submitL1Outcome(matchId, "draw");
assert.equal(clientSubmit.ok, true);
assert.equal(clientRequests[0].sourceGroupKey, sourceGroupKey);

console.log("M09 group prediction social passed");
