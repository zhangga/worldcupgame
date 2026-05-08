const {
  addSettlementJob,
  fail,
  findMatch,
  findSettlementJob,
  getAction,
  getPayload,
  getServerNow,
  isAdminRequest,
  isSystemRequest,
  listPredictionsForMatch,
  makeSettlementJobId,
  ok,
  toIso,
} = require("../match/mock-store");

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (action === "settleMatch" || action === "enqueue") {
    return settleMatch(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported settlement action: ${action || "empty"}`,
    context,
  );
}

function settleMatch(event, context) {
  if (!isAdminRequest(event, context) && !isSystemRequest(event, context)) {
    return fail("AUTH_REQUIRED", "需要管理员或系统权限", context);
  }

  const payload = getPayload(event);

  if (!payload.matchId) {
    return fail("REQUEST_INVALID", "matchId is required", context);
  }

  const match = findMatch(payload.matchId);

  if (!match) {
    return fail("MATCH_NOT_FOUND", "比赛不存在", context);
  }

  if (!match.score || !["finished", "settled"].includes(match.status)) {
    return fail("SETTLEMENT_NOT_READY", "比赛结果尚未录入", context);
  }

  const existingJob = findSettlementJob(match.id);

  if (existingJob) {
    return ok(makeSettlementResponse(match, existingJob, true), context);
  }

  const pendingPredictions = listPredictionsForMatch(match.id).filter(
    (prediction) => prediction.status === "submitted",
  );
  const queuedAt = toIso(getServerNow(event));
  const job = {
    id: makeSettlementJobId(match.id),
    matchId: match.id,
    status: "queued",
    predictionIds: pendingPredictions.map((prediction) => prediction.id),
    createdAt: queuedAt,
    updatedAt: queuedAt,
  };

  addSettlementJob(job);

  return ok(makeSettlementResponse(match, job, false), context);
}

function makeSettlementResponse(match, job, idempotent) {
  const pendingPredictions = listPredictionsForMatch(match.id).filter(
    (prediction) => job.predictionIds.includes(prediction.id),
  );

  return {
    matchId: match.id,
    job,
    pendingCount: pendingPredictions.length,
    pendingPredictions: pendingPredictions.map((prediction) => ({
      id: prediction.id,
      userId: prediction.userId,
      playerId: prediction.playerId,
      matchId: prediction.matchId,
      level: prediction.level,
      status: prediction.status,
      submittedAt: prediction.submittedAt,
    })),
    settledCount: 0,
    skippedCount: 0,
    failedCount: 0,
    rewardCount: 0,
    idempotent,
  };
}

exports.main = main;
exports.settleMatch = settleMatch;
