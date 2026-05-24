import assert from "node:assert/strict";
import { createCipheriv } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const socialFunction = require("./index.js");
const { resetMemoryStore } = require("../_shared/store.js");

const mockContext = {
  requestId: "req_m18_group_context",
};
const now = "2026-05-17T08:00:00.000Z";
const sessionKey = Buffer.from("0123456789abcdef").toString("base64");
const encryptedIv = Buffer.from("abcdef9876543210").toString("base64");

resetMemoryStore();

const unauthenticated = await socialFunction.main(
  {
    __store: "memory",
    __mockNow: now,
    action: "resolveGroupContext",
    shareTicket: "share_ticket_001",
  },
  mockContext,
);

assert.equal(unauthenticated.ok, false);
assert.equal(unauthenticated.errorCode, "AUTH_REQUIRED");

const resolved = await socialFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_group",
    __mockNow: now,
    action: "resolveGroupContext",
    shareTicket: "share_ticket_001",
    decryptedGroupId: "wechat-group-open-gid-001",
  },
  mockContext,
);

assert.equal(resolved.ok, true);
assert.equal(resolved.data.sourceGroupKey.startsWith("wxgrp_"), true);
assert.equal(resolved.data.groupKeyMode, "wechat_group");
assert.equal(resolved.data.resolved, true);
assert.equal(resolved.data.fallbackReason, undefined);
assert.equal(resolved.data.sourceGroupKey.includes("wechat-group-open-gid-001"), false);

const repeated = await socialFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_group",
    __mockNow: now,
    action: "resolveGroupContext",
    shareTicket: "share_ticket_001",
    decryptedGroupId: "wechat-group-open-gid-001",
  },
  mockContext,
);

assert.equal(repeated.data.sourceGroupKey, resolved.data.sourceGroupKey);

const encryptedGroupPayload = encryptWechatGroupPayload({
  sessionKey,
  iv: encryptedIv,
  openGId: "wechat-group-open-gid-encrypted-001",
});
const encryptedResolved = await socialFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_group",
    __mockNow: now,
    action: "resolveGroupContext",
    shareTicket: "share_ticket_encrypted_001",
    encryptedData: encryptedGroupPayload,
    iv: encryptedIv,
  },
  {
    ...mockContext,
    __wechatSessionKeysByOpenid: {
      openid_m18_group: sessionKey,
    },
  },
);

assert.equal(encryptedResolved.ok, true);
assert.equal(encryptedResolved.data.groupKeyMode, "wechat_group");
assert.equal(encryptedResolved.data.resolved, true);
assert.equal(encryptedResolved.data.fallbackReason, undefined);
assert.equal(
  encryptedResolved.data.sourceGroupKey.includes(
    "wechat-group-open-gid-encrypted-001",
  ),
  false,
);

const encryptedFromSessionStore = await socialFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_group",
    __mockNow: now,
    action: "resolveGroupContext",
    shareTicket: "share_ticket_encrypted_002",
    encryptedData: encryptWechatGroupPayload({
      sessionKey,
      iv: encryptedIv,
      openGId: "wechat-group-open-gid-store-001",
    }),
    iv: encryptedIv,
  },
  {
    ...mockContext,
    __cloudbaseDb: createWechatSessionDb({
      openid: "openid_m18_group",
      sessionKey,
    }),
  },
);

assert.equal(encryptedFromSessionStore.ok, true);
assert.equal(encryptedFromSessionStore.data.groupKeyMode, "wechat_group");
assert.equal(encryptedFromSessionStore.data.resolved, true);
assert.equal(encryptedFromSessionStore.data.fallbackReason, undefined);
assert.equal(
  encryptedFromSessionStore.data.sourceGroupKey.includes(
    "wechat-group-open-gid-store-001",
  ),
  false,
);

const fallback = await socialFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_group",
    __mockNow: now,
    action: "resolveGroupContext",
    shareTicket: "share_ticket_without_decrypt",
  },
  mockContext,
);

assert.equal(fallback.ok, true);
assert.equal(fallback.data.sourceGroupKey, "mock_group_summer_cup");
assert.equal(fallback.data.groupKeyMode, "mock");
assert.equal(fallback.data.resolved, false);
assert.equal(fallback.data.fallbackReason, "group_decrypt_unavailable");

const provided = await socialFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_group",
    __mockNow: now,
    action: "resolveGroupContext",
    sourceGroupKey: "manual_group_alpha",
  },
  mockContext,
);

assert.equal(provided.ok, true);
assert.equal(provided.data.sourceGroupKey, "manual_group_alpha");
assert.equal(provided.data.groupKeyMode, "provided");

console.log("M18 group context resolution passed");

function encryptWechatGroupPayload({ sessionKey, iv, openGId }) {
  const cipher = createCipheriv(
    "aes-128-cbc",
    Buffer.from(sessionKey, "base64"),
    Buffer.from(iv, "base64"),
  );
  const payload = JSON.stringify({
    openGId,
    watermark: {
      appid: "mock-summer-cup-appid",
      timestamp: 1778995200,
    },
  });

  return Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]).toString(
    "base64",
  );
}

function createWechatSessionDb(session) {
  return {
    collection(collectionName) {
      assert.equal(collectionName, "wechatSessions");

      return {
        where(query) {
          assert.equal(query.openid, session.openid);

          return {
            limit(limit) {
              assert.equal(limit, 1);

              return {
                async get() {
                  return {
                    data: [session],
                  };
                },
              };
            },
          };
        },
      };
    },
  };
}
