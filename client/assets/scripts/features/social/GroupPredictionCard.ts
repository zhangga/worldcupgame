import type { LaunchContext, SharePayload } from "../../services/platform/PlatformAdapter";

export const GROUP_PREDICTION_SOURCE = "group_prediction_card";
export const MOCK_GROUP_KEY = "mock_group_summer_cup";

export type GroupKeyMode = "provided" | "mock";

export interface GroupPredictionShareInput {
  matchId: string;
  sourceGroupKey?: string;
  matchTitle?: string;
  playerName?: string;
}

export interface GroupPredictionLaunchTarget {
  source: typeof GROUP_PREDICTION_SOURCE;
  matchId: string;
  sourceGroupKey: string;
  openMatchDetail: true;
}

export interface GroupRankEntry {
  rank: number;
  userId: string;
  playerId: string;
  playerName: string;
  score: number;
  predictionCount: number;
  bestLevel: string;
  hitText?: string;
}

export interface GroupRankResponse {
  matchId: string;
  sourceGroupKey: string;
  groupKeyMode?: GroupKeyMode;
  entries: readonly GroupRankEntry[];
  updatedAt?: string;
}

export interface GroupRankRowViewModel {
  rank: number;
  playerName: string;
  score: number;
  bestLevel: string;
  displayText: string;
}

export interface GroupRankViewModel {
  title: string;
  sourceGroupKey: string;
  emptyText: string;
  rows: readonly GroupRankRowViewModel[];
  updatedAtText: string;
}

const GROUP_KEY_PATTERN = /^[A-Za-z0-9_-]{3,64}$/;
const GROUP_RANK_UNAVAILABLE_MESSAGE =
  "群榜暂时加载失败，请稍后再试；预测主流程不受影响";

export function resolveGroupKey(sourceGroupKey?: string): {
  sourceGroupKey: string;
  mode: GroupKeyMode;
} {
  const normalized = normalizeGroupKey(sourceGroupKey);

  return {
    sourceGroupKey: normalized,
    mode: normalized.startsWith("mock_") ? "mock" : "provided",
  };
}

export function buildGroupPredictionSharePayload(
  input: GroupPredictionShareInput,
): SharePayload {
  const group = resolveGroupKey(input.sourceGroupKey);
  const matchTitle = input.matchTitle?.trim();
  const playerName = input.playerName?.trim();
  const titlePrefix = playerName ? `${playerName}邀你预测` : "来预测这一场";

  return {
    title: matchTitle
      ? `${titlePrefix}：${matchTitle}`
      : `${titlePrefix} · 夏日足球杯`,
    path: "/pages/index/index",
    query: {
      source: GROUP_PREDICTION_SOURCE,
      matchId: input.matchId,
      sourceGroupKey: group.sourceGroupKey,
    },
  };
}

export function parseGroupPredictionLaunchContext(
  launchContext?: LaunchContext | { query?: Record<string, string> },
): GroupPredictionLaunchTarget | null {
  const query = launchContext?.query ?? {};
  const source = readQueryValue(query.source);
  const matchId = readQueryValue(query.matchId);

  if (source !== GROUP_PREDICTION_SOURCE || !matchId) {
    return null;
  }

  return {
    source: GROUP_PREDICTION_SOURCE,
    matchId,
    sourceGroupKey: resolveGroupKey(
      readQueryValue(query.sourceGroupKey) || readQueryValue(query.groupKey),
    ).sourceGroupKey,
    openMatchDetail: true,
  };
}

export function toGroupRankViewModel(
  response: GroupRankResponse,
): GroupRankViewModel {
  const rows = response.entries.slice(0, 3).map((entry, index) => {
    const rank = entry.rank || index + 1;

    return {
      rank,
      playerName: entry.playerName,
      score: entry.score,
      bestLevel: entry.bestLevel,
      displayText: `${rank}. ${entry.playerName} · ${entry.bestLevel} · ${entry.score}分`,
    };
  });

  return {
    title: "本场群榜 TOP3",
    sourceGroupKey: response.sourceGroupKey,
    emptyText: "本群本场还没有预测，先发起一条趣味预测",
    rows,
    updatedAtText: response.updatedAt ? formatDateTime(response.updatedAt) : "",
  };
}

export function formatGroupRankFailureMessage(_response?: {
  errorCode?: string;
  message?: string;
}): string {
  return GROUP_RANK_UNAVAILABLE_MESSAGE;
}

function normalizeGroupKey(sourceGroupKey?: string): string {
  const value = sourceGroupKey?.trim();

  if (!value || !GROUP_KEY_PATTERN.test(value)) {
    return MOCK_GROUP_KEY;
  }

  return value;
}

function readQueryValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function formatDateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());

  return `${month}/${day} ${hours}:${minutes}`;
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}
