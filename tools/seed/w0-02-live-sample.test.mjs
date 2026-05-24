import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const liveSample = await import("./w0-02-live-sample.mjs");

const apiFootballUrl = liveSample.buildApiFootballFixturesUrl({
  league: 1,
  season: 2026,
  limit: 3,
});

assert.equal(
  apiFootballUrl.toString(),
  "https://v3.football.api-sports.io/fixtures?league=1&season=2026",
);

const footballDataUrl = liveSample.buildFootballDataMatchesUrl({
  competition: "WC",
  season: 2026,
});

assert.equal(
  footballDataUrl.toString(),
  "https://api.football-data.org/v4/competitions/WC/matches?season=2026",
);

const sampleApiFootballSummary = liveSample.summarizeProviderFixtures({
  provider: "api_football",
  requestedAt: "2026-05-17T09:00:00.000Z",
  sourceUrl: apiFootballUrl,
  rawFixtures: [
    {
      fixture: {
        id: 7001,
        date: "2026-06-11T20:00:00+00:00",
        status: {
          short: "FT",
        },
      },
      league: {
        round: "Group Stage - 1",
      },
      teams: {
        home: {
          id: 1,
          name: "Summer Red",
          code: "RED",
        },
        away: {
          id: 2,
          name: "Harbor Blue",
          code: "BLU",
        },
      },
      score: {
        fulltime: {
          home: 2,
          away: 0,
        },
      },
      events: [
        {
          type: "Card",
          detail: "Red Card",
          time: {
            elapsed: 55,
          },
        },
      ],
    },
    {
      fixture: {
        id: 7002,
        date: "2026-06-12T20:00:00+00:00",
        status: {
          short: "FT",
        },
      },
      league: {
        round: "Group Stage - 1",
      },
      teams: {
        home: {
          id: 3,
          name: "North Green",
        },
        away: {
          id: 4,
          name: "South White",
        },
      },
      goals: {
        home: 1,
        away: 1,
      },
    },
  ],
  limit: 5,
});

assert.equal(sampleApiFootballSummary.provider, "api_football");
assert.equal(sampleApiFootballSummary.sampleCount, 2);
assert.equal(sampleApiFootballSummary.mappedCount, 2);
assert.equal(sampleApiFootballSummary.needsReviewCount, 1);
assert.deepEqual(
  sampleApiFootballSummary.fieldCoverage.requiredFields,
  [
    "kickoffAt",
    "lockAt",
    "status",
    "stage",
    "score",
    "clean_sheet",
    "red_card",
    "late_goal",
    "needs_review",
  ],
);
assert.equal(sampleApiFootballSummary.fieldCoverage.fields.kickoffAt.covered, true);
assert.equal(sampleApiFootballSummary.fieldCoverage.fields.lockAt.covered, true);
assert.equal(sampleApiFootballSummary.fieldCoverage.fields.score.covered, true);
assert.equal(sampleApiFootballSummary.fieldCoverage.fields.clean_sheet.covered, true);
assert.equal(sampleApiFootballSummary.fieldCoverage.fields.red_card.covered, true);
assert.equal(sampleApiFootballSummary.fieldCoverage.fields.late_goal.covered, false);
assert.equal(sampleApiFootballSummary.fieldCoverage.fields.needs_review.covered, true);
assert.equal(sampleApiFootballSummary.fieldCoverage.missingFields.includes("late_goal"), true);
assert.equal(
  sampleApiFootballSummary.samples[0].lockAt,
  "2026-06-11T19:45:00.000Z",
);
assert.deepEqual(sampleApiFootballSummary.samples[0].specialEventTypes, [
  "clean_sheet",
  "red_card",
]);
assert.equal(
  sampleApiFootballSummary.samples[1].manualReviewReason,
  "events_missing",
);
assert.equal(
  JSON.stringify(sampleApiFootballSummary).includes("Red Card"),
  false,
);

const sampleFootballDataSummary = liveSample.summarizeProviderFixtures({
  provider: "football_data_org",
  requestedAt: "2026-05-17T09:00:00.000Z",
  sourceUrl: footballDataUrl,
  rawFixtures: [
    {
      id: 9001,
      utcDate: "2026-06-11T20:00:00Z",
      status: "FINISHED",
      stage: "LAST_32",
      homeTeam: {
        id: 11,
        name: "Summer Red",
        tla: "RED",
      },
      awayTeam: {
        id: 12,
        name: "Harbor Blue",
        tla: "BLU",
      },
      score: {
        fullTime: {
          home: 1,
          away: 0,
        },
      },
      goals: [
        {
          minute: 84,
        },
      ],
      bookings: [
        {
          card: "RED_CARD",
        },
      ],
    },
  ],
  limit: 5,
});

assert.equal(sampleFootballDataSummary.provider, "football_data_org");
assert.equal(sampleFootballDataSummary.sampleCount, 1);
assert.equal(sampleFootballDataSummary.needsReviewCount, 0);
assert.equal(sampleFootballDataSummary.fieldCoverage.fields.clean_sheet.covered, true);
assert.equal(sampleFootballDataSummary.fieldCoverage.fields.red_card.covered, true);
assert.equal(sampleFootballDataSummary.fieldCoverage.fields.late_goal.covered, true);
assert.equal(sampleFootballDataSummary.samples[0].stage, "round_of_32");
assert.deepEqual(sampleFootballDataSummary.samples[0].specialEventTypes, [
  "clean_sheet",
  "red_card",
  "late_goal",
]);

const blocked = liveSample.resolveCredentialStatus({
  API_FOOTBALL_KEY: "",
  FOOTBALL_DATA_TOKEN: "",
});

assert.equal(blocked.ok, false);
assert.deepEqual(blocked.missingEnv.sort(), [
  "API_FOOTBALL_KEY",
  "FOOTBALL_DATA_TOKEN",
]);

const credentialStatus = liveSample.resolveCredentialStatus({
  API_FOOTBALL_KEY: "secret-a",
  FOOTBALL_DATA_TOKEN: "secret-b",
});

assert.equal(credentialStatus.ok, true);
assert.deepEqual(credentialStatus.missingEnv, []);
assert.deepEqual(credentialStatus.availableProviders, [
  "api_football",
  "football_data_org",
]);

const partialCredentialStatus = liveSample.resolveCredentialStatus({
  API_FOOTBALL_KEY: "secret-a",
  FOOTBALL_DATA_TOKEN: "",
});

assert.equal(partialCredentialStatus.ok, false);
assert.equal(partialCredentialStatus.partial, true);
assert.deepEqual(partialCredentialStatus.availableProviders, ["api_football"]);
assert.deepEqual(partialCredentialStatus.missingEnv, ["FOOTBALL_DATA_TOKEN"]);

const redacted = liveSample.redactHeaders({
  "x-apisports-key": "secret-a",
  "X-Auth-Token": "secret-b",
  accept: "application/json",
});

assert.deepEqual(redacted, {
  "x-apisports-key": "[REDACTED]",
  "X-Auth-Token": "[REDACTED]",
  accept: "application/json",
});

const liveSummary = await liveSample.collectLiveSample({
  env: {
    API_FOOTBALL_KEY: "secret-a",
    FOOTBALL_DATA_TOKEN: "secret-b",
  },
  now: new Date("2026-05-17T09:00:00.000Z"),
  fetchImpl: async (url) => {
    const urlText = url.toString();

    if (urlText.includes("api-sports")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          response: [
            {
              fixture: {
                id: 8001,
                date: "2026-06-11T20:00:00+00:00",
                status: {
                  short: "FT",
                },
              },
              league: {
                round: "Group Stage - 1",
              },
              teams: {
                home: {
                  id: 1,
                  name: "Summer Red",
                  code: "RED",
                },
                away: {
                  id: 2,
                  name: "Harbor Blue",
                  code: "BLU",
                },
              },
              score: {
                fulltime: {
                  home: 2,
                  away: 0,
                },
              },
              events: [
                {
                  type: "Card",
                  detail: "Red Card",
                  time: {
                    elapsed: 55,
                  },
                },
              ],
            },
          ],
        }),
      };
    }

    return {
      ok: true,
      status: 200,
      json: async () => ({
        matches: [
          {
            id: 9001,
            utcDate: "2026-06-11T20:00:00Z",
            status: "FINISHED",
            stage: "LAST_32",
            homeTeam: {
              id: 11,
              name: "Summer Red",
              tla: "RED",
            },
            awayTeam: {
              id: 12,
              name: "Harbor Blue",
              tla: "BLU",
            },
            score: {
              fullTime: {
                home: 1,
                away: 0,
              },
            },
            goals: [
              {
                minute: 84,
              },
            ],
            bookings: [],
          },
        ],
      }),
    };
  },
});

assert.equal(liveSummary.ok, true);
assert.equal(liveSummary.status, "sampled");
assert.equal(liveSummary.requiredFieldCoverage.fields.late_goal.covered, true);
assert.equal(liveSummary.requiredFieldCoverage.fields.red_card.covered, true);
assert.equal(liveSummary.requiredFieldCoverage.fields.needs_review.covered, false);
assert.deepEqual(liveSummary.requiredFieldCoverage.missingFields, [
  "needs_review",
]);

let partialFetchCalls = 0;
const partialLiveSummary = await liveSample.collectLiveSample({
  env: {
    API_FOOTBALL_KEY: "secret-a",
    FOOTBALL_DATA_TOKEN: "",
  },
  now: new Date("2026-05-17T09:02:00.000Z"),
  fetchImpl: async (url) => {
    partialFetchCalls += 1;
    assert.equal(
      url.toString().includes("football-data.org"),
      false,
      "partial sampler should not call a provider with missing credentials",
    );

    return {
      ok: true,
      status: 200,
      json: async () => ({
        response: [
          {
            fixture: {
              id: 8101,
              date: "2026-06-11T20:00:00+00:00",
              status: {
                short: "FT",
              },
            },
            league: {
              round: "Group Stage - 1",
            },
            teams: {
              home: {
                id: 1,
                name: "Summer Red",
                code: "RED",
              },
              away: {
                id: 2,
                name: "Harbor Blue",
                code: "BLU",
              },
            },
            score: {
              fulltime: {
                home: 1,
                away: 0,
              },
            },
            events: [],
          },
        ],
      }),
    };
  },
});

assert.equal(partialFetchCalls, 1);
assert.equal(partialLiveSummary.ok, false);
assert.equal(partialLiveSummary.status, "partial_sampled");
assert.deepEqual(partialLiveSummary.missingEnv, ["FOOTBALL_DATA_TOKEN"]);
assert.deepEqual(partialLiveSummary.availableProviders, ["api_football"]);
assert.deepEqual(partialLiveSummary.missingProviders, ["football_data_org"]);
assert.equal(partialLiveSummary.providers.length, 1);
assert.equal(partialLiveSummary.providers[0].provider, "api_football");
assert.equal(partialLiveSummary.requiredFieldCoverage.fields.kickoffAt.covered, true);

assert.equal(
  typeof liveSample.buildLiveSampleEvidenceReport,
  "function",
  "W0-02 should build a sanitized evidence report",
);
assert.equal(
  typeof liveSample.writeLiveSampleEvidenceReport,
  "function",
  "W0-02 should persist a sanitized evidence report",
);

const taintedSummary = {
  ...liveSummary,
  rawPayload: {
    token: "secret-a",
  },
  providers: [
    {
      ...liveSummary.providers[0],
      rawFixtures: [
        {
          secret: "secret-a",
        },
      ],
      request: {
        url: "https://example.test/fixtures?api_key=secret-a",
        headers: {
          authorization: "Bearer secret-b",
          accept: "application/json",
        },
      },
    },
    ...liveSummary.providers.slice(1),
  ],
};

const evidenceReport = liveSample.buildLiveSampleEvidenceReport({
  summary: taintedSummary,
  env: {
    API_FOOTBALL_KEY: "secret-a",
    FOOTBALL_DATA_TOKEN: "secret-b",
  },
  generatedAt: "2026-05-17T09:05:00.000Z",
});
const serializedEvidenceReport = JSON.stringify(evidenceReport);

assert.equal(evidenceReport.version, "w0-02-live-sample-report-20260518");
assert.equal(evidenceReport.status, "sampled");
assert.equal(evidenceReport.verification.liveSampleComplete, false);
assert.deepEqual(evidenceReport.verification.missingFields, ["needs_review"]);
assert.equal(serializedEvidenceReport.includes("rawPayload"), false);
assert.equal(serializedEvidenceReport.includes("rawFixtures"), false);
assert.equal(serializedEvidenceReport.includes("secret-a"), false);
assert.equal(serializedEvidenceReport.includes("secret-b"), false);
assert.equal(
  evidenceReport.providers[0].request.url,
  "https://example.test/fixtures?api_key=%5BREDACTED%5D",
);
assert.equal(
  evidenceReport.providers[0].request.headers.authorization,
  "[REDACTED]",
);

const partialEvidenceReport = liveSample.buildLiveSampleEvidenceReport({
  summary: partialLiveSummary,
  env: {
    API_FOOTBALL_KEY: "secret-a",
  },
  generatedAt: "2026-05-17T09:06:00.000Z",
});

assert.equal(partialEvidenceReport.status, "partial_sampled");
assert.equal(partialEvidenceReport.ok, false);
assert.deepEqual(partialEvidenceReport.missingEnv, ["FOOTBALL_DATA_TOKEN"]);
assert.deepEqual(partialEvidenceReport.verification.sampledProviders, [
  "api_football",
]);
assert.deepEqual(partialEvidenceReport.verification.missingProviders, [
  "football_data_org",
]);
assert.equal(partialEvidenceReport.verification.liveSampleComplete, false);

const blockedReportRoot = mkdtempSync(
  path.join(os.tmpdir(), "w0-02-live-sample-report-"),
);
try {
  const blockedSummary = await liveSample.collectLiveSample({
    env: {
      API_FOOTBALL_KEY: "",
      FOOTBALL_DATA_TOKEN: "",
    },
    now: new Date("2026-05-17T09:10:00.000Z"),
  });
  const outputPath = path.join(blockedReportRoot, "nested", "report.json");
  const writeResult = await liveSample.writeLiveSampleEvidenceReport({
    summary: blockedSummary,
    outputPath,
    env: {
      API_FOOTBALL_KEY: "secret-a",
      FOOTBALL_DATA_TOKEN: "secret-b",
    },
    generatedAt: "2026-05-17T09:11:00.000Z",
  });
  const writtenReportText = readFileSync(outputPath, "utf8");
  const writtenReport = JSON.parse(writtenReportText);

  assert.equal(writeResult.outputPath, outputPath);
  assert.equal(writeResult.report.status, "blocked_missing_credentials");
  assert.equal(writtenReport.status, "blocked_missing_credentials");
  assert.equal(writtenReport.ok, false);
  assert.equal(writtenReport.verification.liveSampleComplete, false);
  assert.equal(writtenReportText.includes("secret-a"), false);
  assert.equal(writtenReportText.includes("secret-b"), false);
} finally {
  rmSync(blockedReportRoot, { force: true, recursive: true });
}

console.log("W0-02 live sample helper passed");
