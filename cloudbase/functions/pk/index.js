const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  ok,
  resolveOpenId,
  state,
  toIso,
} = require("../match/mock-store");
const { createStore } = require("../_shared/store");

const ATTRIBUTE_NAMES = [
  "attack",
  "defense",
  "technique",
  "stamina",
  "mentality",
];
const RANK_LABELS = {
  training_camp: "训练营",
  reserve: "预备队",
  starter: "主力",
  core: "核心",
  legend: "传奇",
  king: "球王",
};
const EVENT_TYPES = [
  "goal",
  "save",
  "press",
  "counter",
  "tackle",
  "chance",
];
const DEFAULT_CANDIDATE_LIMIT = 5;

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "simulate") {
    return simulate(event, context);
  }

  if (action === "listOpponentCandidates") {
    return listOpponentCandidates(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported pk action: ${action || "empty"}`,
    context,
  );
}

async function listOpponentCandidates(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);
  const playerId = readRequiredString(payload.playerId, "playerId");

  if (!playerId.ok) {
    return fail("REQUEST_INVALID", playerId.message, context);
  }

  const store = createStore(event, context);
  const currentUserId = `user_${openid}`;
  const currentPlayer = await findPlayerById(store, playerId.value, currentUserId);

  if (!currentPlayer) {
    return fail("PLAYER_NOT_FOUND", "PK 球员不存在", context);
  }

  const limit = clampCandidateLimit(payload.limit);
  const sourceGroupKey =
    typeof payload.sourceGroupKey === "string" ? payload.sourceGroupKey.trim() : "";
  const players = await listCandidatePlayers(store);
  const groupPlayerIds = await listGroupPlayerIds(store, sourceGroupKey);
  const candidates = players
    .filter((player) => player.id !== currentPlayer.id)
    .map((player) => toOpponentCandidate(player, groupPlayerIds))
    .sort(compareOpponentCandidates)
    .slice(0, limit);

  return ok(
    {
      playerId: currentPlayer.id,
      sourceGroupKey: sourceGroupKey || undefined,
      candidates,
      fallbackText:
        "微信好友链未就绪时，先用群内预测和全服榜单推荐 PK 对手",
      updatedAt: toIso(getServerNow(event)),
    },
    context,
  );
}

async function simulate(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);
  const leftPlayerId = readRequiredString(payload.leftPlayerId, "leftPlayerId");

  if (!leftPlayerId.ok) {
    return fail("REQUEST_INVALID", leftPlayerId.message, context);
  }

  const rightPlayerId = readRequiredString(payload.rightPlayerId, "rightPlayerId");

  if (!rightPlayerId.ok) {
    return fail("REQUEST_INVALID", rightPlayerId.message, context);
  }

  if (leftPlayerId.value === rightPlayerId.value) {
    return fail("REQUEST_INVALID", "leftPlayerId and rightPlayerId must differ", context);
  }

  const seed = normalizeSeed(payload.seed, leftPlayerId.value, rightPlayerId.value);
  const store = createStore(event, context);
  const leftPlayer = await findPlayerById(store, leftPlayerId.value, payload.leftUserId);
  const rightPlayer = await findPlayerById(store, rightPlayerId.value, payload.rightUserId);

  if (!leftPlayer || !rightPlayer) {
    return fail("PLAYER_NOT_FOUND", "PK 球员不存在", context);
  }

  const simulatedAt = toIso(getServerNow(event));
  const result = simulatePkMatch({
    leftPlayer,
    rightPlayer,
    seed,
    simulatedAt,
  });

  return ok(result, context);
}

function simulatePkMatch({ leftPlayer, rightPlayer, seed, simulatedAt }) {
  const rng = createSeededRandom(seed);
  const leftProfile = toPkProfile(leftPlayer);
  const rightProfile = toPkProfile(rightPlayer);
  const leftGoals = calculateGoals(leftProfile, rightProfile, rng);
  const rightGoals = calculateGoals(rightProfile, leftProfile, rng);
  const winner = leftGoals > rightGoals
    ? "left"
    : rightGoals > leftGoals
      ? "right"
      : "draw";
  const score = {
    left: leftGoals,
    right: rightGoals,
  };
  const events = buildPkEvents({
    leftPlayer,
    rightPlayer,
    leftProfile,
    rightProfile,
    score,
    winner,
    rng,
  });

  return {
    reportId: makeReportId(leftPlayer.id, rightPlayer.id, seed),
    seed,
    simulatedAt,
    leftPlayer: toPublicPlayer(leftPlayer, leftProfile),
    rightPlayer: toPublicPlayer(rightPlayer, rightProfile),
    score,
    scoreText: `${leftGoals} : ${rightGoals}`,
    winner,
    winnerPlayerId:
      winner === "left"
        ? leftPlayer.id
        : winner === "right"
          ? rightPlayer.id
          : undefined,
    events,
    posterTemplateId: "poster_pk_report_static",
  };
}

function calculateGoals(attacker, defender, rng) {
  const attackShare = attacker.attackPower /
    Math.max(1, attacker.attackPower + defender.defensePower);
  const controlShare = attacker.controlPower /
    Math.max(1, attacker.controlPower + defender.controlPower);
  const expected =
    0.35 +
    attackShare * 2.2 +
    controlShare * 0.9 +
    (attacker.overallPower - defender.overallPower) / 180 +
    rng() * 0.65;
  const base = Math.max(0, Math.floor(expected));
  let goals = base;
  const fractional = expected - base;

  if (rng() < fractional) {
    goals += 1;
  }

  if (rng() > 0.82 && attacker.attackPower > defender.defensePower * 0.9) {
    goals += 1;
  }

  return clamp(goals, 0, 5);
}

function buildPkEvents({
  leftPlayer,
  rightPlayer,
  leftProfile,
  rightProfile,
  score,
  winner,
  rng,
}) {
  const targetCount = 3 + Math.floor(rng() * 3);
  const minutes = buildEventMinutes(targetCount, rng);
  const goalSides = [
    ...Array.from({ length: score.left }, () => "left"),
    ...Array.from({ length: score.right }, () => "right"),
  ];
  const events = [];

  for (let index = 0; index < targetCount; index += 1) {
    const forcedGoalSide = goalSides[index];
    const type = forcedGoalSide
      ? "goal"
      : EVENT_TYPES[Math.floor(rng() * EVENT_TYPES.length)];
    const side = forcedGoalSide || pickEventSide({
      winner,
      leftProfile,
      rightProfile,
      rng,
    });
    const player = side === "left" ? leftPlayer : rightPlayer;
    const opponent = side === "left" ? rightPlayer : leftPlayer;

    events.push({
      minute: minutes[index],
      type,
      side,
      playerId: player.id,
      playerName: player.name,
      text: buildEventText({
        type,
        player,
        opponent,
        minute: minutes[index],
      }),
    });
  }

  return events.sort((left, right) => left.minute - right.minute);
}

function buildEventMinutes(count, rng) {
  const minutes = new Set();

  while (minutes.size < count) {
    minutes.add(8 + Math.floor(rng() * 78));
  }

  return [...minutes].sort((left, right) => left - right);
}

function pickEventSide({ winner, leftProfile, rightProfile, rng }) {
  if (winner === "left") {
    return rng() < 0.62 ? "left" : "right";
  }

  if (winner === "right") {
    return rng() < 0.62 ? "right" : "left";
  }

  const leftShare = leftProfile.overallPower /
    Math.max(1, leftProfile.overallPower + rightProfile.overallPower);
  return rng() < leftShare ? "left" : "right";
}

function buildEventText({ type, player, opponent, minute }) {
  if (type === "goal") {
    return `${minute}' ${player.name} 抓住空当破门`;
  }

  if (type === "save") {
    return `${minute}' ${player.name} 门前化解了 ${opponent.name} 的机会`;
  }

  if (type === "press") {
    return `${minute}' ${player.name} 高位压迫带来节奏优势`;
  }

  if (type === "counter") {
    return `${minute}' ${player.name} 快速反击打穿边路`;
  }

  if (type === "tackle") {
    return `${minute}' ${player.name} 关键卡位完成抢断`;
  }

  return `${minute}' ${player.name} 制造了一次有威胁的射门`;
}

function toPkProfile(player) {
  const attributes = normalizeAttributes(player.attributes);
  const overallPower = ATTRIBUTE_NAMES.reduce(
    (total, attributeName) => total + attributes[attributeName],
    0,
  );

  return {
    attributes,
    overallPower,
    attackPower:
      attributes.attack * 1.45 +
      attributes.technique * 1.2 +
      attributes.mentality * 0.65 +
      attributes.stamina * 0.35,
    defensePower:
      attributes.defense * 1.4 +
      attributes.stamina * 0.85 +
      attributes.mentality * 0.55 +
      attributes.technique * 0.35,
    controlPower:
      attributes.technique * 1.15 +
      attributes.stamina * 0.75 +
      attributes.mentality * 0.7 +
      attributes.attack * 0.25,
  };
}

function normalizeAttributes(attributes = {}) {
  return ATTRIBUTE_NAMES.reduce((result, attributeName) => {
    result[attributeName] = clamp(Number(attributes[attributeName]) || 0, 0, 99);
    return result;
  }, {});
}

function toPublicPlayer(player, profile) {
  return {
    id: player.id,
    userId: player.userId,
    name: player.name,
    rank: player.rank,
    rankLabel: RANK_LABELS[player.rank] || player.rank,
    rankScore: player.rankScore || 0,
    attributes: profile.attributes,
    overallPower: profile.overallPower,
  };
}

async function findPlayerById(store, playerId, userId) {
  if (userId && typeof store.findPlayer === "function") {
    const scopedPlayer = await store.findPlayer(userId, playerId);

    if (scopedPlayer) {
      return scopedPlayer;
    }
  }

  if (store.kind === "memory") {
    return state.players.find((player) => player.id === playerId) || null;
  }

  if (typeof store._getOne === "function") {
    return store._getOne("players", {
      id: playerId,
    });
  }

  if (store.db) {
    const response = await store.db
      .collection("players")
      .where({
        id: playerId,
      })
      .limit(1)
      .get();
    return response.data?.[0] || null;
  }

  return null;
}

async function listCandidatePlayers(store) {
  if (store.kind === "memory") {
    return state.players.map(clone);
  }

  if (typeof store._list === "function") {
    return store._list("players", {}, 100);
  }

  return [];
}

async function listGroupPlayerIds(store, sourceGroupKey) {
  if (!sourceGroupKey) {
    return new Set();
  }

  const predictions =
    store.kind === "memory"
      ? state.predictions
      : typeof store._list === "function"
        ? await store._list("predictions", { sourceGroupKey }, 200)
        : [];

  return new Set(
    predictions
      .filter((prediction) => prediction.sourceGroupKey === sourceGroupKey)
      .map((prediction) => prediction.playerId),
  );
}

function toOpponentCandidate(player, groupPlayerIds) {
  const profile = toPkProfile(player);
  const source = groupPlayerIds.has(player.id) ? "group" : "leaderboard";

  return {
    playerId: player.id,
    userId: player.userId,
    playerName: player.name,
    rank: player.rank,
    rankLabel: RANK_LABELS[player.rank] || player.rank,
    rankScore: player.rankScore || 0,
    overallPower: profile.overallPower,
    source,
    reason:
      source === "group"
        ? "来自同一群预测入口"
        : "来自全服段位榜候选",
  };
}

function compareOpponentCandidates(left, right) {
  if (left.source !== right.source) {
    return left.source === "group" ? -1 : 1;
  }

  if (right.rankScore !== left.rankScore) {
    return right.rankScore - left.rankScore;
  }

  if (right.overallPower !== left.overallPower) {
    return right.overallPower - left.overallPower;
  }

  return left.playerId.localeCompare(right.playerId);
}

function clampCandidateLimit(value) {
  const numberValue = Number(value);

  if (!Number.isFinite(numberValue)) {
    return DEFAULT_CANDIDATE_LIMIT;
  }

  return clamp(Math.floor(numberValue), 1, DEFAULT_CANDIDATE_LIMIT);
}

function readRequiredString(value, fieldName) {
  if (typeof value !== "string" || value.trim().length === 0) {
    return {
      ok: false,
      message: `${fieldName} is required`,
    };
  }

  return {
    ok: true,
    value: value.trim(),
  };
}

function normalizeSeed(seed, leftPlayerId, rightPlayerId) {
  if (typeof seed === "string" && seed.trim().length > 0) {
    return seed.trim();
  }

  return `pk:${leftPlayerId}:${rightPlayerId}`;
}

function makeReportId(leftPlayerId, rightPlayerId, seed) {
  return `pk_${hashString(`${leftPlayerId}:${rightPlayerId}:${seed}`).toString(36)}`;
}

function createSeededRandom(seed) {
  let value = hashString(seed) || 1;

  return function random() {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

module.exports = {
  main,
  _internals: {
    calculateGoals,
    createSeededRandom,
    listOpponentCandidates,
    simulatePkMatch,
    toPkProfile,
  },
};
