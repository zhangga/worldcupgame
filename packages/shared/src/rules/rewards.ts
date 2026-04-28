import type { PredictionLevel } from "../constants/index.js";
import type { RewardItem } from "../types/index.js";

export interface PredictionRewardInput {
  level: PredictionLevel;
  correct: boolean;
  perfect?: boolean;
}

const CORRECT_REWARD_TABLE = {
  L1: [
    {
      kind: "resource",
      resourceType: "training_point",
      amount: 10,
    },
  ],
  L2: [
    {
      kind: "resource",
      resourceType: "training_point",
      amount: 20,
    },
    {
      kind: "resource",
      resourceType: "coin",
      amount: 5,
    },
  ],
  L3: [
    {
      kind: "resource",
      resourceType: "training_point",
      amount: 35,
    },
    {
      kind: "resource",
      resourceType: "coin",
      amount: 10,
    },
  ],
  SUPER: [
    {
      kind: "resource",
      resourceType: "training_point",
      amount: 60,
    },
    {
      kind: "resource",
      resourceType: "coin",
      amount: 20,
    },
    {
      kind: "resource",
      resourceType: "rank_score",
      amount: 50,
    },
  ],
} as const satisfies Record<PredictionLevel, readonly RewardItem[]>;

const CONSOLATION_REWARD: readonly RewardItem[] = [
  {
    kind: "resource",
    resourceType: "training_point",
    amount: 2,
  },
];

const PERFECT_BONUS: readonly RewardItem[] = [
  {
    kind: "resource",
    resourceType: "rank_score",
    amount: 20,
  },
];

export function calculatePredictionRewards(
  input: PredictionRewardInput,
): RewardItem[] {
  const baseRewards = input.correct
    ? CORRECT_REWARD_TABLE[input.level]
    : CONSOLATION_REWARD;
  const rewards = [...baseRewards];

  if (input.correct && input.perfect) {
    rewards.push(...PERFECT_BONUS);
  }

  return rewards.map((reward) => ({ ...reward }));
}
