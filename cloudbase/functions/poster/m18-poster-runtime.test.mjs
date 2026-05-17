import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const posterFunction = require("./index.js");
const { resetMemoryStore } = require("../_shared/store.js");

const mockContext = {
  requestId: "req_m18_poster_runtime",
};
const now = "2026-05-17T08:00:00.000Z";

resetMemoryStore();

const unauthenticated = await posterFunction.main(
  {
    __store: "memory",
    __mockNow: now,
    action: "renderConfig",
    templateId: "poster_promotion_static",
  },
  mockContext,
);

assert.equal(unauthenticated.ok, false);
assert.equal(unauthenticated.errorCode, "AUTH_REQUIRED");

const renderConfig = await posterFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_poster",
    __mockNow: now,
    action: "renderConfig",
    templateId: "poster_promotion_static",
    posterData: {
      projectName: "夏日足球杯",
      playerName: "晴空前锋",
      rankLabel: "主力",
      previousRankLabel: "预备队",
      newRankLabel: "主力",
      hitResultText: "三连命中后晋升主力",
      miniProgramCodePlaceholder: "小程序码占位",
    },
    sourceScene: "promotion",
  },
  mockContext,
);

assert.equal(renderConfig.ok, true);
assert.equal(renderConfig.data.template.id, "poster_promotion_static");
assert.equal(renderConfig.data.imagePath.startsWith("cloud://poster-runtime/"), true);
assert.equal(renderConfig.data.posterMeta.templateId, "poster_promotion_static");
assert.equal(renderConfig.data.posterMeta.userId, "user_openid_m18_poster");
assert.equal(renderConfig.data.posterMeta.sourceScene, "promotion");
assert.equal(renderConfig.data.posterMeta.status, "rendered");
assert.equal(renderConfig.data.posterMeta.posterData.playerName, "晴空前锋");
assert.equal(renderConfig.data.sharePayload.title.includes("夏日足球杯"), true);
assert.equal(JSON.stringify(renderConfig.data).includes("FIFA"), false);
assert.equal(JSON.stringify(renderConfig.data).includes("投注"), false);

const saveMeta = await posterFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_poster",
    __mockNow: now,
    action: "savePosterMeta",
    posterMeta: renderConfig.data.posterMeta,
  },
  mockContext,
);

assert.equal(saveMeta.ok, true);
assert.equal(saveMeta.data.posterMeta.id, renderConfig.data.posterMeta.id);
assert.equal(saveMeta.data.posterMeta.status, "saved");
assert.equal(saveMeta.data.idempotent, false);

const repeatedSave = await posterFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_poster",
    __mockNow: now,
    action: "savePosterMeta",
    posterMeta: renderConfig.data.posterMeta,
  },
  mockContext,
);

assert.equal(repeatedSave.ok, true);
assert.equal(repeatedSave.data.idempotent, true);

const invalidTemplate = await posterFunction.main(
  {
    __store: "memory",
    __mockOpenid: "openid_m18_poster",
    __mockNow: now,
    action: "renderConfig",
    templateId: "poster_world_cup_official",
  },
  mockContext,
);

assert.equal(invalidTemplate.ok, false);
assert.equal(invalidTemplate.errorCode, "REQUEST_INVALID");

console.log("M18 poster runtime passed");
