const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  ok,
  resolveOpenId,
  state,
  toIso,
  userIdFromOpenId,
} = require("../match/mock-store");

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "login") {
    return login(event, context);
  }

  if (action === "getProfile") {
    return getProfile(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported auth action: ${action || "empty"}`,
    context,
  );
}

async function login(event, context) {
  const payload = getPayload(event);
  const codeSession = await resolveCodeSession(payload, context);
  const openid = codeSession.openid || resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const now = toIso(getServerNow(event));
  const profile = sanitizeProfile(payload.profile);
  const user = await upsertUser({
    event,
    context,
    openid,
    unionid: codeSession.unionid || readContextUnionId(context),
    profile,
    now,
  });
  const sessionKey = codeSession.session_key || readServerSessionKey(context);

  if (sessionKey) {
    await upsertWechatSession({
      event,
      context,
      openid,
      sessionKey,
      now,
    });
  }

  return ok(
    {
      user,
      playerId: user.playerId,
      onboardingCompleted: user.onboardingCompleted,
      serverTime: now,
    },
    context,
  );
}

async function getProfile(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const user = await findUser({
    event,
    context,
    openid,
  });

  if (!user) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const userId = userIdFromOpenId(openid);
  const profile = await findPlayerAndInventory({
    event,
    context,
    userId,
  });

  return ok(
    {
      user,
      player: profile.player,
      inventory: profile.inventory,
      serverTime: toIso(getServerNow(event)),
    },
    context,
  );
}

async function upsertUser({ event, context, openid, unionid, profile, now }) {
  if (useCloudBase(event, context)) {
    const db = getCloudBaseDb(context);
    const existing = await getOne(db, "users", {
      openid,
    });
    const nextUser = buildUser({
      existing,
      openid,
      unionid,
      profile,
      now,
    });

    await upsertByQuery(db, "users", { openid }, nextUser);
    return nextUser;
  }

  ensureAuthState();
  const existingIndex = state.users.findIndex((item) => item.openid === openid);
  const existing = existingIndex >= 0 ? state.users[existingIndex] : null;
  const nextUser = buildUser({
    existing,
    openid,
    unionid,
    profile,
    now,
  });

  if (existingIndex >= 0) {
    state.users[existingIndex] = nextUser;
  } else {
    state.users.push(nextUser);
  }

  return nextUser;
}

async function findUser({ event, context, openid }) {
  if (useCloudBase(event, context)) {
    return getOne(getCloudBaseDb(context), "users", {
      openid,
    });
  }

  ensureAuthState();
  return state.users.find((item) => item.openid === openid) || null;
}

async function findPlayerAndInventory({ event, context, userId }) {
  if (useCloudBase(event, context)) {
    const db = getCloudBaseDb(context);

    return {
      player: await getOne(db, "players", { userId }),
      inventory: await getOne(db, "inventories", { userId }),
    };
  }

  return {
    player: state.players.find((item) => item.userId === userId) || undefined,
    inventory:
      state.inventories.find((item) => item.userId === userId) || undefined,
  };
}

async function upsertWechatSession({ event, context, openid, sessionKey, now }) {
  const session = {
    id: openid,
    _id: openid,
    openid,
    sessionKey,
    updatedAt: now,
  };

  if (useCloudBase(event, context)) {
    await upsertByQuery(getCloudBaseDb(context), "wechatSessions", { openid }, session);
    return session;
  }

  ensureAuthState();
  const existingIndex = state.wechatSessions.findIndex(
    (item) => item.openid === openid,
  );

  if (existingIndex >= 0) {
    state.wechatSessions[existingIndex] = {
      ...state.wechatSessions[existingIndex],
      ...session,
    };
  } else {
    state.wechatSessions.push(session);
  }

  return session;
}

function buildUser({ existing, openid, unionid, profile, now }) {
  const userId = userIdFromOpenId(openid);

  return {
    id: existing?.id || userId,
    _id: existing?._id || userId,
    openid,
    ...(unionid || existing?.unionid ? { unionid: unionid || existing.unionid } : {}),
    profile: {
      ...(existing?.profile || {}),
      ...profile,
    },
    playerId: existing?.playerId,
    currentTeamId: existing?.currentTeamId,
    onboardingCompleted: Boolean(existing?.onboardingCompleted),
    status: existing?.status || "active",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    lastLoginAt: now,
  };
}

async function resolveCodeSession(payload, context) {
  if (!payload.code && !payload.loginCode) {
    return {};
  }

  if (context?.__wechatCodeSessionResponse) {
    return context.__wechatCodeSessionResponse;
  }

  return fetchWechatCodeSession(payload.code || payload.loginCode);
}

async function fetchWechatCodeSession(code) {
  const appid = process.env.WECHAT_APPID || process.env.WX_APPID;
  const secret = process.env.WECHAT_APP_SECRET || process.env.WX_APP_SECRET;

  if (!appid || !secret || typeof fetch !== "function") {
    return {};
  }

  const params = new URLSearchParams({
    appid,
    secret,
    js_code: code,
    grant_type: "authorization_code",
  });
  const response = await fetch(
    `https://api.weixin.qq.com/sns/jscode2session?${params.toString()}`,
  );
  const data = await response.json();

  if (data?.errcode) {
    return {};
  }

  return data || {};
}

function sanitizeProfile(profile) {
  if (!profile || typeof profile !== "object") {
    return {};
  }

  return {
    ...(typeof profile.nickname === "string"
      ? { nickname: profile.nickname.slice(0, 24) }
      : {}),
    ...(typeof profile.avatarUrl === "string"
      ? { avatarUrl: profile.avatarUrl.slice(0, 256) }
      : {}),
    ...(typeof profile.countryCode === "string"
      ? { countryCode: profile.countryCode.slice(0, 8) }
      : {}),
  };
}

function readContextUnionId(context) {
  return typeof context?.UNIONID === "string" ? context.UNIONID : "";
}

function readServerSessionKey(context) {
  if (typeof context?.SESSION_KEY === "string") {
    return context.SESSION_KEY.trim();
  }

  if (typeof context?.sessionKey === "string") {
    return context.sessionKey.trim();
  }

  if (typeof context?.__wechatSessionKey === "string") {
    return context.__wechatSessionKey.trim();
  }

  return "";
}

function ensureAuthState() {
  if (!Array.isArray(state.users)) {
    state.users = [];
  }

  if (!Array.isArray(state.wechatSessions)) {
    state.wechatSessions = [];
  }
}

function useCloudBase(event, context) {
  const payload = getPayload(event);

  return payload.__store === "cloudbase" || Boolean(context?.__cloudbaseDb);
}

function getCloudBaseDb(context) {
  if (!context?.__cloudbaseDb) {
    throw new Error("auth cloudbase mode requires __cloudbaseDb or CloudBase runtime");
  }

  return context.__cloudbaseDb;
}

async function getOne(db, collectionName, query) {
  const response = await db.collection(collectionName).where(query).limit(1).get();
  return response.data?.[0] || null;
}

async function upsertByQuery(db, collectionName, query, doc) {
  const existing = await getOne(db, collectionName, query);

  if (existing) {
    await db.collection(collectionName).where(query).update({
      data: doc,
    });
    return doc;
  }

  await db.collection(collectionName).add({
    data: doc,
  });
  return doc;
}

module.exports = {
  main,
};
