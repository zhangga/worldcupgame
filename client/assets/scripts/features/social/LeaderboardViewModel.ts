export type LeaderboardScope = "world" | "friends" | "team";
export type LeaderboardScoreType = "rankScore" | "predictionScore";
export type LeaderboardProfileMode = "authorized" | "fallback";

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  playerId: string;
  displayName: string;
  playerName?: string;
  score: number;
  rankKey?: string;
  rankLabel?: string;
  predictionCount?: number;
  bestLevel?: string;
  avatarUrl?: string;
  avatarFallback?: string;
  profileMode?: LeaderboardProfileMode;
  updatedAt?: string;
}

export interface LeaderboardResponse {
  boardId?: string;
  scope: LeaderboardScope;
  scoreType: LeaderboardScoreType;
  dateKey: string;
  timezone?: string;
  entries: readonly LeaderboardEntry[];
  myEntry?: LeaderboardEntry;
  totalCount?: number;
  rankSource?: string;
  emptyText?: string;
  updatedAt?: string;
}

export interface LeaderboardRowViewModel {
  rank: number;
  displayName: string;
  score: number;
  rankLabel: string;
  avatarUrl?: string;
  avatarFallback: string;
  profileMode: LeaderboardProfileMode;
  displayText: string;
}

export interface LeaderboardViewModel {
  title: string;
  emptyText: string;
  rows: readonly LeaderboardRowViewModel[];
  myRankText: string;
  updatedAtText: string;
  totalCountText: string;
  rankSource?: string;
}

const DEFAULT_AVATAR_FALLBACK = "avatar_placeholder";

export function toLeaderboardViewModel(
  response: LeaderboardResponse,
): LeaderboardViewModel {
  const rows = response.entries.slice(0, 50).map((entry, index) =>
    toLeaderboardRow(entry, index),
  );
  const emptyText =
    response.emptyText || "今日榜单还在热身，完成预测或升级后再来看";

  return {
    title: getLeaderboardTitle(response.scope, response.scoreType),
    emptyText,
    rows,
    myRankText: formatMyRankText(response.myEntry),
    updatedAtText: response.updatedAt ? formatDateTime(response.updatedAt) : "",
    totalCountText:
      typeof response.totalCount === "number"
        ? `共 ${response.totalCount} 人`
        : "",
    rankSource: response.rankSource,
  };
}

export function formatLeaderboardDisplay(
  viewModel: LeaderboardViewModel,
): string {
  if (viewModel.rows.length === 0) {
    return viewModel.emptyText;
  }

  return viewModel.rows.map((row) => row.displayText).join("\n");
}

export function formatMyRankText(entry?: LeaderboardEntry): string {
  if (!entry) {
    return "我的名次 暂未上榜";
  }

  return `我的名次 ${entry.rank} · ${entry.displayName} · ${entry.score}分`;
}

function toLeaderboardRow(
  entry: LeaderboardEntry,
  index: number,
): LeaderboardRowViewModel {
  const rank = entry.rank || index + 1;
  const displayName = entry.displayName || entry.playerName || `夏日球员${rank}`;
  const rankLabel = entry.rankLabel || entry.bestLevel || "训练营";

  return {
    rank,
    displayName,
    score: entry.score,
    rankLabel,
    avatarUrl: entry.avatarUrl,
    avatarFallback: entry.avatarFallback || DEFAULT_AVATAR_FALLBACK,
    profileMode: entry.profileMode || "fallback",
    displayText: `${rank}. ${displayName} · ${rankLabel} · ${entry.score}分`,
  };
}

function getLeaderboardTitle(
  scope: LeaderboardScope,
  scoreType: LeaderboardScoreType,
): string {
  if (scope === "friends") {
    return "好友每日榜";
  }

  if (scope === "team") {
    return "战队每日榜";
  }

  return scoreType === "predictionScore"
    ? "全服预测分每日榜"
    : "全服段位分每日榜";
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
