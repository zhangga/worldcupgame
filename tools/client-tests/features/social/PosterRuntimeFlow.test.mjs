import assert from "node:assert/strict";

const {
  generateAndSavePoster,
  getPosterImageSaveErrorMessage,
  getPosterRuntimeErrorMessage,
  savePosterImageToAlbum,
  toPosterShareRequest,
} = await import("../../../../client/assets/scripts/features/social/PosterRuntimeFlow.ts");
const {
  buildPosterPreviewModel,
} = await import("../../../../client/assets/scripts/features/social/PosterTemplateCatalog.ts");
const {
  toPkPosterFieldData,
} = await import("../../../../client/assets/scripts/features/social/FriendPkReport.ts");
const { MockApiClient } = await import("../../../../client/assets/scripts/services/api/MockApiClient.ts");

const api = new MockApiClient();

const result = await generateAndSavePoster({
  api,
  templateId: "poster_promotion_static",
  sourceScene: "promotion",
  posterData: {
    playerName: "晴空前锋",
    rankLabel: "主力",
    previousRankLabel: "预备队",
    newRankLabel: "主力",
    hitResultText: "三连命中后晋升主力",
    miniProgramCodePlaceholder: "扫码回到夏日足球杯",
  },
});

assert.equal(result.ok, true);
assert.equal(result.poster.template.id, "poster_promotion_static");
assert.equal(result.poster.posterMeta.status, "saved");
assert.equal(result.poster.imagePath.startsWith("cloud://poster-runtime/"), true);
assert.equal(result.poster.sharePayload.title.includes("夏日足球杯"), true);
assert.equal(result.poster.sharePayload.query.source, "poster_share");
assert.equal(result.poster.idempotent, false);
assert.equal(JSON.stringify(result.poster).includes("FIFA"), false);
assert.equal(JSON.stringify(result.poster).includes("投注"), false);
assert.doesNotMatch(
  Object.values(result.poster.posterMeta.posterData).join("\n"),
  /占位|placeholder/i,
);

const shareRequest = toPosterShareRequest(result.poster);

assert.equal(shareRequest.title, result.poster.sharePayload.title);
assert.equal(shareRequest.imageUrl, result.poster.imagePath);
assert.equal(shareRequest.query.posterId, result.poster.posterMeta.id);
assert.equal(shareRequest.query.templateId, "poster_promotion_static");

const imageSaveSuccess = await savePosterImageToAlbum(
  {
    runtime: "wechat",
    init: async () => {},
    login: async () => ({ provider: "mock", anonymousId: "mock-user" }),
    getLaunchContext: () => ({}),
    showToast: () => {},
    shareAppMessage: () => {},
    saveImageToPhotosAlbum: async (imagePath) => ({
      ok: true,
      savedPath: imagePath,
    }),
  },
  result.poster,
);

assert.equal(imageSaveSuccess.ok, true);
assert.equal(imageSaveSuccess.savedPath, result.poster.imagePath);

const imageSaveUnsupported = await savePosterImageToAlbum(
  {
    runtime: "editor",
    init: async () => {},
    login: async () => ({ provider: "mock", anonymousId: "mock-user" }),
    getLaunchContext: () => ({}),
    showToast: () => {},
    shareAppMessage: () => {},
  },
  result.poster,
);

assert.equal(imageSaveUnsupported.ok, false);
assert.equal(imageSaveUnsupported.reason, "unsupported");
assert.equal(
  getPosterImageSaveErrorMessage(imageSaveUnsupported),
  "当前环境暂不支持保存图片，可先使用分享",
);

const imageSaveFailure = await savePosterImageToAlbum(
  {
    runtime: "wechat",
    init: async () => {},
    login: async () => ({ provider: "mock", anonymousId: "mock-user" }),
    getLaunchContext: () => ({}),
    showToast: () => {},
    shareAppMessage: () => {},
    saveImageToPhotosAlbum: async () => {
      throw new Error("wx.saveImageToPhotosAlbum failed for cloud://secret-path");
    },
  },
  result.poster,
);

assert.equal(imageSaveFailure.ok, false);
assert.equal(imageSaveFailure.reason, "save_failed");
assert.equal(
  getPosterImageSaveErrorMessage(imageSaveFailure),
  "海报暂时无法保存到相册，请稍后重试",
);
assert.equal(getPosterImageSaveErrorMessage(imageSaveFailure).includes("cloud://"), false);

const repeated = await generateAndSavePoster({
  api,
  templateId: "poster_promotion_static",
  sourceScene: "promotion",
  posterData: {
    playerName: "晴空前锋",
    rankLabel: "主力",
    previousRankLabel: "预备队",
    newRankLabel: "主力",
    hitResultText: "三连命中后晋升主力",
    miniProgramCodePlaceholder: "扫码回到夏日足球杯",
  },
});

assert.equal(repeated.ok, true);
assert.equal(repeated.poster.posterMeta.id, result.poster.posterMeta.id);
assert.equal(repeated.poster.idempotent, true);

const invalidTemplate = await generateAndSavePoster({
  api,
  templateId: "poster_world_cup_official",
  sourceScene: "promotion",
  posterData: {
    playerName: "晴空前锋",
  },
});

assert.equal(invalidTemplate.ok, false);
assert.equal(invalidTemplate.errorCode, "REQUEST_INVALID");
assert.equal(
  getPosterRuntimeErrorMessage(invalidTemplate),
  "海报生成失败，请稍后重试",
);

const saveFailure = await generateAndSavePoster({
  api: {
    poster: {
      renderConfig: async () => ({
        ok: true,
        requestId: "req_render_ok",
        data: result.poster,
      }),
      savePosterMeta: async () => ({
        ok: false,
        errorCode: "INTERNAL_ERROR",
        message: "posterMetas unavailable",
        requestId: "req_save_failed",
      }),
    },
  },
  templateId: "poster_promotion_static",
});

assert.equal(saveFailure.ok, false);
assert.equal(saveFailure.errorCode, "INTERNAL_ERROR");
assert.equal(
  getPosterRuntimeErrorMessage(saveFailure),
  "海报暂时保存失败，请稍后重试",
);
assert.equal(getPosterRuntimeErrorMessage(saveFailure).includes("posterMetas"), false);

const previewModel = buildPosterPreviewModel("poster_magic_hit_static");
assert.equal(previewModel.data.miniProgramCodePlaceholder, "扫码回到夏日足球杯");
assert.doesNotMatch(Object.values(previewModel.data).join("\n"), /占位|placeholder/i);

const pkPosterData = toPkPosterFieldData({
  seed: "pk_seed",
  leftPlayer: {
    id: "player_left",
    name: "晴空前锋",
    rank: "starter",
  },
  rightPlayer: {
    id: "player_right",
    name: "海风铁卫",
  },
  score: {
    left: 3,
    right: 2,
  },
  scoreText: "3 : 2",
  winner: "left",
  events: [],
});

assert.equal(pkPosterData.miniProgramCodePlaceholder, "扫码回到夏日足球杯");
assert.doesNotMatch(Object.values(pkPosterData).join("\n"), /占位|placeholder/i);

console.log("PosterRuntimeFlow passed");
