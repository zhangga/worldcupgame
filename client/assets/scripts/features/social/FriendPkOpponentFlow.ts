import type { ApiResponse } from "../../services/api/ApiTypes";
import type { FriendPkSimulationReport } from "./FriendPkReport";

export type FriendPkOpponentSource =
  | "group"
  | "leaderboard"
  | "recent"
  | "ai";

export interface FriendPkOpponentCandidate {
  playerId: string;
  userId?: string;
  playerName: string;
  rank?: string;
  rankLabel?: string;
  rankScore?: number;
  overallPower?: number;
  source: FriendPkOpponentSource;
  reason?: string;
}

export interface FriendPkOpponentCandidatesResponse {
  playerId: string;
  sourceGroupKey?: string;
  candidates: readonly FriendPkOpponentCandidate[];
  fallbackText?: string;
  updatedAt?: string;
}

export interface FriendPkOpponentApi {
  listOpponentCandidates(request: {
    playerId: string;
    sourceGroupKey?: string;
    limit?: number;
  }): Promise<ApiResponse<FriendPkOpponentCandidatesResponse>>;
  simulate(request: {
    leftPlayerId: string;
    rightPlayerId: string;
    seed?: string;
  }): Promise<ApiResponse<FriendPkSimulationReport>>;
}

export interface FriendPkOpponentRowViewModel {
  playerId: string;
  playerName: string;
  source: FriendPkOpponentSource;
  sourceLabel: string;
  title: string;
  subtitle: string;
  rankLabel: string;
  rankScore: number;
  overallPower: number;
  reason: string;
}

export interface FriendPkOpponentViewModel {
  playerId: string;
  sourceGroupKey?: string;
  rows: readonly FriendPkOpponentRowViewModel[];
  selectedCandidate?: FriendPkOpponentCandidate;
  fallbackText: string;
  statusText: string;
  canSimulate: boolean;
  updatedAt?: string;
}

export interface FriendPkOpponentSceneActionViewModel {
  label: string;
  enabled: boolean;
  style: "primary" | "secondary";
}

export interface FriendPkOpponentSceneRowViewModel
  extends FriendPkOpponentRowViewModel {
  selected: boolean;
  buttonLabel: string;
  accessibilityLabel: string;
}

export interface FriendPkOpponentSceneViewModel {
  title: string;
  subtitle: string;
  rows: readonly FriendPkOpponentSceneRowViewModel[];
  selectedOpponentId?: string;
  emptyText?: string;
  actions: {
    primary: FriendPkOpponentSceneActionViewModel;
    secondary: FriendPkOpponentSceneActionViewModel;
  };
}

export type LoadFriendPkOpponentCandidatesResult =
  | {
      ok: true;
      viewModel: FriendPkOpponentViewModel;
    }
  | {
      ok: false;
      message: string;
      errorCode?: string;
    };

export type SimulateFriendPkWithCandidateResult =
  | {
      ok: true;
      report: FriendPkSimulationReport;
      opponentSource: FriendPkOpponentSource;
    }
  | {
      ok: false;
      message: string;
      errorCode?: string;
    };

const DEFAULT_FALLBACK_TEXT =
  "微信好友链未就绪时，先用群内预测和全服榜单推荐 PK 对手";

const LOAD_FAILURE_MESSAGE = "PK 对手暂不可用，请稍后重试";

const SIMULATE_FAILURE_MESSAGE = "PK 战报生成失败，请稍后重试";

const PK_SCENE_EMPTY_TEXT = "暂无可推荐 PK 对手，请稍后再来挑战";

export function toFriendPkOpponentViewModel(
  response: FriendPkOpponentCandidatesResponse,
  selectedPlayerId?: string,
): FriendPkOpponentViewModel {
  const rows = response.candidates.map(toFriendPkOpponentRowViewModel);
  const selectedCandidate =
    response.candidates.find((candidate) => candidate.playerId === selectedPlayerId) ??
    response.candidates[0];

  return {
    playerId: response.playerId,
    sourceGroupKey: response.sourceGroupKey,
    rows,
    selectedCandidate,
    fallbackText: response.fallbackText || DEFAULT_FALLBACK_TEXT,
    statusText:
      rows.length > 0
        ? `已推荐 ${rows.length} 位 PK 对手`
        : "暂无可推荐 PK 对手",
    canSimulate: rows.length > 0,
    updatedAt: response.updatedAt,
  };
}

export function toFriendPkOpponentSceneViewModel(
  viewModel: FriendPkOpponentViewModel,
  selectedPlayerId = viewModel.selectedCandidate?.playerId,
): FriendPkOpponentSceneViewModel {
  const selectedRow =
    viewModel.rows.find((row) => row.playerId === selectedPlayerId) ??
    viewModel.rows[0];
  const selectedOpponentId = selectedRow?.playerId;
  const rows = viewModel.rows.map((row) => {
    const selected = row.playerId === selectedOpponentId;

    return {
      ...row,
      selected,
      buttonLabel: selected ? "已选择" : "选择对手",
      accessibilityLabel: selected
        ? `已选择 ${row.playerName} 作为 PK 对手`
        : `选择 ${row.playerName} 作为 PK 对手`,
    };
  });

  return {
    title: "好友 PK",
    subtitle: selectedRow
      ? `选择 ${selectedRow.playerName}，生成一张服务端 PK 战报`
      : PK_SCENE_EMPTY_TEXT,
    rows,
    selectedOpponentId,
    emptyText: rows.length === 0 ? PK_SCENE_EMPTY_TEXT : undefined,
    actions: {
      primary: {
        label: "发起 PK 战报",
        enabled: viewModel.canSimulate && Boolean(selectedOpponentId),
        style: "primary",
      },
      secondary: {
        label: "换一批对手",
        enabled: true,
        style: "secondary",
      },
    },
  };
}

export async function loadFriendPkOpponentCandidates(input: {
  api: FriendPkOpponentApi;
  playerId: string;
  sourceGroupKey?: string;
  limit?: number;
  selectedPlayerId?: string;
}): Promise<LoadFriendPkOpponentCandidatesResult> {
  const response = await input.api.listOpponentCandidates({
    playerId: input.playerId,
    sourceGroupKey: input.sourceGroupKey,
    limit: input.limit,
  });

  if (!response.ok || !response.data) {
    return {
      ok: false,
      errorCode: response.errorCode,
      message: LOAD_FAILURE_MESSAGE,
    };
  }

  return {
    ok: true,
    viewModel: toFriendPkOpponentViewModel(
      response.data,
      input.selectedPlayerId,
    ),
  };
}

export async function simulateFriendPkWithCandidate(input: {
  api: FriendPkOpponentApi;
  playerId: string;
  candidate?: FriendPkOpponentCandidate | null;
  seed?: string;
}): Promise<SimulateFriendPkWithCandidateResult> {
  if (!input.candidate) {
    return {
      ok: false,
      message: "请先选择 PK 对手",
    };
  }

  const response = await input.api.simulate({
    leftPlayerId: input.playerId,
    rightPlayerId: input.candidate.playerId,
    seed: input.seed,
  });

  if (!response.ok || !response.data) {
    return {
      ok: false,
      errorCode: response.errorCode,
      message: SIMULATE_FAILURE_MESSAGE,
    };
  }

  return {
    ok: true,
    report: response.data,
    opponentSource: input.candidate.source,
  };
}

export function toFriendPkOpponentRowViewModel(
  candidate: FriendPkOpponentCandidate,
): FriendPkOpponentRowViewModel {
  const rankLabel = candidate.rankLabel || candidate.rank || "训练营";
  const rankScore = candidate.rankScore ?? 0;
  const overallPower = candidate.overallPower ?? 0;
  const sourceLabel = getFriendPkOpponentSourceLabel(candidate.source);

  return {
    playerId: candidate.playerId,
    playerName: candidate.playerName,
    source: candidate.source,
    sourceLabel,
    title: `${candidate.playerName} · ${rankLabel}`,
    subtitle: `${sourceLabel} · 综合 ${overallPower} · 段位分 ${rankScore}`,
    rankLabel,
    rankScore,
    overallPower,
    reason: candidate.reason || sourceLabel,
  };
}

export function getFriendPkOpponentSourceLabel(
  source: FriendPkOpponentSource,
): string {
  if (source === "group") {
    return "群内对手";
  }

  if (source === "leaderboard") {
    return "全服榜单";
  }

  if (source === "recent") {
    return "最近互动";
  }

  return "AI 练习";
}
