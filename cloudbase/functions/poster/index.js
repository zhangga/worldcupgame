const path = require("path");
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
const { createStore } = require("../_shared/store");

const templateConfig = require(path.resolve(
  __dirname,
  "../../../tools/poster-preview/poster-templates.json",
));

const FORBIDDEN_COPY_PATTERN =
  /FIFA|World Cup|世界杯|官方|球星|梅西|C罗|投注|下注|博彩|彩票/i;
const DEFAULT_PROJECT_NAME = "夏日足球杯";
const VALID_SOURCE_SCENES = new Set([
  "promotion",
  "magic_hit",
  "pk_report",
  "group_prediction",
  "manual_preview",
]);

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "renderConfig") {
    return renderConfig(event, context);
  }

  if (action === "savePosterMeta") {
    return savePosterMeta(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported poster action: ${action || "empty"}`,
    context,
  );
}

async function renderConfig(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);
  const template = findTemplate(payload.templateId);

  if (!template) {
    return fail("REQUEST_INVALID", "poster template is not supported", context);
  }

  const posterData = normalizePosterData(template, payload.posterData || {});

  if (containsForbiddenCopy(posterData)) {
    return fail("REQUEST_INVALID", "poster copy contains forbidden wording", context);
  }

  const renderedAt = toIso(getServerNow(event));
  const userId = userIdFromOpenId(openid);
  const sourceScene = normalizeSourceScene(payload.sourceScene, template.type);
  const posterMeta = {
    id: makePosterMetaId({
      userId,
      templateId: template.id,
      sourceScene,
      posterData,
    }),
    userId,
    templateId: template.id,
    templateType: template.type,
    sourceScene,
    status: "rendered",
    imagePath: makeImagePath(userId, template.id, renderedAt),
    posterData,
    renderVersion: templateConfig.version,
    createdAt: renderedAt,
    updatedAt: renderedAt,
  };

  return ok(
    {
      template: toRuntimeTemplate(template),
      renderConfig: {
        canvas: template.size || templateConfig.canvas,
        fields: template.fields,
        layout: template.layout,
        palette: template.palette,
        assetIds: template.assetIds,
      },
      imagePath: posterMeta.imagePath,
      posterMeta,
      sharePayload: buildSharePayload(template, posterData, posterMeta),
    },
    context,
  );
}

async function savePosterMeta(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);
  const validation = validatePosterMeta(payload.posterMeta, userIdFromOpenId(openid));

  if (!validation.ok) {
    return fail("REQUEST_INVALID", validation.message, context);
  }

  const savedAt = toIso(getServerNow(event));
  const posterMeta = {
    ...validation.value,
    status: "saved",
    updatedAt: savedAt,
    savedAt,
  };
  const store = createStore(event, context);
  let existing = null;
  let savedPosterMeta = null;

  try {
    existing = await findPosterMeta(store, posterMeta.id);
    savedPosterMeta = await upsertPosterMeta(store, posterMeta);
  } catch (error) {
    return fail(
      "INTERNAL_ERROR",
      "海报暂时保存失败，请稍后重试",
      context,
    );
  }

  return ok(
    {
      posterMeta: savedPosterMeta,
      idempotent: Boolean(existing && existing.status === "saved"),
    },
    context,
  );
}

function findTemplate(templateId) {
  return templateConfig.templates.find((template) => template.id === templateId);
}

function normalizePosterData(template, input) {
  const result = {};

  for (const field of template.fields) {
    const fallback = template.sampleData?.[field] || template.copy?.[field] || "";
    const value = input[field] ?? fallback;
    result[field] = sanitizeCopy(value);
  }

  result.projectName = DEFAULT_PROJECT_NAME;
  return result;
}

function sanitizeCopy(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, 48);
}

function containsForbiddenCopy(value) {
  return FORBIDDEN_COPY_PATTERN.test(JSON.stringify(value));
}

function normalizeSourceScene(value, templateType) {
  const sourceScene = typeof value === "string" ? value.trim() : "";

  if (VALID_SOURCE_SCENES.has(sourceScene)) {
    return sourceScene;
  }

  return templateType;
}

function toRuntimeTemplate(template) {
  return {
    id: template.id,
    name: template.name,
    type: template.type,
    package: template.package,
    size: template.size,
    fields: template.fields,
    copy: template.copy,
  };
}

function buildSharePayload(template, posterData, posterMeta) {
  return {
    title: `${DEFAULT_PROJECT_NAME} · ${template.name}`,
    imagePath: posterMeta.imagePath,
    query: {
      source: "poster_share",
      templateId: template.id,
      posterId: posterMeta.id,
      playerName: posterData.playerName,
    },
  };
}

function validatePosterMeta(value, userId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return validationFailure("posterMeta is required");
  }

  if (typeof value.id !== "string" || value.id.trim().length === 0) {
    return validationFailure("posterMeta.id is required");
  }

  if (value.userId !== userId) {
    return validationFailure("posterMeta does not belong to current user");
  }

  if (!findTemplate(value.templateId)) {
    return validationFailure("posterMeta.templateId is not supported");
  }

  if (
    typeof value.imagePath !== "string" ||
    !value.imagePath.startsWith("cloud://poster-runtime/")
  ) {
    return validationFailure("posterMeta.imagePath is invalid");
  }

  if (containsForbiddenCopy(value.posterData || {})) {
    return validationFailure("posterMeta contains forbidden wording");
  }

  return {
    ok: true,
    value: {
      ...value,
      id: value.id.trim(),
      posterData: value.posterData || {},
    },
  };
}

async function findPosterMeta(store, posterId) {
  if (store.kind === "memory") {
    return ensurePosterMetaState().find((item) => item.id === posterId) || null;
  }

  if (typeof store._getOne === "function") {
    return store._getOne("posterMetas", {
      id: posterId,
    });
  }

  return null;
}

async function upsertPosterMeta(store, posterMeta) {
  if (store.kind === "memory") {
    const posterMetas = ensurePosterMetaState();
    const existingIndex = posterMetas.findIndex((item) => item.id === posterMeta.id);
    const nextPosterMeta = clone(posterMeta);

    if (existingIndex >= 0) {
      posterMetas[existingIndex] = nextPosterMeta;
      return nextPosterMeta;
    }

    posterMetas.push(nextPosterMeta);
    return nextPosterMeta;
  }

  if (typeof store._upsertById === "function") {
    return store._upsertById("posterMetas", posterMeta);
  }

  return posterMeta;
}

function ensurePosterMetaState() {
  if (!Array.isArray(state.posterMetas)) {
    state.posterMetas = [];
  }

  return state.posterMetas;
}

function makeImagePath(userId, templateId, renderedAt) {
  return `cloud://poster-runtime/${templateId}/${hashString(
    `${userId}:${templateId}:${renderedAt}`,
  ).toString(36)}.png`;
}

function makePosterMetaId({ userId, templateId, sourceScene, posterData }) {
  return `poster_${hashString(
    `${userId}:${templateId}:${sourceScene}:${JSON.stringify(posterData)}`,
  ).toString(36)}`;
}

function hashString(value) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function validationFailure(message) {
  return {
    ok: false,
    message,
  };
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

module.exports = {
  main,
  _internals: {
    findTemplate,
    makePosterMetaId,
    normalizePosterData,
  },
};
