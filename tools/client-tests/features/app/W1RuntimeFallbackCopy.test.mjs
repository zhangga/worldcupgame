import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const repoRoot = process.cwd();

const runtimeUiSources = [
  [
    "AppBootstrap",
    await readFile(
      path.join(repoRoot, "client/assets/scripts/app/AppBootstrap.ts"),
      "utf8",
    ),
  ],
  [
    "PosterMvpEntry",
    await readFile(
      path.join(
        repoRoot,
        "client/assets/scripts/features/social/PosterMvpEntry.ts",
      ),
      "utf8",
    ),
  ],
];

const forbiddenVisibleCopy = [
  /群榜 TOP3 mock/,
  /广告双倍入口 mock/,
  /翻倍奖励 mock/,
  /海报分享占位已准备/,
];

for (const [sourceName, source] of runtimeUiSources) {
  for (const pattern of forbiddenVisibleCopy) {
    assert.doesNotMatch(
      source,
      pattern,
      `${sourceName} should not expose test-harness copy in runtime fallback UI.`,
    );
  }
}

const appBootstrapSource = runtimeUiSources.find(
  ([sourceName]) => sourceName === "AppBootstrap",
)[1];
const posterMvpEntrySource = runtimeUiSources.find(
  ([sourceName]) => sourceName === "PosterMvpEntry",
)[1];

assert.match(appBootstrapSource, /群榜今日热身中/);
assert.match(appBootstrapSource, /广告双倍入口/);
assert.match(appBootstrapSource, /完整观看完成：双倍奖励已发放/);
assert.match(posterMvpEntrySource, /海报分享已准备/);

console.log("W1 runtime fallback copy contract passed");
