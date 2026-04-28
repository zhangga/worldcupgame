import type { ResourceType } from "../constants/index.js";
import type { AuditFields, EntityId, IsoDateTimeString } from "./common.js";

export type InventoryItemType = "equipment" | "cosmetic";

export interface InventoryItem {
  id: EntityId;
  itemType: InventoryItemType;
  itemId: string;
  quantity: number;
  acquiredAt: IsoDateTimeString;
  equipped: boolean;
}

export interface Inventory extends AuditFields {
  id: EntityId;
  userId: EntityId;
  balances: Record<ResourceType, number>;
  items: readonly InventoryItem[];
}
