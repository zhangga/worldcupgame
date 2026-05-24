const crypto = require("crypto");
const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  ok,
  resolveOpenId,
  toIso,
} = require("../match/mock-store");
const { createStore } = require("../_shared/store");

const MOCK_GROUP_KEY = "mock_group_summer_cup";
const GROUP_KEY_PATTERN = /^[A-Za-z0-9_-]{3,64}$/;
const LEVEL_PARTICIPATION_SCORE = {
  L1: 1,
  L2: 2,
  L3: 3,
  SUPER: 4,
};
const LEVEL_SETTLED_SCORE = {
  L1: 10,
  L2: 20,
  L3: 35,
  SUPER: 60,
};
const LEVEL_ORDER = {
  L1: 1,
  L2: 2,
  L3: 3,
  SUPER: 4,
};

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "getGroupRank") {
    return getGroupRank(event, context);
  }

  if (action === "resolveGroupContext") {
    return resolveGroupContext(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported social action: ${action || "empty"}`,
    context,
  );
}

async function resolveGroupContext(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);
  const providedGroupKey = normalizeProvidedGroupKey(payload.sourceGroupKey);
  const resolvedAt = toIso(getServerNow(event));

  if (providedGroupKey) {
    return ok(
      {
        sourceGroupKey: providedGroupKey,
        groupKeyMode: providedGroupKey.startsWith("mock_") ? "mock" : "provided",
        resolved: true,
        resolvedAt,
      },
      context,
    );
  }

  const decryptedGroupId =
    (await decryptWechatGroupId(payload, context, openid)) ||
    readDecryptedGroupId(payload);

  if (decryptedGroupId) {
    return ok(
      {
        sourceGroupKey: makeWechatGroupKey(decryptedGroupId),
        groupKeyMode: "wechat_group",
        resolved: true,
        resolvedAt,
      },
      context,
    );
  }

  return ok(
    {
      sourceGroupKey: MOCK_GROUP_KEY,
      groupKeyMode: "mock",
      resolved: false,
      fallbackReason: payload.shareTicket
        ? "group_decrypt_unavailable"
        : "share_ticket_missing",
      resolvedAt,
    },
    context,
  );
}

async function getGroupRank(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);

  if (!payload.matchId) {
    return fail("REQUEST_INVALID", "matchId is required", context);
  }

  const sourceGroupKey = normalizeGroupKey(
    payload.sourceGroupKey || payload.groupKey,
  );
  const store = createStore(event, context);
  const match = await store.findMatch(payload.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  const predictions = await store.listPredictionsForMatch(match.id);
  const groupPredictions = predictions.filter((prediction) =>
    predictionBelongsToGroup(prediction, sourceGroupKey),
  );
  const entries = await buildGroupRankEntries(groupPredictions, store);
  const rankSource =
    entries.length > 0 ? "prediction_store" : "mock_fallback";
  const topEntries =
    entries.length > 0 ? entries : getMockGroupRankEntries(sourceGroupKey);

  return ok(
    {
      matchId: match.id,
      sourceGroupKey,
      groupKeyMode: sourceGroupKey.startsWith("mock_") ? "mock" : "provided",
      rankSource,
      entries: topEntries.slice(0, 3),
      updatedAt: toIso(getServerNow(event)),
      nextCursor: undefined,
    },
    context,
  );
}

async function buildGroupRankEntries(predictions, store) {
  const aggregate = new Map();

  for (const prediction of predictions) {
    const key = `${prediction.userId}:${prediction.playerId}`;
    const current =
      aggregate.get(key) ||
      createAggregateEntry(prediction.userId, prediction.playerId);
    const score = getPredictionRankScore(prediction);

    current.score += score;
    current.predictionCount += 1;
    current.bestLevel = pickBestLevel(current.bestLevel, prediction.level);
    current.lastSubmittedAt = prediction.submittedAt || current.lastSubmittedAt;
    aggregate.set(key, current);
  }

  const entries = [];

  for (const item of aggregate.values()) {
    const player = await safeFindPlayer(store, item.userId, item.playerId);

    entries.push({
      userId: item.userId,
      playerId: item.playerId,
      playerName: player?.name || makeFallbackPlayerName(entries.length + 1),
      score: item.score,
      predictionCount: item.predictionCount,
      bestLevel: item.bestLevel,
      hitText: makeHitText(item.bestLevel, item.score),
      submittedAt: item.lastSubmittedAt,
    });
  }

  entries.sort(compareRankEntries);

  return entries.map((entry, index) => ({
    rank: index + 1,
    userId: entry.userId,
    playerId: entry.playerId,
    playerName: entry.playerName,
    score: entry.score,
    predictionCount: entry.predictionCount,
    bestLevel: entry.bestLevel,
    hitText: entry.hitText,
  }));
}

function createAggregateEntry(userId, playerId) {
  return {
    userId,
    playerId,
    playerName: "",
    score: 0,
    predictionCount: 0,
    bestLevel: "L1",
    lastSubmittedAt: "",
  };
}

function predictionBelongsToGroup(prediction, sourceGroupKey) {
  const predictionGroupKey = prediction.sourceGroupKey
    ? normalizeGroupKey(prediction.sourceGroupKey)
    : MOCK_GROUP_KEY;

  return predictionGroupKey === sourceGroupKey;
}

function normalizeGroupKey(sourceGroupKey) {
  const value = typeof sourceGroupKey === "string" ? sourceGroupKey.trim() : "";

  if (!value || !GROUP_KEY_PATTERN.test(value)) {
    return MOCK_GROUP_KEY;
  }

  return value;
}

function normalizeProvidedGroupKey(sourceGroupKey) {
  const value = typeof sourceGroupKey === "string" ? sourceGroupKey.trim() : "";

  if (!value || !GROUP_KEY_PATTERN.test(value)) {
    return "";
  }

  return value;
}

function readDecryptedGroupId(payload) {
  const value =
    payload.decryptedGroupId ||
    payload.openGId ||
    payload.openGid ||
    payload.groupOpenId;
  const text = typeof value === "string" ? value.trim() : "";

  if (!text || text.length < 3) {
    return "";
  }

  return text;
}

async function decryptWechatGroupId(payload, context, openid) {
  const encryptedData = readBase64Text(payload.encryptedData);
  const iv = readBase64Text(payload.iv);
  const sessionKey = await resolveWechatSessionKey(context, openid);

  if (!encryptedData || !iv || !sessionKey) {
    return "";
  }

  try {
    const decipher = crypto.createDecipheriv(
      "aes-128-cbc",
      Buffer.from(sessionKey, "base64"),
      Buffer.from(iv, "base64"),
    );
    const decryptedText = Buffer.concat([
      decipher.update(Buffer.from(encryptedData, "base64")),
      decipher.final(),
    ]).toString("utf8");
    const decrypted = JSON.parse(decryptedText);
    const openGId = decrypted?.openGId || decrypted?.openGid;
    const text = typeof openGId === "string" ? openGId.trim() : "";

    return text.length >= 3 ? text : "";
  } catch {
    return "";
  }
}

async function resolveWechatSessionKey(context, openid) {
  const byOpenid = context?.__wechatSessionKeysByOpenid;

  if (
    openid &&
    byOpenid &&
    typeof byOpenid === "object" &&
    typeof byOpenid[openid] === "string"
  ) {
    return byOpenid[openid].trim();
  }

  if (typeof context?.__wechatSessionKey === "string") {
    return context.__wechatSessionKey.trim();
  }

  const storedSessionKey = await findStoredWechatSessionKey(context, openid);

  if (storedSessionKey) {
    return storedSessionKey;
  }

  if (typeof process.env.WECHAT_SESSION_KEY === "string") {
    return process.env.WECHAT_SESSION_KEY.trim();
  }

  return "";
}

async function findStoredWechatSessionKey(context, openid) {
  if (!openid || !context?.__cloudbaseDb) {
    return "";
  }

  try {
    const response = await context.__cloudbaseDb
      .collection("wechatSessions")
      .where({
        openid,
      })
      .limit(1)
      .get();
    const sessionKey = response?.data?.[0]?.sessionKey;

    return typeof sessionKey === "string" ? sessionKey.trim() : "";
  } catch {
    return "";
  }
}

function readBase64Text(value) {
  const text = typeof value === "string" ? value.trim() : "";

  return /^[A-Za-z0-9+/=]+$/.test(text) ? text : "";
}

function makeWechatGroupKey(decryptedGroupId) {
  return `wxgrp_${hashString(decryptedGroupId).toString(36)}`;
}

function hashString(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function getPredictionRankScore(prediction) {
  if (
    typeof prediction.groupRankScore === "number" &&
    Number.isFinite(prediction.groupRankScore)
  ) {
    return prediction.groupRankScore;
  }

  const settlementResult = prediction.settlementResult;

  if (settlementResult) {
    if (!settlementResult.correct) {
      return 2;
    }

    return (
      (LEVEL_SETTLED_SCORE[prediction.level] || 0) +
      (settlementResult.perfect ? 20 : 0)
    );
  }

  return LEVEL_PARTICIPATION_SCORE[prediction.level] || 1;
}

function pickBestLevel(left, right) {
  return (LEVEL_ORDER[right] || 0) > (LEVEL_ORDER[left] || 0) ? right : left;
}

async function safeFindPlayer(store, userId, playerId) {
  if (!store || typeof store.findPlayer !== "function") {
    return null;
  }

  try {
    return await store.findPlayer(userId, playerId);
  } catch (error) {
    return null;
  }
}

function compareRankEntries(left, right) {
  if (right.score !== left.score) {
    return right.score - left.score;
  }

  if (right.predictionCount !== left.predictionCount) {
    return right.predictionCount - left.predictionCount;
  }

  if ((right.submittedAt || "") !== (left.submittedAt || "")) {
    return (left.submittedAt || "").localeCompare(right.submittedAt || "");
  }

  return `${left.userId}:${left.playerId}`.localeCompare(
    `${right.userId}:${right.playerId}`,
  );
}

function makeFallbackPlayerName(index) {
  return `群友${index}`;
}

function makeHitText(bestLevel, score) {
  return `${bestLevel} 趣味预测 ${score}分`;
}

function getMockGroupRankEntries(sourceGroupKey) {
  return [
    {
      rank: 1,
      userId: `${sourceGroupKey}_mock_user_1`,
      playerId: `${sourceGroupKey}_mock_player_1`,
      playerName: "晴空前锋",
      score: 4,
      predictionCount: 1,
      bestLevel: "SUPER",
      hitText: "SUPER 趣味预测 4分",
    },
    {
      rank: 2,
      userId: `${sourceGroupKey}_mock_user_2`,
      playerId: `${sourceGroupKey}_mock_player_2`,
      playerName: "海风铁卫",
      score: 3,
      predictionCount: 1,
      bestLevel: "L3",
      hitText: "L3 趣味预测 3分",
    },
    {
      rank: 3,
      userId: `${sourceGroupKey}_mock_user_3`,
      playerId: `${sourceGroupKey}_mock_player_3`,
      playerName: "星火门将",
      score: 2,
      predictionCount: 1,
      bestLevel: "L2",
      hitText: "L2 趣味预测 2分",
    },
  ];
}

module.exports = {
  main,
  _internals: {
    MOCK_GROUP_KEY,
    buildGroupRankEntries,
    getPredictionRankScore,
    makeWechatGroupKey,
    normalizeGroupKey,
  },
};
