import assert from "node:assert/strict";

const {
  MatchPredictionController,
  getPredictionErrorMessage,
} = await import("../../../../client/assets/scripts/features/prediction/MatchPredictionController.ts");

function createApiClient({ submitResponse }) {
  const requests = [];

  return {
    requests,
    api: {
      auth: {},
      player: {},
      match: {},
      prediction: {
        submit: async (request) => {
          requests.push(request);

          return submitResponse(request);
        },
        listMine: async () => ({
          ok: true,
          data: {
            predictions: [],
          },
          requestId: "prediction_list_test",
        }),
      },
      settlement: {},
    },
  };
}

function createTelemetryRecorder() {
  const events = [];

  return {
    events,
    tracker: {
      track: async (eventName, payload) => {
        events.push({
          eventName,
          payload,
        });

        return {
          ok: true,
          data: {
            accepted: true,
          },
          requestId: "telemetry_test",
        };
      },
    },
  };
}

const { api, requests } = createApiClient({
  submitResponse: (request) => ({
    ok: true,
    data: {
      prediction: {
        id: `prediction_${request.level}`,
        userId: "user_001",
        playerId: request.playerId,
        matchId: request.matchId,
        level: request.level,
        pick: request.pick,
        status: "submitted",
        submittedAt: "2026-05-08T08:00:00.000Z",
        createdAt: "2026-05-08T08:00:00.000Z",
        updatedAt: "2026-05-08T08:00:00.000Z",
      },
    },
    requestId: `submit_${request.level}`,
  }),
});

const controller = new MatchPredictionController();
const ignoredTelemetry = createTelemetryRecorder();
controller.configure({
  api,
  getPlayerId: () => "player_001",
  telemetry: ignoredTelemetry.tracker,
});

const l2Result = await controller.submitL2Score("match_001", 2, 1);
assert.equal(l2Result.ok, true);
assert.deepEqual(requests.at(-1), {
  matchId: "match_001",
  playerId: "player_001",
  level: "L2",
  pick: {
    level: "L2",
    outcome: "home_win",
    homeScore: 2,
    awayScore: 1,
  },
});

const l3Result = await controller.submitL3Event(
  "match_001",
  0,
  0,
  "red_card",
);
assert.equal(l3Result.ok, true);
assert.deepEqual(requests.at(-1)?.pick, {
  level: "L3",
  outcome: "draw",
  homeScore: 0,
  awayScore: 0,
  specialEvent: "red_card",
});

const superResult = await controller.submitSuperEvent(
  "match_001",
  1,
  2,
  "late_goal",
);
assert.equal(superResult.ok, true);
assert.deepEqual(requests.at(-1)?.pick, {
  level: "SUPER",
  outcome: "away_win",
  homeScore: 1,
  awayScore: 2,
  specialEvent: "late_goal",
  confidenceTag: "high_risk_high_reward",
});

const invalidScoreResult = await controller.submitL2Score("match_001", 21, 0);
assert.equal(invalidScoreResult.ok, false);
assert.equal(invalidScoreResult.errorCode, "PREDICTION_INVALID");
assert.equal(invalidScoreResult.message, "比分需为 0-20 的整数");

const invalidEventResult = await controller.submitL3Event(
  "match_001",
  1,
  0,
  "penalty_awarded",
);
assert.equal(invalidEventResult.ok, false);
assert.equal(invalidEventResult.errorCode, "PREDICTION_INVALID");
assert.equal(invalidEventResult.message, "请选择可用事件");

assert.equal(getPredictionErrorMessage("PREDICTION_DUPLICATE"), "该层预测已提交");
assert.equal(getPredictionErrorMessage("MATCH_LOCKED"), "比赛已锁盘");
assert.equal(getPredictionErrorMessage("PREDICTION_INVALID"), "预测内容不符合规则");

const successTelemetry = createTelemetryRecorder();
const successTelemetryController = new MatchPredictionController();
successTelemetryController.configure({
  api,
  getPlayerId: () => "player_001",
  telemetry: successTelemetry.tracker,
});

await successTelemetryController.submitL1Outcome(
  "match_telemetry_001",
  "home_win",
);

assert.deepEqual(successTelemetry.events, [
  {
    eventName: "prediction_submitted",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      matchId: "match_telemetry_001",
      predictionId: "prediction_L1",
      level: "L1",
      outcome: "home_win",
      requestId: "submit_L1",
    },
  },
]);

const errorTelemetry = createTelemetryRecorder();
const { api: duplicateApi } = createApiClient({
  submitResponse: () => ({
    ok: false,
    errorCode: "PREDICTION_DUPLICATE",
    message: "duplicate raw message should not be needed",
    requestId: "submit_duplicate",
  }),
});
const errorTelemetryController = new MatchPredictionController();
errorTelemetryController.configure({
  api: duplicateApi,
  getPlayerId: () => "player_001",
  telemetry: errorTelemetry.tracker,
});

await errorTelemetryController.submitL1Outcome(
  "match_telemetry_001",
  "home_win",
);

assert.deepEqual(errorTelemetry.events, [
  {
    eventName: "prediction_error",
    payload: {
      playerId: "player_001",
      matchId: "match_telemetry_001",
      level: "L1",
      outcome: "home_win",
      errorCode: "PREDICTION_DUPLICATE",
      message: "该层预测已提交",
      requestId: "submit_duplicate",
    },
  },
]);
