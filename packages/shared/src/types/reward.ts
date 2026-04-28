import type { ResourceType } from "../constants/index.js";
import type { AuditFields, EntityId, IsoDateTimeString } from "./common.js";

export type RewardSourceType =
  | "prediction_settlement"
  | "starter_grant"
  | "admin_adjustment";

export type RewardStatus = "pending" | "claimed" | "expired" | "void";

export interface ResourceRewardItem {
  kind: "resource";
  resourceType: ResourceType;
  amount: number;
}

export interface InventoryRewardItem {
  kind: "inventory_item";
  itemType: "equipment" | "cosmetic";
  itemId: string;
  amount: number;
}

export type RewardItem = ResourceRewardItem | InventoryRewardItem;

export interface Reward extends AuditFields {
  id: EntityId;
  userId: EntityId;
  sourceType: RewardSourceType;
  sourceId: EntityId;
  items: readonly RewardItem[];
  status: RewardStatus;
  claimedAt?: IsoDateTimeString;
  expiresAt?: IsoDateTimeString;
}
