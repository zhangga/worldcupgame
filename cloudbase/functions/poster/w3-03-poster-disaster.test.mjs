import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const posterFunction = require("./index.js");
const { resetMemoryStore } = require("../_shared/store.js");

const now = "2026-05-18T10:00:00.000Z";
const openid = "openid_w3_03_poster";

function createFailingPosterMetaDb() {
  return {
    collection(collectionName) {
      assert.equal(collectionName, "posterMetas");

      return {
        where() {
          return {
            limit() {
              return {
                async get() {
                  throw new Error("posterMetas unavailable");
                },
              };
            },
          };
        },
      };
    },
  };
}

resetMemoryStore();

const renderConfig = await posterFunction.main(
  {
    __store: "memory",
    __mockOpenid: openid,
    __mockNow: now,
    action: "renderConfig",
    templateId: "poster_promotion_static",
    sourceScene: "promotion",
    posterData: {
      playerName: "夏日边锋",
      previousRankLabel: "预备队",
      newRankLabel: "主力",
      hitResultText: "连续命中后完成晋升",
      miniProgramCodePlaceholder: "小程序码占位",
    },
  },
  {
    requestId: "req_w3_03_poster_render",
  },
);

assert.equal(renderConfig.ok, true);

const saveMeta = await posterFunction.main(
  {
    __store: "cloudbase",
    __mockOpenid: openid,
    __mockNow: now,
    action: "savePosterMeta",
    posterMeta: renderConfig.data.posterMeta,
  },
  {
    requestId: "req_w3_03_poster_save",
    __cloudbaseDb: createFailingPosterMetaDb(),
  },
);

assert.equal(saveMeta.ok, false);
assert.equal(saveMeta.errorCode, "INTERNAL_ERROR");
assert.equal(saveMeta.requestId, "req_w3_03_poster_save");
assert.match(saveMeta.message, /海报暂时保存失败/);
assert.doesNotMatch(saveMeta.message, /posterMetas unavailable/);

console.log("W3-03 poster disaster fallback passed");
