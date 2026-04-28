import {
  PLAYER_ATTRIBUTE_NAMES,
  PLAYER_RANK_DEFINITIONS,
  type PlayerRank,
  type PlayerRankDefinition,
} from "../constants/index.js";
import type { PlayerAttributeMap } from "../types/index.js";

export function calculateOverallAttributes(
  attributes: PlayerAttributeMap,
): number {
  return PLAYER_ATTRIBUTE_NAMES.reduce(
    (total, attributeName) => total + (attributes[attributeName] ?? 0),
    0,
  );
}

export function getRankDefinition(rank: PlayerRank): PlayerRankDefinition {
  const definition = PLAYER_RANK_DEFINITIONS.find(
    (candidate) => candidate.rank === rank,
  );

  if (!definition) {
    throw new Error(`Unknown player rank: ${rank}`);
  }

  return definition;
}

export function getRankByProgress(
  rankScore: number,
  overallAttributes = 0,
): PlayerRank {
  let resolvedRank: PlayerRank = "training_camp";

  for (const definition of PLAYER_RANK_DEFINITIONS) {
    if (
      rankScore >= definition.minRankScore &&
      overallAttributes >= definition.minOverallAttributes
    ) {
      resolvedRank = definition.rank;
    }
  }

  return resolvedRank;
}

export function getNextRank(rank: PlayerRank): PlayerRankDefinition | null {
  const currentIndex = PLAYER_RANK_DEFINITIONS.findIndex(
    (definition) => definition.rank === rank,
  );
  const nextDefinition = PLAYER_RANK_DEFINITIONS[currentIndex + 1];

  return nextDefinition ?? null;
}

export function canPromotePlayer(params: {
  currentRank: PlayerRank;
  rankScore: number;
  attributes: PlayerAttributeMap;
}): boolean {
  const nextRank = getNextRank(params.currentRank);

  if (!nextRank) {
    return false;
  }

  return (
    params.rankScore >= nextRank.minRankScore &&
    calculateOverallAttributes(params.attributes) >=
      nextRank.minOverallAttributes
  );
}
