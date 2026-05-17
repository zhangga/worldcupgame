import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const socialFunction = require("./index.js");
const { resetMemoryStore } = require("../_shared/store.js");

const mockContext = {
  requestId: "req_m18_group_context",
};
const now = "2026-05-17T08:00:00.000Z";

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
