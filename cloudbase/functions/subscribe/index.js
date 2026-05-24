const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  ok,
  resolveOpenId,
  toIso,
  userIdFromOpenId,
} = require("../match/mock-store");

const SCENE_SETTLEMENT_RESULT_READY = "settlement_result_ready";
const VALID_PREFERENCE_STATUSES = new Set(["authorized", "denied"]);

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (!action || action === "getSettlementReminderConfig") {
    return getSettlementReminderConfig(event, context);
  }

  if (action === "recordSettlementReminderPreference") {
    return recordSettlementReminderPreference(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported subscribe action: ${action || "empty"}`,
    context,
  );
}

async function getSettlementReminderConfig(event, context) {
  const payload = getPayload(event);
  const templateId = normalizeTemplateId(payload.templateId);
  const requestedAt = toIso(getServerNow(event));

  if (!templateId) {
    return ok(
      {
        scene: SCENE_SETTLEMENT_RESULT_READY,
        available: false,
        templateStatus: "missing",
        hiddenReason: "template_missing",
        requestedAt,
      },
      context,
    );
  }

  return ok(
    {
      scene: SCENE_SETTLEMENT_RESULT_READY,
      available: true,
      templateStatus: "ready",
      templateId,
      requestedAt,
    },
    context,
  );
}

async function recordSettlementReminderPreference(event, context) {
  const openid = resolveOpenId(event, context);

  if (!openid) {
    return fail("AUTH_REQUIRED", "需要登录后继续", context);
  }

  const payload = getPayload(event);
  const input = validatePreferencePayload(payload);

  if (!input.ok) {
    return fail("REQUEST_INVALID", input.message, context);
  }

  const userId = userIdFromOpenId(openid);
  const recordedAt = toIso(getServerNow(event));
  const preference = {
    preferenceKey: makePreferenceKey(userId, input.matchId, input.templateId),
    templateId: input.templateId,
    matchId: input.matchId,
    status: input.status,
    shouldRequestAgain: input.status !== "denied",
    message:
      input.status === "denied"
        ? "已关闭赛后提醒，不再打扰"
        : "赛后结算提醒已开启",
    recordedAt,
  };

  return ok(preference, context);
}

function validatePreferencePayload(payload) {
  const templateId = normalizeTemplateId(payload.templateId);

  if (!templateId) {
    return validationFailure("templateId is required");
  }

  const matchId =
    typeof payload.matchId === "string" && payload.matchId.trim()
      ? payload.matchId.trim()
      : "";

  if (!matchId) {
    return validationFailure("matchId is required");
  }

  const status = typeof payload.status === "string" ? payload.status.trim() : "";

  if (!VALID_PREFERENCE_STATUSES.has(status)) {
    return validationFailure("status must be authorized or denied");
  }

  return {
    ok: true,
    templateId,
    matchId,
    status,
  };
}

function normalizeTemplateId(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function makePreferenceKey(userId, matchId, templateId) {
  return [
    "subscribe",
    userId,
    matchId,
    templateId,
  ].join("_");
}

function validationFailure(message) {
  return {
    ok: false,
    message,
  };
}

module.exports = {
  main,
  getSettlementReminderConfig,
  recordSettlementReminderPreference,
};
