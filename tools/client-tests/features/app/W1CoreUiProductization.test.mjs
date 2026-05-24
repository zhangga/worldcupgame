import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const repoRoot = process.cwd();

const stateCopySource = await readFile(
  path.join(repoRoot, "client/assets/scripts/ui/GameUiState.ts"),
  "utf8",
);
const onboardingPresenterSource = await readFile(
  path.join(
    repoRoot,
    "client/assets/scripts/features/onboarding/OnboardingPresenter.ts",
  ),
  "utf8",
);
const matchCenterSource = await readFile(
  path.join(
    repoRoot,
    "client/assets/scripts/features/match/MatchCenterEntry.ts",
  ),
  "utf8",
);
const playerHomeSource = await readFile(
  path.join(
    repoRoot,
    "client/assets/scripts/features/player/PlayerHomeController.ts",
  ),
  "utf8",
);
const resourceAllocationSource = await readFile(
  path.join(
    repoRoot,
    "client/assets/scripts/features/player/ResourceAllocationController.ts",
  ),
  "utf8",
);
const settlementClaimSource = await readFile(
  path.join(
    repoRoot,
    "client/assets/scripts/features/settlement/SettlementClaimController.ts",
  ),
  "utf8",
);

const { CORE_UI_PRODUCT_SURFACES, CORE_UI_STATE_COPY } = await import(
  "../../../../client/assets/scripts/ui/GameUiState.ts"
);

const requiredSurfaces = [
  "onboarding",
  "matchList",
  "matchDetail",
  "predictionPanel",
  "playerHome",
  "settlementClaim",
  "resourceAllocation",
];
const requiredStates = ["loading", "empty", "error", "disabled"];

assert.deepEqual(CORE_UI_PRODUCT_SURFACES, requiredSurfaces);

for (const surface of requiredSurfaces) {
  assert.equal(
    Object.hasOwn(CORE_UI_STATE_COPY, surface),
    true,
    `${surface} should have W1-01 state copy.`,
  );

  for (const state of requiredStates) {
    assert.equal(
      typeof CORE_UI_STATE_COPY[surface][state],
      "string",
      `${surface}.${state} should be a string.`,
    );
    assert.equal(
      CORE_UI_STATE_COPY[surface][state].length > 0,
      true,
      `${surface}.${state} should be user-facing copy.`,
    );
  }
}

assert.doesNotMatch(
  JSON.stringify(CORE_UI_STATE_COPY),
  /fallback|debug|placeholder|占位|调试/i,
  "W1-01 core UI state copy should not expose debug or placeholder language.",
);

[
  "onboarding",
  "matchList",
  "matchDetail",
  "predictionPanel",
  "playerHome",
  "settlementClaim",
  "resourceAllocation",
].forEach((surface) => {
  assert.match(
    stateCopySource,
    new RegExp(`${surface}:`),
    `GameUiState should define ${surface}.`,
  );
});

[
  [onboardingPresenterSource, "onboarding", ["loading", "error", "disabled"]],
  [matchCenterSource, "matchList", ["loading", "empty"]],
  [matchCenterSource, "matchDetail", ["loading", "error", "disabled"]],
  [matchCenterSource, "predictionPanel", ["disabled"]],
  [playerHomeSource, "playerHome", ["empty"]],
  [resourceAllocationSource, "resourceAllocation", ["empty", "error", "disabled"]],
  [settlementClaimSource, "settlementClaim", ["loading", "empty", "error", "disabled"]],
].forEach(([source, surface, states]) => {
  assert.match(
    source,
    /CORE_UI_STATE_COPY/,
    `${surface} controller or presenter should consume shared W1-01 state copy.`,
  );

  states.forEach((state) => {
    assert.match(
      source,
      new RegExp(`CORE_UI_STATE_COPY\\.${surface}\\.${state}`),
      `${surface}.${state} should be used by the runtime UI layer.`,
    );
  });
});

console.log("W1-01 core UI productization contract passed");
