import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pkFunction = require("./index.js");
const {
  createStore,
  resetMemoryStore,
} = require("../_shared/store.js");
const {
  formatFriendPkSummary,
  toPkPosterFieldData,
} = await import("../../../client/assets/scripts/features/social/FriendPkReport.ts");

const mockContext = {
  requestId: "req_m10_pk",
};
const now = "2026-05-11T08:00:00.000Z";
const leftUserId = "user_m10_left";
const rightUserId = "user_m10_right";
const leftPlayerId = "player_m10_left";
const rightPlayerId = "player_m10_right";

function makePlayer({
  id,
  userId,
  name,
  rank,
  rankScore,
  attack,
  defense,
  technique,
  stamina,
  mentality,
}) {
  return {
    id,
    userId,
    name,
    templateId: "balanced_rookie",
    appearance: {
      templateId: "balanced_rookie",
    },
    attributes: {
      attack,
      defense,
      technique,
      stamina,
      mentality,
    },
    rank,
    rankScore,
    totalTrainingPointsSpent: 0,
    createdAt: now,
    updatedAt: now,
  };
}

resetMemoryStore();

const store = createStore({ __store: "memory" }, mockContext);
await store.upsertPlayer(
  makePlayer({
    id: leftPlayerId,
    userId: leftUserId,
    name: "晴空前锋",
    rank: "starter",
    rankScore: 610,
    attack: 23,
    defense: 12,
    technique: 20,
    stamina: 18,
    mentality: 17,
  }),
);
await store.upsertPlayer(
  makePlayer({
    id: rightPlayerId,
    userId: rightUserId,
    name: "海风铁卫",
    rank: "reserve",
    rankScore: 470,
    attack: 15,
    defense: 24,
    technique: 16,
    stamina: 21,
    mentality: 18,
  }),
);

const request = {
  __store: "memory",
  __mockOpenid: "openid_m10_left",
  __mockNow: now,
  action: "simulate",
  leftPlayerId,
  rightPlayerId,
  seed: "m10-fixed-seed",
};

const first = await pkFunction.main(request, mockContext);
const second = await pkFunction.main(request, mockContext);

assert.equal(first.ok, true);
assert.deepEqual(second.data, first.data);
assert.equal(first.data.seed, "m10-fixed-seed");
assert.equal(first.data.leftPlayer.id, leftPlayerId);
assert.equal(first.data.rightPlayer.id, rightPlayerId);
assert.match(first.data.scoreText, /^\d+ : \d+$/);
assert.ok(["left", "right", "draw"].includes(first.data.winner));
assert.ok(first.data.events.length >= 3);
assert.ok(first.data.events.length <= 5);

for (const event of first.data.events) {
  assert.equal(typeof event.minute, "number");
  assert.ok(event.minute >= 1 && event.minute <= 90);
  assert.ok(event.text.length > 0);
}

const differentSeed = await pkFunction.main(
  {
    ...request,
    seed: "m10-other-seed",
  },
  mockContext,
);

assert.equal(differentSeed.ok, true);
assert.notDeepEqual(differentSeed.data, first.data);

const summary = formatFriendPkSummary(first.data);
assert.equal(summary.includes("晴空前锋"), true);
assert.equal(summary.includes("海风铁卫"), true);
assert.equal(summary.includes(first.data.scoreText), true);

const posterData = toPkPosterFieldData(first.data);
assert.deepEqual(
  {
    projectName: posterData.projectName,
    playerName: posterData.playerName,
    opponentName: posterData.opponentName,
    rankLabel: posterData.rankLabel,
    scoreText: posterData.scoreText,
  },
  {
    projectName: "夏日足球杯",
    playerName: "晴空前锋",
    opponentName: "海风铁卫",
    rankLabel: "主力",
    scoreText: first.data.scoreText,
  },
);
assert.equal(posterData.hitResultText.length > 0, true);
assert.equal(posterData.miniProgramCodePlaceholder, "扫码回到夏日足球杯");
assert.doesNotMatch(
  Object.values(posterData).join("\n"),
  /占位|placeholder/i,
);

const missing = await pkFunction.main(
  {
    ...request,
    rightPlayerId: "player_missing",
  },
  mockContext,
);

assert.equal(missing.ok, false);
assert.equal(missing.errorCode, "PLAYER_NOT_FOUND");

console.log("M10 friend PK simulation passed");
