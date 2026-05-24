import {
  POSTER_MINI_PROGRAM_CODE_PROMPT,
  type PosterFieldData,
} from "./PosterTemplateCatalog";

export type FriendPkWinner = "left" | "right" | "draw";
export type FriendPkEventSide = "left" | "right";

export interface FriendPkPlayerSummary {
  id: string;
  userId?: string;
  name: string;
  rank?: string;
  rankLabel?: string;
  rankScore?: number;
  overallPower?: number;
}

export interface FriendPkReportEvent {
  minute: number;
  type: string;
  side: FriendPkEventSide;
  playerId: string;
  playerName: string;
  text: string;
}

export interface FriendPkSimulationReport {
  reportId?: string;
  seed: string;
  simulatedAt?: string;
  leftPlayer: FriendPkPlayerSummary;
  rightPlayer: FriendPkPlayerSummary;
  score: {
    left: number;
    right: number;
  };
  scoreText: string;
  winner: FriendPkWinner;
  winnerPlayerId?: string;
  events: readonly FriendPkReportEvent[];
  posterTemplateId?: "poster_pk_report_static";
}

const DEFAULT_MINI_PROGRAM_CODE_PLACEHOLDER = POSTER_MINI_PROGRAM_CODE_PROMPT;

export function formatFriendPkSummary(report: FriendPkSimulationReport): string {
  const winnerText = getWinnerText(report);
  const eventLines = report.events
    .slice(0, 5)
    .map((event) => event.text)
    .join("\n");

  return [
    `PK 战报：${report.leftPlayer.name} ${report.scoreText} ${report.rightPlayer.name}`,
    winnerText,
    eventLines,
  ]
    .filter((line) => line.length > 0)
    .join("\n");
}

export function toPkPosterFieldData(
  report: FriendPkSimulationReport,
): PosterFieldData {
  return {
    projectName: "夏日足球杯",
    playerName: report.leftPlayer.name,
    opponentName: report.rightPlayer.name,
    rankLabel: report.leftPlayer.rankLabel || getRankLabel(report.leftPlayer.rank),
    scoreText: report.scoreText,
    hitResultText: getPosterHighlight(report),
    miniProgramCodePlaceholder: DEFAULT_MINI_PROGRAM_CODE_PLACEHOLDER,
  };
}

export function getWinnerText(report: FriendPkSimulationReport): string {
  if (report.winner === "left") {
    return `胜者：${report.leftPlayer.name}`;
  }

  if (report.winner === "right") {
    return `胜者：${report.rightPlayer.name}`;
  }

  return "结果：握手言和";
}

export function getPosterHighlight(report: FriendPkSimulationReport): string {
  const winnerText = getWinnerText(report).replace("胜者：", "");
  const keyEvent = report.events[0]?.text || "关键回合决定走势";

  if (report.winner === "draw") {
    return `平局收场 · ${keyEvent}`;
  }

  return `${winnerText}取胜 · ${keyEvent}`;
}

export function getRankLabel(rank?: string): string {
  if (rank === "training_camp") {
    return "训练营";
  }

  if (rank === "reserve") {
    return "预备队";
  }

  if (rank === "starter") {
    return "主力";
  }

  if (rank === "core") {
    return "核心";
  }

  if (rank === "legend") {
    return "传奇";
  }

  if (rank === "king") {
    return "球王";
  }

  return rank || "训练营";
}
