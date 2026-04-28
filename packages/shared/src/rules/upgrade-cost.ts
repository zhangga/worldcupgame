import {
  PLAYER_ATTRIBUTE_MAX,
  PLAYER_ATTRIBUTE_NAMES,
  type PlayerAttributeName,
} from "../constants/index.js";
import type { ResourceType } from "../constants/index.js";

export interface ResourceCost {
  resourceType: ResourceType;
  amount: number;
}

export function isPlayerAttributeName(
  value: string,
): value is PlayerAttributeName {
  return PLAYER_ATTRIBUTE_NAMES.includes(value as PlayerAttributeName);
}

export function getSingleAttributeUpgradeCost(
  currentValue: number,
): ResourceCost {
  const normalizedValue = Math.max(1, Math.floor(currentValue));
  const amount = 5 + Math.floor(normalizedValue / 10) * 3;

  return {
    resourceType: "training_point",
    amount,
  };
}

export function getAttributeUpgradeCost(
  currentValue: number,
  levels = 1,
): ResourceCost {
  const normalizedLevels = Math.max(1, Math.floor(levels));
  let total = 0;

  for (let index = 0; index < normalizedLevels; index += 1) {
    total += getSingleAttributeUpgradeCost(currentValue + index).amount;
  }

  return {
    resourceType: "training_point",
    amount: total,
  };
}

export function canUpgradeAttribute(params: {
  attribute: PlayerAttributeName;
  currentValue: number;
  levels?: number;
  availableTrainingPoints: number;
}): boolean {
  const requestedLevels = params.levels ?? 1;
  const nextValue = params.currentValue + requestedLevels;

  if (!isPlayerAttributeName(params.attribute)) {
    return false;
  }

  if (requestedLevels < 1 || nextValue > PLAYER_ATTRIBUTE_MAX) {
    return false;
  }

  return (
    params.availableTrainingPoints >=
    getAttributeUpgradeCost(params.currentValue, requestedLevels).amount
  );
}
