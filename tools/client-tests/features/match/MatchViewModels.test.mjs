import assert from "node:assert/strict";

const {
  getAvailableSpecialEventOptions,
  toMatchDetailViewModel,
} = await import("../../../../client/assets/scripts/features/match/MatchViewModels.ts");

const baseMatch = {
  id: "match_state_001",
  stage: "group",
  roundName: "小组赛",
  homeTeam: {
    id: "home",
    name: "海港城",
  },
  awayTeam: {
    id: "away",
    name: "山谷队",
  },
  kickoffAt: "2026-06-11T12:00:00.000Z",
  lockAt: "2026-06-11T11:45:00.000Z",
  status: "scheduled",
  source: {
    provider: "mock",
  },
  createdAt: "2026-05-17T08:00:00.000Z",
  updatedAt: "2026-05-17T08:00:00.000Z",
};

function createPrediction(level, pick, status = "submitted") {
  return {
    id: `prediction_${level}`,
    userId: "user_001",
    playerId: "player_001",
    matchId: "match_state_001",
    level,
    pick,
    status,
    submittedAt: "2026-06-11T10:00:00.000Z",
    createdAt: "2026-06-11T10:00:00.000Z",
    updatedAt: "2026-06-11T10:00:00.000Z",
  };
}

function toStates(detailOverride) {
  return toMatchDetailViewModel({
    match: {
      ...baseMatch,
      ...(detailOverride.match ?? {}),
    },
    myPredictions: detailOverride.myPredictions ?? [],
    serverTime: detailOverride.serverTime ?? "2026-06-11T10:30:00.000Z",
    canSubmitPrediction: detailOverride.canSubmitPrediction ?? true,
  }).predictionLevelStates;
}

const availableStates = toStates({});
assert.deepEqual(
  availableStates.map((state) => [state.level, state.state, state.summaryText]),
  [
    ["L1", "available", "L1 胜平负 可提交"],
    ["L2", "available", "L2 比分 可提交"],
    ["L3", "available", "L3 事件 可提交"],
    ["SUPER", "available", "SUPER 神预测 可提交：高风险高奖励"],
  ],
);
assert.equal(availableStates.every((state) => state.buttonVisible), true);

const submittedStates = toStates({
  myPredictions: [
    createPrediction("L1", {
      level: "L1",
      outcome: "home_win",
    }),
  ],
});
assert.equal(submittedStates[0].state, "submitted");
assert.equal(submittedStates[0].summaryText, "L1 胜平负 已提交：主胜");
assert.equal(submittedStates[0].buttonVisible, false);
assert.equal(submittedStates[1].state, "available");

const lockedStates = toStates({
  match: {
    status: "locked",
  },
  serverTime: "2026-06-11T11:46:00.000Z",
  canSubmitPrediction: false,
});
assert.deepEqual(
  lockedStates.map((state) => [state.level, state.state, state.summaryText]),
  [
    ["L1", "locked", "L1 胜平负 已锁盘"],
    ["L2", "locked", "L2 比分 已锁盘"],
    ["L3", "locked", "L3 事件 已锁盘"],
    ["SUPER", "locked", "SUPER 神预测 已锁盘"],
  ],
);
assert.equal(lockedStates.some((state) => state.buttonVisible), false);

const settlingStates = toStates({
  match: {
    status: "finished",
  },
  canSubmitPrediction: false,
});
assert.equal(settlingStates[0].state, "settling");
assert.equal(settlingStates[0].summaryText, "L1 胜平负 结算中");

const settledStates = toStates({
  match: {
    status: "settled",
  },
  canSubmitPrediction: false,
  myPredictions: [
    createPrediction(
      "SUPER",
      {
        level: "SUPER",
        outcome: "home_win",
        homeScore: 2,
        awayScore: 1,
        specialEvent: "late_goal",
      },
      "settled",
    ),
  ],
});
const settledSuperState = settledStates.find((state) => state.level === "SUPER");
assert.equal(settledSuperState.state, "settled");
assert.equal(
  settledSuperState.summaryText,
  "SUPER 神预测 已结算：2-1 主胜 80 分钟后进球",
);

const specialEventOptions = getAvailableSpecialEventOptions();
assert.deepEqual(
  specialEventOptions.map((option) => [option.value, option.label]),
  [
    ["clean_sheet", "零封"],
    ["red_card", "红牌"],
    ["late_goal", "80 分钟后进球"],
  ],
);
assert.equal(
  specialEventOptions.some((option) =>
    ["mvp", "potm", "penalty_awarded"].includes(option.value),
  ),
  false,
);

console.log("MatchViewModels prediction states passed");
