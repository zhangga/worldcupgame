import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const authFunction = require("./index.js");

const now = "2026-05-18T09:00:00.000Z";
const requestId = "req_w2_02_auth_session";
const sessionKey = Buffer.from("0123456789abcdef").toString("base64");
const refreshedSessionKey = Buffer.from("abcdef9876543210").toString("base64");

const unauthenticated = await authFunction.main(
  {
    __store: "memory",
    __mockNow: now,
    action: "login",
  },
  {
    requestId,
  },
);

assert.equal(unauthenticated.ok, false);
assert.equal(unauthenticated.errorCode, "AUTH_REQUIRED");

const db = createAuthDb();
const loginByCode = await authFunction.main(
  {
    __store: "cloudbase",
    __mockNow: now,
    action: "login",
    code: "wx_login_code_001",
    profile: {
      nickname: "晴空前锋",
      avatarUrl: "https://example.com/avatar.png",
      countryCode: "CN",
    },
  },
  {
    requestId,
    __cloudbaseDb: db,
    __wechatCodeSessionResponse: {
      openid: "openid_auth_session_001",
      unionid: "unionid_auth_session_001",
      session_key: sessionKey,
    },
  },
);

assert.equal(loginByCode.ok, true);
assert.equal(loginByCode.data.user.id, "user_openid_auth_session_001");
assert.equal(loginByCode.data.user.openid, "openid_auth_session_001");
assert.equal(loginByCode.data.user.unionid, "unionid_auth_session_001");
assert.equal(loginByCode.data.user.profile.nickname, "晴空前锋");
assert.equal(loginByCode.data.onboardingCompleted, false);
assert.equal(JSON.stringify(loginByCode.data).includes(sessionKey), false);

assert.equal(db.data.users.length, 1);
assert.equal(db.data.users[0].openid, "openid_auth_session_001");
assert.equal(db.data.users[0].lastLoginAt, now);
assert.equal(db.data.wechatSessions.length, 1);
assert.equal(db.data.wechatSessions[0].openid, "openid_auth_session_001");
assert.equal(db.data.wechatSessions[0].sessionKey, sessionKey);
assert.equal(db.data.wechatSessions[0].updatedAt, now);

const refreshed = await authFunction.main(
  {
    __store: "cloudbase",
    __mockNow: "2026-05-18T09:05:00.000Z",
    action: "login",
    code: "wx_login_code_002",
    profile: {
      nickname: "晴空门将",
    },
  },
  {
    requestId: "req_w2_02_auth_session_refresh",
    __cloudbaseDb: db,
    __wechatCodeSessionResponse: {
      openid: "openid_auth_session_001",
      unionid: "unionid_auth_session_001",
      session_key: refreshedSessionKey,
    },
  },
);

assert.equal(refreshed.ok, true);
assert.equal(refreshed.data.user.profile.nickname, "晴空门将");
assert.equal(db.data.users.length, 1);
assert.equal(db.data.wechatSessions.length, 1);
assert.equal(db.data.wechatSessions[0].sessionKey, refreshedSessionKey);
assert.equal(db.data.wechatSessions[0].updatedAt, "2026-05-18T09:05:00.000Z");

db.data.players.push({
  id: "player_auth_session_001",
  userId: "user_openid_auth_session_001",
  name: "晴空门将",
});
db.data.inventories.push({
  id: "inventory_auth_session_001",
  userId: "user_openid_auth_session_001",
  balances: {
    training_point: 18,
  },
});
db.data.users[0].playerId = "player_auth_session_001";
db.data.users[0].onboardingCompleted = true;

const profile = await authFunction.main(
  {
    __store: "cloudbase",
    __mockNow: now,
    action: "getProfile",
  },
  {
    requestId: "req_w2_02_auth_profile",
    OPENID: "openid_auth_session_001",
    __cloudbaseDb: db,
  },
);

assert.equal(profile.ok, true);
assert.equal(profile.data.user.id, "user_openid_auth_session_001");
assert.equal(profile.data.player.id, "player_auth_session_001");
assert.equal(profile.data.inventory.id, "inventory_auth_session_001");

const loginWithoutSessionKey = await authFunction.main(
  {
    __store: "cloudbase",
    __mockNow: now,
    action: "login",
  },
  {
    requestId: "req_w2_02_auth_no_session",
    OPENID: "openid_auth_without_session",
    __cloudbaseDb: db,
  },
);

assert.equal(loginWithoutSessionKey.ok, true);
assert.equal(
  db.data.wechatSessions.some(
    (session) => session.openid === "openid_auth_without_session",
  ),
  false,
);

console.log("W2-02 auth session storage passed");

function createAuthDb() {
  const data = {
    users: [],
    wechatSessions: [],
    players: [],
    inventories: [],
  };

  return {
    data,
    collection(collectionName) {
      assert.ok(
        Object.prototype.hasOwnProperty.call(data, collectionName),
        `unexpected collection ${collectionName}`,
      );

      return {
        where(query) {
          return {
            limit(limit) {
              return {
                async get() {
                  return {
                    data: data[collectionName]
                      .filter((item) => matchesQuery(item, query))
                      .slice(0, limit),
                  };
                },
              };
            },
            async update({ data: patch }) {
              let updated = 0;

              data[collectionName] = data[collectionName].map((item) => {
                if (!matchesQuery(item, query)) {
                  return item;
                }

                updated += 1;
                return {
                  ...item,
                  ...patch,
                };
              });

              return {
                updated,
                stats: {
                  updated,
                },
              };
            },
          };
        },
        async add({ data: doc }) {
          data[collectionName].push({
            ...doc,
          });

          return {
            id: doc._id || doc.id,
          };
        },
      };
    },
  };
}

function matchesQuery(item, query) {
  return Object.entries(query).every(([key, value]) => item[key] === value);
}
