import type {
  MatchOutcome,
  PredictionLevel,
  PredictionSpecialEvent,
  PredictionStatus,
} from "../constants/index.js";
import type { AuditFields, EntityId, IsoDateTimeString } from "./common.js";

export interface L1PredictionPick {
  level: "L1";
  outcome: MatchOutcome;
}

export interface L2PredictionPick {
  level: "L2";
  outcome: MatchOutcome;
  homeScore: number;
  awayScore: number;
}

export interface L3PredictionPick {
  level: "L3";
  outcome: MatchOutcome;
  homeScore: number;
  awayScore: number;
  specialEvent: PredictionSpecialEvent;
}

export interface SuperPredictionPick {
  level: "SUPER";
  outcome: MatchOutcome;
  homeScore: number;
  awayScore: number;
  specialEvent: PredictionSpecialEvent;
  confidenceTag?: string;
}

export type PredictionPick =
  | L1PredictionPick
  | L2PredictionPick
  | L3PredictionPick
  | SuperPredictionPick;

export interface PredictionSettlementResult {
  level: PredictionLevel;
  correct: boolean;
  perfect: boolean;
  settledAt: IsoDateTimeString;
  reason?: string;
}

export interface Prediction extends AuditFields {
  id: EntityId;
  userId: EntityId;
  playerId: EntityId;
  matchId: EntityId;
  level: PredictionLevel;
  pick: PredictionPick;
  status: PredictionStatus;
  submittedAt: IsoDateTimeString;
  lockedAt?: IsoDateTimeString;
  settlementResult?: PredictionSettlementResult;
}
