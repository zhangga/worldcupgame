import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const matchFunction = require("../../cloudbase/functions/match/index.js");
const { resetMockStore } = require("../../cloudbase/functions/match/mock-store.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtures = JSON.parse(
  fs.readFileSync(path.join(__dirname, "m07-source-fixtures.json"), "utf8"),
);
const context = {
  requestId: "req_m07_fixture_replay",
};
const mockNow = "2026-05-15T08:00:00.000Z";

resetMockStore();

const apiFootballSync = await matchFunction.main(
  {
    __mockSystem: true,
    __mockNow: mockNow,
    action: "syncFixtures",
    provider: "api_football",
    fixtures: fixtures.apiFootball,
  },
  context,
);

assert.equal(apiFootballSync.ok, true);
assert.equal(apiFootballSync.data.provider, "api_football");
assert.equal(apiFootballSync.data.importedCount, 2);
assert.equal(apiFootballSync.data.needsReviewCount, 1);

const apiFinished = apiFootballSync.data.matches.find(
  (match) => match.id === "api_football_7001",
);
assert.equal(apiFinished.status, "finished");
assert.equal(apiFinished.stage, "group");
assert.equal(apiFinished.roundName, "Group Stage - 1");
assert.deepEqual(apiFinished.score, {
  home: 2,
  away: 1,
  outcome: "home_win",
});
assert.deepEqual(
  apiFinished.result.specialEvents.map((event) => event.type),
  ["red_card", "late_goal"],
);
assert.equal(
  apiFinished.result.specialEvents.some((event) =>
    ["mvp", "potm"].includes(event.type),
  ),
  false,
);
assert.equal(apiFinished.needsManualReview, false);
assert.equal(apiFinished.lockAt, "2026-06-11T19:45:00.000Z");

const apiNeedsReview = apiFootballSync.data.matches.find(
  (match) => match.id === "api_football_7002",
);
assert.equal(apiNeedsReview.status, "needs_review");
assert.equal(apiNeedsReview.needsManualReview, true);
assert.equal(apiNeedsReview.manualReviewReason, "events_missing");
assert.deepEqual(apiNeedsReview.score, {
  home: 1,
  away: 1,
  outcome: "draw",
});

const footballDataSync = await matchFunction.main(
  {
    __mockSystem: true,
    __mockNow: mockNow,
    action: "syncFixtures",
    provider: "football_data_org",
    fixtures: fixtures.footballData,
  },
  context,
);

assert.equal(footballDataSync.ok, true);
assert.equal(footballDataSync.data.provider, "football_data_org");
assert.equal(footballDataSync.data.importedCount, 2);
assert.equal(footballDataSync.data.needsReviewCount, 0);

const backupFinished = footballDataSync.data.matches.find(
  (match) => match.id === "football_data_org_9001",
);
assert.equal(backupFinished.status, "finished");
assert.equal(backupFinished.source.provider, "backup");
assert.equal(backupFinished.source.sourceName, "football_data_org");
assert.equal(backupFinished.stage, "round_of_32");
assert.deepEqual(backupFinished.score, {
  home: 1,
  away: 0,
  outcome: "home_win",
});
assert.deepEqual(
  backupFinished.result.specialEvents.map((event) => event.type),
  ["clean_sheet", "red_card", "late_goal"],
);

const byDate = await matchFunction.main(
  {
    __mockNow: mockNow,
    action: "listByDate",
    date: "2026-06-11",
    timezone: "UTC",
  },
  context,
);

assert.equal(byDate.ok, true);
assert.equal(
  byDate.data.matches.some((match) => match.id === "api_football_7001"),
  true,
);
assert.equal(
  byDate.data.matches.some((match) => match.id === "football_data_org_9001"),
  true,
);

console.log("M07 fixture replay passed");
