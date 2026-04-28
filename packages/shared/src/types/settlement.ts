import type { PredictionLevel } from "../constants/index.js";
import type { AuditFields, EntityId, IsoDateTimeString } from "./common.js";
import type { RewardItem } from "./reward.js";

export type SettlementStatus = "pending" | "settled" | "skipped" | "failed";

export interface SettlementPredictionResult {
  level: PredictionLevel;
  correct: boolean;
  perfect: boolean;
  reason?: string;
}

export interface Settlement extends AuditFields {
  id: EntityId;
  matchId: EntityId;
  predictionId: EntityId;
  userId: EntityId;
  playerId: EntityId;
  status: SettlementStatus;
  result?: SettlementPredictionResult;
  rewardItems: readonly RewardItem[];
  idempotencyKey: string;
  settledAt?: IsoDateTimeString;
  failureReason?: string;
}
