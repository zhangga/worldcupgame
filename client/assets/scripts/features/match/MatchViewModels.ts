import type {
  MatchDto,
  MatchGetDetailResponse,
  MatchOutcome,
  MatchStatus,
  PredictionDto,
  PredictionLevel,
} from "../../services/api/ApiTypes";

export interface MatchListItemViewModel {
  id: string;
  homeTeamName: string;
  awayTeamName: string;
  title: string;
  kickoffAt: string;
  kickoffText: string;
  lockAt: string;
  lockAtText: string;
  status: MatchStatus;
  statusLabel: string;
  locked: boolean;
}

export interface MatchDetailViewModel {
  id: string;
  title: string;
  kickoffAt: string;
  kickoffText: string;
  lockAt: string;
  lockAtText: string;
  serverTime: string;
  serverTimeText: string;
  status: MatchStatus;
  statusLabel: string;
  canSubmitPrediction: boolean;
  myPredictions: readonly PredictionDto[];
  l1Prediction?: PredictionDto;
  l2Prediction?: PredictionDto;
  l3Prediction?: PredictionDto;
  superPrediction?: PredictionDto;
}

export function toMatchListItemViewModel(
  match: MatchDto,
  serverTime: string,
): MatchListItemViewModel {
  const locked = isMatchLocked(match, serverTime);

  return {
    id: match.id,
    homeTeamName: match.homeTeam.name,
    awayTeamName: match.awayTeam.name,
    title: `${match.homeTeam.name} vs ${match.awayTeam.name}`,
    kickoffAt: match.kickoffAt,
    kickoffText: formatDateTime(match.kickoffAt),
    lockAt: match.lockAt,
    lockAtText: formatDateTime(match.lockAt),
    status: match.status,
    statusLabel: getMatchStatusLabel(match.status, locked),
    locked,
  };
}

export function toMatchDetailViewModel(
  detail: MatchGetDetailResponse,
): MatchDetailViewModel {
  const locked = isMatchLocked(detail.match, detail.serverTime);
  const l1Prediction = detail.myPredictions.find(
    (prediction) => prediction.level === "L1",
  );
  const l2Prediction = detail.myPredictions.find(
    (prediction) => prediction.level === "L2",
  );
  const l3Prediction = detail.myPredictions.find(
    (prediction) => prediction.level === "L3",
  );
  const superPrediction = detail.myPredictions.find(
    (prediction) => prediction.level === "SUPER",
  );

  return {
    id: detail.match.id,
    title: `${detail.match.homeTeam.name} vs ${detail.match.awayTeam.name}`,
    kickoffAt: detail.match.kickoffAt,
    kickoffText: formatDateTime(detail.match.kickoffAt),
    lockAt: detail.match.lockAt,
    lockAtText: formatDateTime(detail.match.lockAt),
    serverTime: detail.serverTime,
    serverTimeText: formatDateTime(detail.serverTime),
    status: detail.match.status,
    statusLabel: getMatchStatusLabel(detail.match.status, locked),
    canSubmitPrediction: detail.canSubmitPrediction,
    myPredictions: detail.myPredictions,
    l1Prediction,
    l2Prediction,
    l3Prediction,
    superPrediction,
  };
}

export function getOutcomeLabel(outcome: MatchOutcome): string {
  if (outcome === "home_win") {
    return "主胜";
  }

  if (outcome === "away_win") {
    return "客胜";
  }

  return "平局";
}

export function getPredictionLevelLabel(level: PredictionLevel): string {
  if (level === "L1") {
    return "L1 胜平负";
  }

  if (level === "L2") {
    return "L2 比分";
  }

  if (level === "L3") {
    return "L3 事件";
  }

  return "SUPER 神预测";
}

export function getSpecialEventLabel(event: string): string {
  if (event === "clean_sheet") {
    return "零封";
  }

  if (event === "red_card") {
    return "红牌";
  }

  if (event === "late_goal") {
    return "80 分钟后进球";
  }

  return event;
}

export function getPredictionPickSummary(prediction: PredictionDto): string {
  const pick = prediction.pick;

  if (pick.level === "L1") {
    return getOutcomeLabel(pick.outcome);
  }

  const scoreText = `${pick.homeScore}-${pick.awayScore}`;

  if (pick.level === "L2") {
    return `${scoreText} ${getOutcomeLabel(pick.outcome)}`;
  }

  return `${scoreText} ${getOutcomeLabel(pick.outcome)} ${getSpecialEventLabel(pick.specialEvent)}`;
}

export function isMatchLocked(match: MatchDto, serverTime: string): boolean {
  return (
    match.status === "locked" ||
    new Date(serverTime).getTime() >= new Date(match.lockAt).getTime()
  );
}

function getMatchStatusLabel(status: MatchStatus, locked: boolean): string {
  if (locked && (status === "scheduled" || status === "locked")) {
    return "已锁盘";
  }

  if (status === "scheduled") {
    return "可预测";
  }

  if (status === "live") {
    return "进行中";
  }

  if (status === "finished") {
    return "待结算";
  }

  if (status === "settled") {
    return "已结算";
  }

  if (status === "cancelled") {
    return "已取消";
  }

  if (status === "postponed") {
    return "已延期";
  }

  return "已锁盘";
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
