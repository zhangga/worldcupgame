import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const repoRoot = process.cwd();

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
const appBootstrapSource = await readFile(
  path.join(repoRoot, "client/assets/scripts/app/AppBootstrap.ts"),
  "utf8",
);

assert.match(
  matchCenterSource,
  /OpenPlayerHomeButton/,
  "Match center should expose a visible player-home entrypoint.",
);
assert.match(
  matchCenterSource,
  /openPlayerHome\(\)/,
  "The player-home entrypoint should use the existing route callback.",
);
assert.match(
  playerHomeSource,
  /OpenMatchCenterButton/,
  "Player home should expose a visible match-center return entrypoint.",
);

[
  "PosterRoot",
  "PosterMvpRoot",
  "PosterButton",
  "SharePosterButton",
  "GroupPredictionRoot",
  "GroupPredictionButton",
  "GroupShareButton",
  "AdRewardRoot",
  "RewardedVideoRoot",
  "WatchVideoDoubleButton",
].forEach((nodeName) => {
  assert.match(
    appBootstrapSource,
    new RegExp(nodeName),
    `${nodeName} should be created or resolved by AppBootstrap for M15 GUI QA.`,
  );
});

const { MockApiClient } = await import(
  "../../../../client/assets/scripts/services/api/MockApiClient.ts"
);

const mockApi = new MockApiClient();
const devConfig = await mockApi.config.getClientConfig({
  environment: "dev",
  clientVersion: "m15-test",
});
assert.equal(devConfig.ok, true);
assert.equal(devConfig.data.featureFlags.poster.enabled, true);
assert.equal(devConfig.data.featureFlags.groupShare.enabled, true);
assert.equal(devConfig.data.featureFlags.ad.enabled, true);

const reviewConfig = await mockApi.config.getClientConfig({
  environment: "review",
  clientVersion: "m15-test",
});
assert.equal(reviewConfig.ok, true);
assert.equal(reviewConfig.data.featureFlags.poster.enabled, true);
assert.equal(reviewConfig.data.featureFlags.groupShare.enabled, false);
assert.equal(reviewConfig.data.featureFlags.ad.enabled, false);
assert.equal(reviewConfig.data.featureFlags.leaderboard.enabled, false);
assert.equal(reviewConfig.data.featureFlags.payment.enabled, false);
assert.equal(reviewConfig.data.featureFlags.pass.enabled, false);
