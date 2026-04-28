import type {
  PlayerAttributeName,
  PlayerRank,
} from "../constants/index.js";
import type { AuditFields, EntityId } from "./common.js";

export type PlayerTemplateId = string;

export type PlayerAttributeMap = Record<PlayerAttributeName, number>;

export interface PlayerAppearance {
  templateId: PlayerTemplateId;
  hairId?: string;
  uniformColorId?: string;
  accessoryIds?: readonly string[];
  countryCode?: string;
}

export interface Player extends AuditFields {
  id: EntityId;
  userId: EntityId;
  name: string;
  templateId: PlayerTemplateId;
  appearance: PlayerAppearance;
  attributes: PlayerAttributeMap;
  rank: PlayerRank;
  rankScore: number;
  totalTrainingPointsSpent: number;
}

export interface PlayerTemplate {
  id: PlayerTemplateId;
  label: string;
  description: string;
  defaultAppearance: PlayerAppearance;
  initialAttributes: PlayerAttributeMap;
}
