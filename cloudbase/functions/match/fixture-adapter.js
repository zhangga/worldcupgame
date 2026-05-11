const LOCK_BEFORE_KICKOFF_MS = 15 * 60 * 1000;

const API_FOOTBALL_PROVIDER = "api_football";
const FOOTBALL_DATA_PROVIDER = "football_data_org";
const BACKUP_PROVIDER = "backup";

const API_FOOTBALL_STATUS_MAP = new Map([
  ["NS", "scheduled"],
  ["TBD", "scheduled"],
  ["1H", "live"],
  ["HT", "live"],
  ["2H", "live"],
  ["ET", "live"],
  ["BT", "live"],
  ["P", "live"],
  ["LIVE", "live"],
  ["INT", "live"],
  ["FT", "finished"],
  ["AET", "finished"],
  ["PEN", "finished"],
  ["PST", "postponed"],
  ["CANC", "cancelled"],
  ["ABD", "cancelled"],
  ["SUSP", "needs_review"],
]);

const FOOTBALL_DATA_STATUS_MAP = new Map([
  ["SCHEDULED", "scheduled"],
  ["TIMED", "scheduled"],
  ["IN_PLAY", "live"],
  ["PAUSED", "live"],
  ["FINISHED", "finished"],
  ["POSTPONED", "postponed"],
  ["CANCELLED", "cancelled"],
  ["SUSPENDED", "needs_review"],
]);

function mapSourceFixture({ provider, fixture, syncedAt }) {
  if (provider === API_FOOTBALL_PROVIDER) {
    return mapApiFootballFixture(fixture, syncedAt);
  }

  if (provider === FOOTBALL_DATA_PROVIDER) {
    return mapFootballDataFixture(fixture, syncedAt);
  }

  return validationFailure(`Unsupported fixture provider: ${provider || "empty"}`);
}

function mapApiFootballFixture(fixture, syncedAt) {
  const sourceId = fixture?.fixture?.id;
  const kickoffAt = normalizeIsoDate(fixture?.fixture?.date);

  if (!sourceId || !kickoffAt) {
    return validationFailure("fixture.id and fixture.date are required");
  }

  const rawStatus = fixture?.fixture?.status?.short || "";
  const baseStatus = API_FOOTBALL_STATUS_MAP.get(rawStatus) || "needs_review";
  const score = readApiFootballScore(fixture);
  const events = Array.isArray(fixture.events) ? fixture.events : null;
  const stage = mapStage(fixture?.league?.round);
  const review = resolveReview({
    status: baseStatus,
    score,
    events,
    stage,
  });
  const result = buildResult({
    score,
    events,
    provider: API_FOOTBALL_PROVIDER,
    syncedAt,
    review,
  });

  return validationSuccess({
    id: `${API_FOOTBALL_PROVIDER}_${sourceId}`,
    stage: stage.value,
    roundName: fixture?.league?.round || "Unknown round",
    homeTeam: mapApiFootballTeam(fixture?.teams?.home),
    awayTeam: mapApiFootballTeam(fixture?.teams?.away),
    kickoffAt,
    lockAt: makeLockAt(kickoffAt),
    status: review.needsManualReview ? "needs_review" : baseStatus,
    ...(score ? { score } : {}),
    ...(result ? { result } : {}),
    needsManualReview: review.needsManualReview,
    ...(review.reason ? { manualReviewReason: review.reason } : {}),
    source: {
      provider: API_FOOTBALL_PROVIDER,
      sourceMatchId: String(sourceId),
      rawStatus,
      rawRound: fixture?.league?.round || "",
      hasEvents: Array.isArray(fixture.events),
      lastSyncedAt: syncedAt,
    },
    createdAt: syncedAt,
    updatedAt: syncedAt,
  });
}

function mapFootballDataFixture(fixture, syncedAt) {
  const sourceId = fixture?.id;
  const kickoffAt = normalizeIsoDate(fixture?.utcDate);

  if (!sourceId || !kickoffAt) {
    return validationFailure("id and utcDate are required");
  }

  const rawStatus = fixture?.status || "";
  const baseStatus = FOOTBALL_DATA_STATUS_MAP.get(rawStatus) || "needs_review";
  const score = readFootballDataScore(fixture);
  const events = readFootballDataEvents(fixture);
  const stage = mapStage(fixture?.stage || fixture?.group);
  const review = resolveReview({
    status: baseStatus,
    score,
    events,
    stage,
  });
  const result = buildResult({
    score,
    events,
    provider: FOOTBALL_DATA_PROVIDER,
    syncedAt,
    review,
  });

  return validationSuccess({
    id: `${FOOTBALL_DATA_PROVIDER}_${sourceId}`,
    stage: stage.value,
    roundName: makeFootballDataRoundName(fixture),
    homeTeam: mapFootballDataTeam(fixture?.homeTeam),
    awayTeam: mapFootballDataTeam(fixture?.awayTeam),
    kickoffAt,
    lockAt: makeLockAt(kickoffAt),
    status: review.needsManualReview ? "needs_review" : baseStatus,
    ...(score ? { score } : {}),
    ...(result ? { result } : {}),
    needsManualReview: review.needsManualReview,
    ...(review.reason ? { manualReviewReason: review.reason } : {}),
    source: {
      provider: BACKUP_PROVIDER,
      sourceName: FOOTBALL_DATA_PROVIDER,
      sourceMatchId: String(sourceId),
      rawStatus,
      rawRound: fixture?.stage || fixture?.group || "",
      hasEvents: events !== null,
      lastSyncedAt: syncedAt,
    },
    createdAt: syncedAt,
    updatedAt: syncedAt,
  });
}

function resolveReview({ status, score, events, stage }) {
  if (status === "needs_review") {
    return {
      needsManualReview: true,
      reason: "status_unknown",
    };
  }

  if (stage.needsManualReview) {
    return {
      needsManualReview: true,
      reason: "stage_unknown",
    };
  }

  if (status !== "finished") {
    return {
      needsManualReview: false,
    };
  }

  if (!score) {
    return {
      needsManualReview: true,
      reason: "score_missing",
    };
  }

  if (events === null) {
    return {
      needsManualReview: true,
      reason: "events_missing",
    };
  }

  return {
    needsManualReview: false,
  };
}

function buildResult({ score, events, provider, syncedAt, review }) {
  if (!score) {
    return null;
  }

  return {
    finalScore: {
      home: score.home,
      away: score.away,
      outcome: score.outcome,
    },
    specialEvents: events ? mapSpecialEvents(score, events, provider) : [],
    resultSource: provider,
    status: review.needsManualReview ? "needs_review" : "confirmed",
    recordedAt: syncedAt,
    recordedBy: `sync_${provider}`,
  };
}

function mapSpecialEvents(score, events, provider) {
  const specialEvents = [];

  if (score.home === 0 || score.away === 0) {
    specialEvents.push({
      type: "clean_sheet",
      source: "score",
    });
  }

  if (provider === API_FOOTBALL_PROVIDER) {
    if (events.some(isApiFootballRedCardEvent)) {
      specialEvents.push({
        type: "red_card",
        source: API_FOOTBALL_PROVIDER,
      });
    }

    if (events.some(isApiFootballLateGoalEvent)) {
      specialEvents.push({
        type: "late_goal",
        source: API_FOOTBALL_PROVIDER,
      });
    }
  } else if (provider === FOOTBALL_DATA_PROVIDER) {
    if (events.some((event) => event.type === "red_card")) {
      specialEvents.push({
        type: "red_card",
        source: FOOTBALL_DATA_PROVIDER,
      });
    }

    if (events.some((event) => event.type === "late_goal")) {
      specialEvents.push({
        type: "late_goal",
        source: FOOTBALL_DATA_PROVIDER,
      });
    }
  }

  return specialEvents;
}

function readApiFootballScore(fixture) {
  const fulltime = fixture?.score?.fulltime;
  const extratime = fixture?.score?.extratime;

  if (isScoreNumber(fulltime?.home) && isScoreNumber(fulltime?.away)) {
    const home = fulltime.home + (isScoreNumber(extratime?.home) ? extratime.home : 0);
    const away = fulltime.away + (isScoreNumber(extratime?.away) ? extratime.away : 0);
    return makeScore(home, away);
  }

  if (isScoreNumber(fixture?.goals?.home) && isScoreNumber(fixture?.goals?.away)) {
    return makeScore(fixture.goals.home, fixture.goals.away);
  }

  return null;
}

function readFootballDataScore(fixture) {
  const fullTime = fixture?.score?.fullTime;

  if (isScoreNumber(fullTime?.home) && isScoreNumber(fullTime?.away)) {
    return makeScore(fullTime.home, fullTime.away);
  }

  return null;
}

function readFootballDataEvents(fixture) {
  if (!Array.isArray(fixture?.goals) && !Array.isArray(fixture?.bookings)) {
    return null;
  }

  const events = [];

  for (const goal of fixture.goals || []) {
    if (typeof goal?.minute === "number" && goal.minute >= 80) {
      events.push({
        type: "late_goal",
        minute: goal.minute,
      });
    }
  }

  for (const booking of fixture.bookings || []) {
    if (String(booking?.card || "").toLowerCase().includes("red")) {
      events.push({
        type: "red_card",
        minute: booking.minute,
      });
    }
  }

  return events;
}

function isApiFootballRedCardEvent(event) {
  if (String(event?.type || "").toLowerCase() !== "card") {
    return false;
  }

  const detail = String(event?.detail || "").toLowerCase();
  return detail.includes("red") || detail.includes("second yellow");
}

function isApiFootballLateGoalEvent(event) {
  if (String(event?.type || "").toLowerCase() !== "goal") {
    return false;
  }

  return typeof event?.time?.elapsed === "number" && event.time.elapsed >= 80;
}

function makeScore(home, away) {
  return {
    home,
    away,
    outcome: getOutcome(home, away),
  };
}

function getOutcome(home, away) {
  if (home > away) {
    return "home_win";
  }

  if (away > home) {
    return "away_win";
  }

  return "draw";
}

function mapStage(value) {
  const normalized = String(value || "").toLowerCase().replace(/[_-]/g, " ");

  if (normalized.includes("group")) {
    return stage("group");
  }

  if (normalized.includes("round of 32") || normalized.includes("last 32")) {
    return stage("round_of_32");
  }

  if (normalized.includes("round of 16") || normalized.includes("last 16")) {
    return stage("round_of_16");
  }

  if (normalized.includes("quarter")) {
    return stage("quarter_final");
  }

  if (normalized.includes("semi")) {
    return stage("semi_final");
  }

  if (normalized.includes("third")) {
    return stage("third_place");
  }

  if (normalized.includes("final")) {
    return stage("final");
  }

  return {
    value: "group",
    needsManualReview: true,
  };
}

function stage(value) {
  return {
    value,
    needsManualReview: false,
  };
}

function mapApiFootballTeam(team) {
  return {
    id: String(team?.id || ""),
    name: team?.name || "Unknown Team",
    shortName: team?.code || makeShortName(team?.name),
  };
}

function mapFootballDataTeam(team) {
  return {
    id: String(team?.id || ""),
    name: team?.name || "Unknown Team",
    shortName: team?.tla || team?.shortName || makeShortName(team?.name),
  };
}

function makeShortName(name) {
  return String(name || "TBD").slice(0, 3).toUpperCase();
}

function makeFootballDataRoundName(fixture) {
  if (fixture?.stage) {
    return fixture.stage;
  }

  if (fixture?.group) {
    return fixture.group;
  }

  if (fixture?.matchday) {
    return `Matchday ${fixture.matchday}`;
  }

  return "Unknown round";
}

function normalizeIsoDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString();
}

function makeLockAt(kickoffAt) {
  return new Date(new Date(kickoffAt).getTime() - LOCK_BEFORE_KICKOFF_MS)
    .toISOString();
}

function isScoreNumber(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function validationSuccess(value) {
  return {
    ok: true,
    value,
  };
}

function validationFailure(message) {
  return {
    ok: false,
    message,
  };
}

module.exports = {
  API_FOOTBALL_PROVIDER,
  FOOTBALL_DATA_PROVIDER,
  mapSourceFixture,
};
