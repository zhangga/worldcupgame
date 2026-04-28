import type {
  MatchOutcome,
  MatchStage,
  MatchStatus,
  TeamSide,
} from "../constants/index.js";
import type { AuditFields, EntityId, IsoDateTimeString } from "./common.js";

export interface FootballTeamSnapshot {
  id?: string;
  name: string;
  shortName?: string;
  flagCode?: string;
}

export interface MatchScore {
  home: number;
  away: number;
  outcome: MatchOutcome;
}

export interface MatchSourceRef {
  provider: "manual" | "api_football" | "backup" | "mock";
  sourceMatchId?: string;
  lastSyncedAt?: IsoDateTimeString;
}

export interface Match extends AuditFields {
  id: EntityId;
  stage: MatchStage;
  roundName?: string;
  homeTeam: FootballTeamSnapshot;
  awayTeam: FootballTeamSnapshot;
  kickoffAt: IsoDateTimeString;
  lockAt: IsoDateTimeString;
  status: MatchStatus;
  score?: MatchScore;
  source: MatchSourceRef;
}

export interface MatchSideResult {
  side: TeamSide;
  goals: number;
}
