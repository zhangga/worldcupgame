import type { MatchDto } from "../../services/api/ApiTypes";

export interface MatchListItemViewModel {
  id: string;
  title: string;
  kickoffAt: string;
  status: string;
  locked: boolean;
}

export function toMatchListItemViewModel(
  match: MatchDto,
  serverTime: string,
): MatchListItemViewModel {
  return {
    id: match.id,
    title: `${match.homeTeam.name} vs ${match.awayTeam.name}`,
    kickoffAt: match.kickoffAt,
    status: match.status,
    locked: new Date(serverTime) >= new Date(match.lockAt),
  };
}
