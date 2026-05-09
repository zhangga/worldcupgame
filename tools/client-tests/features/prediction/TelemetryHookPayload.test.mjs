import assert from "node:assert/strict";

const {
  trackOnboardingStart,
  trackPlayerCreated,
} = await import("../../../../client/assets/scripts/features/onboarding/OnboardingTelemetry.ts");
const { trackMatchViewed } = await import("../../../../client/assets/scripts/features/match/MatchTelemetry.ts");
const { trackAttributeUpgraded } = await import("../../../../client/assets/scripts/features/player/PlayerTelemetry.ts");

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
          requestId: "telemetry_hook_test",
        };
      },
    },
  };
}

const player = {
  id: "player_001",
  userId: "user_001",
  name: "真实姓名不应进入埋点",
  templateId: "balanced_rookie",
  appearance: {
    hairId: "short",
    uniformColorId: "summer_blue",
  },
  attributes: {
    attack: 11,
    defense: 10,
    technique: 10,
    stamina: 10,
    mentality: 10,
  },
  rank: "training_camp",
  rankScore: 0,
  totalTrainingPointsSpent: 0,
  createdAt: "2026-05-08T08:00:00.000Z",
  updatedAt: "2026-05-08T08:00:00.000Z",
};

const telemetry = createTelemetryRecorder();

await trackOnboardingStart(telemetry.tracker);
await trackPlayerCreated(player, telemetry.tracker);

assert.deepEqual(telemetry.events, [
  {
    eventName: "onboarding_start",
    payload: {
      route: "onboarding",
      source: "route_enter",
    },
  },
  {
    eventName: "player_created",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      templateId: "balanced_rookie",
    },
  },
]);

const matchTelemetry = createTelemetryRecorder();

await trackMatchViewed(
  {
    match: {
      id: "match_001",
      stage: "group",
      homeTeam: {
        name: "夏日蓝队",
      },
      awayTeam: {
        name: "海风红队",
      },
      kickoffAt: "2026-06-11T12:00:00.000Z",
      lockAt: "2026-06-11T11:45:00.000Z",
      status: "scheduled",
      source: {
        provider: "mock",
      },
      createdAt: "2026-05-08T08:00:00.000Z",
      updatedAt: "2026-05-08T08:00:00.000Z",
    },
    myPredictions: [],
    serverTime: "2026-06-11T11:00:00.000Z",
    canSubmitPrediction: true,
  },
  player,
  matchTelemetry.tracker,
);

assert.deepEqual(matchTelemetry.events, [
  {
    eventName: "match_viewed",
    payload: {
      matchId: "match_001",
      matchStatus: "scheduled",
      canSubmitPrediction: true,
      userId: "user_001",
      playerId: "player_001",
    },
  },
]);

const upgradeTelemetry = createTelemetryRecorder();

await trackAttributeUpgraded(
  {
    player: {
      ...player,
      attributes: {
        ...player.attributes,
        attack: 12,
      },
      rankScore: 8,
      totalTrainingPointsSpent: 8,
      updatedAt: "2026-05-08T09:00:00.000Z",
    },
    inventory: {
      id: "inventory_001",
      userId: "user_001",
      balances: {
        training_point: 12,
      },
      itemIds: [],
      createdAt: "2026-05-08T08:00:00.000Z",
      updatedAt: "2026-05-08T09:00:00.000Z",
    },
    oldRank: "training_camp",
    newRank: "training_camp",
    oldRankScore: 0,
    newRankScore: 8,
    oldAttributes: player.attributes,
    newAttributes: {
      ...player.attributes,
      attack: 12,
    },
    spentTrainingPoints: 8,
    promoted: false,
  },
  "attack",
  "upgrade_request_001",
  upgradeTelemetry.tracker,
);

assert.deepEqual(upgradeTelemetry.events, [
  {
    eventName: "attribute_upgraded",
    payload: {
      userId: "user_001",
      playerId: "player_001",
      attribute: "attack",
      levels: 1,
      spentTrainingPoints: 8,
      oldRank: "training_camp",
      newRank: "training_camp",
      promoted: false,
      requestId: "upgrade_request_001",
    },
  },
]);
