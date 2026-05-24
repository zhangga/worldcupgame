import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const repoRoot = process.cwd();

const appBootstrapSource = await readFile(
  path.join(repoRoot, "client/assets/scripts/app/AppBootstrap.ts"),
  "utf8",
);
const {
  POST_MATCH_SHARE_BAND_LAYOUT,
  getLayoutBounds,
  layoutRectsOverlap,
} = await import(
  "../../../../client/assets/scripts/app/PostMatchShareBandLayout.ts"
);

const CANVAS_HALF_WIDTH = 360;
const CANVAS_HALF_HEIGHT = 640;
const SAFE_MARGIN = 16;
const MIN_SLOT_GAP = 6;
const expectedSlotNames = [
  "PosterRoot",
  "GroupPredictionRoot",
  "FriendPkRoot",
  "LeaderboardRoot",
  "AdRewardRoot",
  "SubscribeReminderRoot",
];

assert.match(
  appBootstrapSource,
  /POST_MATCH_SHARE_BAND_LAYOUT/,
  "AppBootstrap should consume the shared post-match share-band layout contract.",
);

const bandBounds = getLayoutBounds(POST_MATCH_SHARE_BAND_LAYOUT.band);

assert.equal(
  bandBounds.left >= -CANVAS_HALF_WIDTH + SAFE_MARGIN,
  true,
  "Post-match share band should stay inside the portrait safe width.",
);
assert.equal(
  bandBounds.right <= CANVAS_HALF_WIDTH - SAFE_MARGIN,
  true,
  "Post-match share band should stay inside the portrait safe width.",
);
assert.equal(
  bandBounds.bottom >= -CANVAS_HALF_HEIGHT + SAFE_MARGIN,
  true,
  "Post-match share band should not fall below the portrait safe area.",
);
assert.equal(
  bandBounds.top <= CANVAS_HALF_HEIGHT - SAFE_MARGIN,
  true,
  "Post-match share band should not exceed the portrait safe area.",
);

assert.deepEqual(
  POST_MATCH_SHARE_BAND_LAYOUT.slots.map((slot) => slot.name),
  expectedSlotNames,
  "Post-match share band should expose all W2 social/ad slots in a stable order.",
);

for (const slot of POST_MATCH_SHARE_BAND_LAYOUT.slots) {
  const bounds = getLayoutBounds(slot);

  assert.equal(
    bounds.left >= -POST_MATCH_SHARE_BAND_LAYOUT.band.width / 2,
    true,
    `${slot.name} should fit inside the share band width.`,
  );
  assert.equal(
    bounds.right <= POST_MATCH_SHARE_BAND_LAYOUT.band.width / 2,
    true,
    `${slot.name} should fit inside the share band width.`,
  );
  assert.equal(
    bounds.bottom >= -POST_MATCH_SHARE_BAND_LAYOUT.band.height / 2,
    true,
    `${slot.name} should fit inside the share band height.`,
  );
  assert.equal(
    bounds.top <= POST_MATCH_SHARE_BAND_LAYOUT.band.height / 2,
    true,
    `${slot.name} should fit inside the share band height.`,
  );
}

for (let leftIndex = 0; leftIndex < POST_MATCH_SHARE_BAND_LAYOUT.slots.length; leftIndex += 1) {
  for (
    let rightIndex = leftIndex + 1;
    rightIndex < POST_MATCH_SHARE_BAND_LAYOUT.slots.length;
    rightIndex += 1
  ) {
    const left = POST_MATCH_SHARE_BAND_LAYOUT.slots[leftIndex];
    const right = POST_MATCH_SHARE_BAND_LAYOUT.slots[rightIndex];

    assert.equal(
      layoutRectsOverlap(left, right, MIN_SLOT_GAP),
      false,
      `${left.name} and ${right.name} should not overlap in the 720x1280 fallback layout.`,
    );
  }
}

console.log("Post-match share band layout contract passed");
