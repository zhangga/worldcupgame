#!/usr/bin/env node

import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);
const {
  API_FOOTBALL_PROVIDER,
  FOOTBALL_DATA_PROVIDER,
  mapSourceFixture,
} = require("../../cloudbase/functions/match/fixture-adapter.js");

const DEFAULT_API_FOOTBALL_BASE_URL = "https://v3.football.api-sports.io";
const DEFAULT_FOOTBALL_DATA_BASE_URL = "https://api.football-data.org/v4";
const DEFAULT_API_FOOTBALL_LEAGUE = 1;
const DEFAULT_SEASON = 2026;
const DEFAULT_FOOTBALL_DATA_COMPETITION = "WC";
const DEFAULT_SAMPLE_LIMIT = 5;
const EVIDENCE_REPORT_VERSION = "w0-02-live-sample-report-20260518";
const REQUIRED_FIELD_COVERAGE = [
  "kickoffAt",
  "lockAt",
  "status",
  "stage",
  "score",
  "clean_sheet",
  "red_card",
  "late_goal",
  "needs_review",
];

export function buildApiFootballFixturesUrl({
  baseUrl = DEFAULT_API_FOOTBALL_BASE_URL,
  league = DEFAULT_API_FOOTBALL_LEAGUE,
  season = DEFAULT_SEASON,
} = {}) {
  const url = new URL("/fixtures", baseUrl);
  url.searchParams.set("league", String(league));
  url.searchParams.set("season", String(season));
  return url;
}

export function buildFootballDataMatchesUrl({
  baseUrl = DEFAULT_FOOTBALL_DATA_BASE_URL,
  competition = DEFAULT_FOOTBALL_DATA_COMPETITION,
  season = DEFAULT_SEASON,
} = {}) {
  const url = new URL(
    `/v4/competitions/${encodeURIComponent(competition)}/matches`,
    normalizeFootballDataBaseUrl(baseUrl),
  );
  url.searchParams.set("season", String(season));
  return url;
}

export function summarizeProviderFixtures({
  provider,
  requestedAt,
  sourceUrl,
  rawFixtures,
  limit = DEFAULT_SAMPLE_LIMIT,
}) {
  const fixtures = Array.isArray(rawFixtures) ? rawFixtures.slice(0, limit) : [];
  const samples = [];
  const failures = [];

  for (const fixture of fixtures) {
    const mapped = mapSourceFixture({
      provider,
      fixture,
      syncedAt: requestedAt,
    });

    if (!mapped.ok) {
      failures.push({
        message: mapped.message,
      });
      continue;
    }

    samples.push(toSanitizedMatchSample(mapped.value));
  }

  return {
    provider,
    requestedAt,
    sourceUrl: redactUrl(sourceUrl),
    sampleCount: fixtures.length,
    mappedCount: samples.length,
    failedCount: failures.length,
    needsReviewCount: samples.filter((sample) => sample.needsManualReview)
      .length,
    statusCounts: countBy(samples, "status"),
    fieldCoverage: buildFieldCoverage(samples),
    manualReviewReasons: unique(
      samples
        .map((sample) => sample.manualReviewReason)
        .filter((reason) => typeof reason === "string" && reason),
    ),
    samples,
    failures,
  };
}

export function resolveCredentialStatus(env = process.env) {
  const apiFootballKey = readApiFootballKey(env);
  const footballDataToken = readFootballDataToken(env);
  const missingEnv = [];
  const availableProviders = [
    ...(apiFootballKey ? [API_FOOTBALL_PROVIDER] : []),
    ...(footballDataToken ? [FOOTBALL_DATA_PROVIDER] : []),
  ];
  const missingProviders = [
    ...(apiFootballKey ? [] : [API_FOOTBALL_PROVIDER]),
    ...(footballDataToken ? [] : [FOOTBALL_DATA_PROVIDER]),
  ];

  if (!apiFootballKey) {
    missingEnv.push("API_FOOTBALL_KEY");
  }

  if (!footballDataToken) {
    missingEnv.push("FOOTBALL_DATA_TOKEN");
  }

  return {
    ok: missingEnv.length === 0,
    missingEnv,
    availableProviders,
    missingProviders,
    partial: availableProviders.length > 0 && missingEnv.length > 0,
  };
}

export function redactHeaders(headers) {
  const result = {};

  for (const [key, value] of Object.entries(headers || {})) {
    result[key] = /token|key|authorization/i.test(key)
      ? "[REDACTED]"
      : value;
  }

  return result;
}

export async function collectLiveSample({
  env = process.env,
  fetchImpl = globalThis.fetch,
  now = new Date(),
  limit = DEFAULT_SAMPLE_LIMIT,
} = {}) {
  const credentialStatus = resolveCredentialStatus(env);

  if (credentialStatus.availableProviders.length === 0) {
    return {
      ok: false,
      status: "blocked_missing_credentials",
      missingEnv: credentialStatus.missingEnv,
      availableProviders: [],
      missingProviders: credentialStatus.missingProviders,
      requestedAt: now.toISOString(),
      providers: [],
    };
  }

  if (typeof fetchImpl !== "function") {
    throw new Error("fetch is not available in this runtime");
  }

  const requestedAt = now.toISOString();
  const providers = [];

  if (credentialStatus.availableProviders.includes(API_FOOTBALL_PROVIDER)) {
    providers.push(
      await fetchApiFootballSummary({
        env,
        fetchImpl,
        requestedAt,
        limit,
      }),
    );
  }

  if (credentialStatus.availableProviders.includes(FOOTBALL_DATA_PROVIDER)) {
    providers.push(
      await fetchFootballDataSummary({
        env,
        fetchImpl,
        requestedAt,
        limit,
      }),
    );
  }

  const allProviderRequestsSucceeded = providers.every((provider) => provider.ok);
  const partial = credentialStatus.partial === true;

  return {
    ok: !partial && allProviderRequestsSucceeded,
    status: partial
      ? allProviderRequestsSucceeded
        ? "partial_sampled"
        : "partial_failed"
      : allProviderRequestsSucceeded
        ? "sampled"
        : "sample_failed",
    missingEnv: credentialStatus.missingEnv,
    availableProviders: credentialStatus.availableProviders,
    missingProviders: credentialStatus.missingProviders,
    requestedAt,
    requiredFieldCoverage: buildFieldCoverage(
      providers.flatMap((provider) => provider.samples || []),
    ),
    providers,
  };
}

export function buildLiveSampleEvidenceReport({
  summary,
  env = process.env,
  generatedAt = new Date().toISOString(),
} = {}) {
  if (!summary || typeof summary !== "object") {
    throw new Error("summary is required to build W0-02 evidence report");
  }

  const providers = sanitizeProviderReports(summary.providers);
  const requiredFieldCoverage = sanitizeFieldCoverage(
    summary.requiredFieldCoverage ||
      buildFieldCoverage(providers.flatMap((provider) => provider.samples || [])),
  );
  const verification = {
    requiredProviders: [API_FOOTBALL_PROVIDER, FOOTBALL_DATA_PROVIDER],
    sampledProviders: providers.map((provider) => provider.provider),
    missingProviders: [API_FOOTBALL_PROVIDER, FOOTBALL_DATA_PROVIDER].filter(
      (provider) =>
        !providers.some(
          (sampledProvider) => sampledProvider.provider === provider,
        ),
    ),
    requiredFields: REQUIRED_FIELD_COVERAGE,
    missingFields: requiredFieldCoverage.missingFields,
    liveSampleComplete:
      summary.ok === true &&
      providers.every((provider) => provider.ok === true) &&
      providers.length === 2 &&
      requiredFieldCoverage.missingFields.length === 0,
  };
  const report = pruneUndefined({
    version: EVIDENCE_REPORT_VERSION,
    generatedAt,
    requestedAt: summary.requestedAt,
    ok: summary.ok === true,
    status: summary.status || (summary.ok ? "sampled" : "sample_failed"),
    missingEnv: sanitizeStringArray(summary.missingEnv),
    availableProviders: sanitizeStringArray(summary.availableProviders),
    missingProviders: sanitizeStringArray(summary.missingProviders),
    requiredFieldCoverage,
    providers,
    verification,
  });

  return JSON.parse(redactLiveSampleReportText(JSON.stringify(report), env));
}

export async function writeLiveSampleEvidenceReport({
  summary,
  outputPath,
  env = process.env,
  generatedAt = new Date().toISOString(),
} = {}) {
  if (!outputPath) {
    throw new Error("outputPath is required to write W0-02 evidence report");
  }

  const report = buildLiveSampleEvidenceReport({
    summary,
    env,
    generatedAt,
  });
  const reportText = `${redactLiveSampleReportText(
    JSON.stringify(report, null, 2),
    env,
  )}\n`;

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, reportText, "utf8");

  return {
    outputPath,
    report: JSON.parse(reportText),
  };
}

export function redactLiveSampleReportText(value, env = process.env) {
  let text = String(value);
  const secretValues = Object.entries(env || {})
    .filter(
      ([key, secret]) =>
        /SECRET|TOKEN|KEY|PASSWORD|PRIVATE|CREDENTIAL/i.test(key) &&
        typeof secret === "string" &&
        secret.length >= 3,
    )
    .map(([, secret]) => secret)
    .sort((left, right) => right.length - left.length);

  for (const secret of secretValues) {
    text = text.replaceAll(secret, "[REDACTED]");
  }

  return text
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, "$1[REDACTED]")
    .replace(
      /([?&][^=]*(?:token|key|secret|authorization)[^=]*=)([^&"'\s]+)/gi,
      "$1%5BREDACTED%5D",
    );
}

async function fetchApiFootballSummary({ env, fetchImpl, requestedAt, limit }) {
  const url = buildApiFootballFixturesUrl({
    baseUrl: env.API_FOOTBALL_BASE_URL || DEFAULT_API_FOOTBALL_BASE_URL,
    league: env.API_FOOTBALL_LEAGUE || DEFAULT_API_FOOTBALL_LEAGUE,
    season: env.API_FOOTBALL_SEASON || DEFAULT_SEASON,
  });
  const headers = {
    "x-apisports-key": readApiFootballKey(env),
    accept: "application/json",
  };
  const response = await fetchJson({
    fetchImpl,
    url,
    headers,
    provider: API_FOOTBALL_PROVIDER,
  });
  const rawFixtures = Array.isArray(response.body?.response)
    ? response.body.response
    : [];

  return {
    ok: response.ok,
    provider: API_FOOTBALL_PROVIDER,
    statusCode: response.status,
    request: {
      url: redactUrl(url),
      headers: redactHeaders(headers),
    },
    ...(response.ok
      ? summarizeProviderFixtures({
          provider: API_FOOTBALL_PROVIDER,
          requestedAt,
          sourceUrl: url,
          rawFixtures,
          limit,
        })
      : {
          error: response.error,
          sampleCount: 0,
          mappedCount: 0,
          needsReviewCount: 0,
          fieldCoverage: buildFieldCoverage([]),
          samples: [],
        }),
  };
}

async function fetchFootballDataSummary({ env, fetchImpl, requestedAt, limit }) {
  const url = buildFootballDataMatchesUrl({
    baseUrl: env.FOOTBALL_DATA_BASE_URL || DEFAULT_FOOTBALL_DATA_BASE_URL,
    competition:
      env.FOOTBALL_DATA_COMPETITION || DEFAULT_FOOTBALL_DATA_COMPETITION,
    season: env.FOOTBALL_DATA_SEASON || DEFAULT_SEASON,
  });
  const headers = {
    "X-Auth-Token": readFootballDataToken(env),
    "X-Unfold-Goals": "true",
    accept: "application/json",
  };
  const response = await fetchJson({
    fetchImpl,
    url,
    headers,
    provider: FOOTBALL_DATA_PROVIDER,
  });
  const rawFixtures = Array.isArray(response.body?.matches)
    ? response.body.matches
    : [];

  return {
    ok: response.ok,
    provider: FOOTBALL_DATA_PROVIDER,
    statusCode: response.status,
    request: {
      url: redactUrl(url),
      headers: redactHeaders(headers),
    },
    ...(response.ok
      ? summarizeProviderFixtures({
          provider: FOOTBALL_DATA_PROVIDER,
          requestedAt,
          sourceUrl: url,
          rawFixtures,
          limit,
        })
      : {
          error: response.error,
          sampleCount: 0,
          mappedCount: 0,
          needsReviewCount: 0,
          fieldCoverage: buildFieldCoverage([]),
          samples: [],
        }),
  };
}

function sanitizeProviderReports(providers) {
  return Array.isArray(providers)
    ? providers.map((provider) => sanitizeProviderReport(provider))
    : [];
}

function sanitizeProviderReport(provider) {
  return pruneUndefined({
    ok: provider?.ok === true,
    provider: provider?.provider,
    statusCode: sanitizeNumber(provider?.statusCode),
    request: sanitizeRequest(provider?.request),
    sourceUrl: sanitizeUrl(provider?.sourceUrl),
    sampleCount: sanitizeNumber(provider?.sampleCount),
    mappedCount: sanitizeNumber(provider?.mappedCount),
    failedCount: sanitizeNumber(provider?.failedCount),
    needsReviewCount: sanitizeNumber(provider?.needsReviewCount),
    statusCounts: sanitizeStringNumberRecord(provider?.statusCounts),
    fieldCoverage: sanitizeFieldCoverage(provider?.fieldCoverage),
    manualReviewReasons: sanitizeStringArray(provider?.manualReviewReasons),
    samples: sanitizeSamples(provider?.samples),
    failures: sanitizeFailures(provider?.failures),
    error: sanitizeString(provider?.error),
  });
}

function sanitizeRequest(request) {
  if (!request || typeof request !== "object") {
    return undefined;
  }

  return pruneUndefined({
    url: sanitizeUrl(request.url),
    headers: redactHeaders(request.headers || {}),
  });
}

function sanitizeSamples(samples) {
  return Array.isArray(samples)
    ? samples.map((sample) =>
        pruneUndefined({
          id: sanitizeString(sample?.id),
          status: sanitizeString(sample?.status),
          stage: sanitizeString(sample?.stage),
          roundName: sanitizeString(sample?.roundName),
          kickoffAt: sanitizeString(sample?.kickoffAt),
          lockAt: sanitizeString(sample?.lockAt),
          homeTeam: sanitizeTeam(sample?.homeTeam),
          awayTeam: sanitizeTeam(sample?.awayTeam),
          hasScore: sample?.hasScore === true,
          score: sanitizeScore(sample?.score),
          hasResult: sample?.hasResult === true,
          specialEventTypes: sanitizeStringArray(sample?.specialEventTypes),
          needsManualReview: sample?.needsManualReview === true,
          manualReviewReason: sanitizeString(sample?.manualReviewReason),
          source: sanitizeSampleSource(sample?.source),
        }),
      )
    : [];
}

function sanitizeFailures(failures) {
  return Array.isArray(failures)
    ? failures.map((failure) =>
        pruneUndefined({
          message: sanitizeString(failure?.message),
        }),
      )
    : [];
}

function sanitizeFieldCoverage(coverage) {
  const sourceFields =
    coverage && typeof coverage === "object" && coverage.fields
      ? coverage.fields
      : {};
  const fields = {};

  for (const field of REQUIRED_FIELD_COVERAGE) {
    const source = sourceFields[field] || {};

    fields[field] = {
      covered: source.covered === true,
      sampleCount: sanitizeNumber(source.sampleCount) || 0,
      sampleIds: sanitizeStringArray(source.sampleIds),
    };
  }

  return {
    requiredFields: REQUIRED_FIELD_COVERAGE,
    fields,
    missingFields: REQUIRED_FIELD_COVERAGE.filter(
      (field) => fields[field].covered !== true,
    ),
  };
}

function sanitizeSampleSource(source) {
  if (!source || typeof source !== "object") {
    return undefined;
  }

  return pruneUndefined({
    provider: sanitizeString(source.provider),
    sourceName: sanitizeString(source.sourceName),
    sourceMatchId: sanitizeString(source.sourceMatchId),
    rawStatus: sanitizeString(source.rawStatus),
    rawRound: sanitizeString(source.rawRound),
    hasEvents: source.hasEvents === true,
  });
}

function sanitizeScore(score) {
  if (!score || typeof score !== "object") {
    return undefined;
  }

  return pruneUndefined({
    home: sanitizeNumber(score.home),
    away: sanitizeNumber(score.away),
  });
}

function sanitizeStringNumberRecord(record) {
  if (!record || typeof record !== "object") {
    return {};
  }

  return Object.fromEntries(
    Object.entries(record)
      .map(([key, value]) => [sanitizeString(key), sanitizeNumber(value)])
      .filter(([key, value]) => key && typeof value === "number"),
  );
}

function sanitizeStringArray(values) {
  return Array.isArray(values)
    ? values
        .map((value) => sanitizeString(value))
        .filter((value) => typeof value === "string" && value.length > 0)
    : [];
}

function sanitizeString(value) {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return undefined;
}

function sanitizeNumber(value) {
  return Number.isFinite(value) ? value : undefined;
}

function sanitizeUrl(value) {
  if (!value) {
    return undefined;
  }

  try {
    return redactUrl(value);
  } catch {
    return String(value);
  }
}

function pruneUndefined(value) {
  return Object.fromEntries(
    Object.entries(value).filter(([, entryValue]) => entryValue !== undefined),
  );
}

function buildFieldCoverage(samples) {
  const fields = {};

  for (const field of REQUIRED_FIELD_COVERAGE) {
    const matchedSamples = samples
      .filter((sample) => sampleCoversField(sample, field))
      .map((sample) => sample.id);

    fields[field] = {
      covered: matchedSamples.length > 0,
      sampleCount: matchedSamples.length,
      sampleIds: matchedSamples,
    };
  }

  return {
    requiredFields: REQUIRED_FIELD_COVERAGE,
    fields,
    missingFields: REQUIRED_FIELD_COVERAGE.filter(
      (field) => !fields[field].covered,
    ),
  };
}

function sampleCoversField(sample, field) {
  if (field === "score") {
    return sample.hasScore === true;
  }

  if (field === "clean_sheet" || field === "red_card" || field === "late_goal") {
    return sample.specialEventTypes.includes(field);
  }

  if (field === "needs_review") {
    return sample.needsManualReview === true || sample.status === "needs_review";
  }

  return Boolean(sample[field]);
}

async function fetchJson({ fetchImpl, url, headers, provider }) {
  try {
    const response = await fetchImpl(url, { headers });
    const body = await response.json().catch(() => null);

    return {
      ok: response.ok,
      status: response.status,
      body,
      ...(response.ok
        ? {}
        : {
            error: `${provider} HTTP ${response.status}`,
          }),
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      body: null,
      error: `${provider} request failed: ${error.message}`,
    };
  }
}

function toSanitizedMatchSample(match) {
  return {
    id: match.id,
    status: match.status,
    stage: match.stage,
    roundName: match.roundName,
    kickoffAt: match.kickoffAt,
    lockAt: match.lockAt,
    homeTeam: sanitizeTeam(match.homeTeam),
    awayTeam: sanitizeTeam(match.awayTeam),
    hasScore: Boolean(match.score),
    ...(match.score ? { score: match.score } : {}),
    hasResult: Boolean(match.result),
    specialEventTypes: Array.isArray(match.result?.specialEvents)
      ? match.result.specialEvents.map((event) => event.type)
      : [],
    needsManualReview: match.needsManualReview === true,
    ...(match.manualReviewReason
      ? { manualReviewReason: match.manualReviewReason }
      : {}),
    source: {
      provider: match.source?.provider,
      sourceName: match.source?.sourceName,
      sourceMatchId: match.source?.sourceMatchId,
      rawStatus: match.source?.rawStatus,
      rawRound: match.source?.rawRound,
      hasEvents: match.source?.hasEvents === true,
    },
  };
}

function sanitizeTeam(team) {
  return {
    id: team?.id,
    name: team?.name,
    shortName: team?.shortName,
  };
}

function countBy(items, field) {
  return items.reduce((counts, item) => {
    const value = item[field] || "unknown";
    counts[value] = (counts[value] || 0) + 1;
    return counts;
  }, {});
}

function unique(values) {
  return Array.from(new Set(values));
}

function readApiFootballKey(env) {
  return (
    env.API_FOOTBALL_KEY ||
    env.APISPORTS_KEY ||
    env.API_SPORTS_KEY ||
    ""
  ).trim();
}

function readFootballDataToken(env) {
  return (
    env.FOOTBALL_DATA_TOKEN ||
    env.FOOTBALL_DATA_API_KEY ||
    env.FOOTBALL_DATA_ORG_TOKEN ||
    ""
  ).trim();
}

function redactUrl(value) {
  const url = value instanceof URL ? new URL(value.toString()) : new URL(String(value));

  for (const key of Array.from(url.searchParams.keys())) {
    if (/token|key|authorization/i.test(key)) {
      url.searchParams.set(key, "[REDACTED]");
    }
  }

  return url.toString();
}

function normalizeFootballDataBaseUrl(baseUrl) {
  return String(baseUrl).replace(/\/v4\/?$/, "");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cliOptions = parseCliOptions(process.argv.slice(2), process.env);
  const summary = await collectLiveSample({
    limit: cliOptions.limit,
  });

  if (cliOptions.outputPath) {
    await writeLiveSampleEvidenceReport({
      summary,
      outputPath: cliOptions.outputPath,
    });
  }

  console.log(
    JSON.stringify(
      pruneUndefined({
        ...summary,
        evidenceReportPath: cliOptions.outputPath,
      }),
      null,
      2,
    ),
  );

  if (!summary.ok) {
    process.exitCode =
      summary.status === "blocked_missing_credentials" ? 2 : 1;
  }
}

function parseCliOptions(argv, env) {
  let outputPath = env.W0_02_OUTPUT_PATH || "";
  let limit = DEFAULT_SAMPLE_LIMIT;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--output") {
      outputPath = argv[index + 1] || "";
      index += 1;
      continue;
    }

    if (arg.startsWith("--output=")) {
      outputPath = arg.slice("--output=".length);
      continue;
    }

    if (arg === "--limit") {
      limit = parsePositiveInteger(argv[index + 1], DEFAULT_SAMPLE_LIMIT);
      index += 1;
      continue;
    }

    if (arg.startsWith("--limit=")) {
      limit = parsePositiveInteger(
        arg.slice("--limit=".length),
        DEFAULT_SAMPLE_LIMIT,
      );
    }
  }

  return {
    outputPath,
    limit,
  };
}

function parsePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
