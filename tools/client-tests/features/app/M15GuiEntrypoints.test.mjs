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
const onboardingSource = await readFile(
  path.join(
    repoRoot,
    "client/assets/scripts/features/onboarding/OnboardingController.ts",
  ),
  "utf8",
);
const mainScene = JSON.parse(
  await readFile(
    path.join(repoRoot, "client/assets/scenes/Main.scene"),
    "utf8",
  ),
);
const projectSettings = JSON.parse(
  await readFile(
    path.join(repoRoot, "client/settings/v2/packages/project.json"),
    "utf8",
  ),
);
const builderSettings = JSON.parse(
  await readFile(
    path.join(repoRoot, "client/settings/v2/packages/builder.json"),
    "utf8",
  ),
);

function getSceneNode(name) {
  return mainScene.find((entry) => entry?._name === name);
}

function getNodeId(node) {
  return mainScene.indexOf(node);
}

function getUiTransform(nodeName) {
  const node = getSceneNode(nodeName);
  assert.ok(node, `${nodeName} should exist in Main.scene.`);
  const nodeId = getNodeId(node);
  const transform = mainScene.find(
    (entry) => entry?.__type__ === "cc.UITransform" && entry?.node?.__id__ === nodeId,
  );

  assert.ok(transform, `${nodeName} should have a UITransform.`);
  return transform;
}

assert.equal(
  projectSettings.general.designResolution.width,
  720,
  "Cocos project design width should use the UX01 portrait baseline.",
);
assert.equal(
  projectSettings.general.designResolution.height,
  1280,
  "Cocos project design height should use the UX01 portrait baseline.",
);
assert.equal(
  builderSettings.packages.wechatgame.orientation,
  "portrait",
  "WeChat mini-game build profile should request portrait orientation.",
);

const canvasNode = getSceneNode("Canvas");
assert.equal(canvasNode._lpos.x, 360);
assert.equal(canvasNode._lpos.y, 640);

[
  "Canvas",
  "AppBootstrap",
  "OnboardingRoot",
  "MatchCenterRoot",
  "PlayerHomeRoot",
].forEach((nodeName) => {
  const transform = getUiTransform(nodeName);
  assert.equal(
    transform._contentSize.width,
    720,
    `${nodeName} should use the portrait scene width.`,
  );
  assert.equal(
    transform._contentSize.height,
    1280,
    `${nodeName} should use the portrait scene height.`,
  );
});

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
assert.match(
  onboardingSource,
  /PORTRAIT_PRIMARY_BUTTON_HEIGHT/,
  "Onboarding fallback UI should use portrait-sized touch targets.",
);
assert.match(
  matchCenterSource,
  /PORTRAIT_SMALL_BUTTON_HEIGHT/,
  "Match detail prediction buttons should use portrait-sized touch targets.",
);
assert.match(
  playerHomeSource,
  /PORTRAIT_BUTTON_HEIGHT/,
  "Player home reward and upgrade buttons should use portrait-sized touch targets.",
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
const { isClientFeatureEntryVisible } = await import(
  "../../../../client/assets/scripts/app/FeatureGateVisibility.ts"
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

[
  "PosterRoot",
  "PosterMvpRoot",
  "PosterButton",
  "SharePosterButton",
].forEach((nodeName) => {
  assert.equal(
    isClientFeatureEntryVisible(reviewConfig.data, nodeName),
    true,
    `${nodeName} should stay visible in review because poster remains allowed.`,
  );
});

[
  "GroupPredictionRoot",
  "GroupPredictionButton",
  "GroupShareButton",
  "AdRewardRoot",
  "RewardedVideoRoot",
  "WatchVideoDoubleButton",
  "DoubleRewardButton",
].forEach((nodeName) => {
  assert.equal(
    isClientFeatureEntryVisible(reviewConfig.data, nodeName),
    false,
    `${nodeName} should be hidden in review, including runtime fallback nodes.`,
  );
});

for (const environment of ["gray", "production"]) {
  const enabledConfig = await mockApi.config.getClientConfig({
    environment,
    clientVersion: "m15-test",
  });

  assert.equal(enabledConfig.ok, true);

  [
    "PosterRoot",
    "GroupPredictionRoot",
    "GroupPredictionButton",
    "GroupShareButton",
    "AdRewardRoot",
    "RewardedVideoRoot",
    "WatchVideoDoubleButton",
    "DoubleRewardButton",
  ].forEach((nodeName) => {
    assert.equal(
      isClientFeatureEntryVisible(enabledConfig.data, nodeName),
      true,
      `${nodeName} should be visible in ${environment} when the mock switch is open.`,
    );
  });
}

assert.match(
  appBootstrapSource,
  /getFeatureGateSearchRoot/,
  "Runtime feature gates should search the whole scene tree, not only the AppBootstrap subtree.",
);
