export interface LayoutRect {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PostMatchShareBandLayout {
  band: LayoutRect;
  slots: readonly LayoutRect[];
}

export const POST_MATCH_SHARE_BAND_LAYOUT: PostMatchShareBandLayout = {
  band: {
    name: "PostMatchShareBand",
    x: 0,
    y: -365,
    width: 640,
    height: 506,
  },
  slots: [
    {
      name: "PosterRoot",
      x: -158,
      y: 92,
      width: 310,
      height: 160,
    },
    {
      name: "GroupPredictionRoot",
      x: 158,
      y: 92,
      width: 310,
      height: 160,
    },
    {
      name: "FriendPkRoot",
      x: -158,
      y: -70,
      width: 310,
      height: 150,
    },
    {
      name: "LeaderboardRoot",
      x: 158,
      y: -70,
      width: 310,
      height: 150,
    },
    {
      name: "AdRewardRoot",
      x: -158,
      y: -202,
      width: 310,
      height: 96,
    },
    {
      name: "SubscribeReminderRoot",
      x: 158,
      y: -202,
      width: 310,
      height: 96,
    },
  ],
};

export interface LayoutBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function getPostMatchShareBandSlot(name: string): LayoutRect {
  const slot = POST_MATCH_SHARE_BAND_LAYOUT.slots.find(
    (item) => item.name === name,
  );

  if (!slot) {
    throw new Error(`Unknown post-match share band slot: ${name}`);
  }

  return slot;
}

export function getLayoutBounds(rect: LayoutRect): LayoutBounds {
  return {
    left: rect.x - rect.width / 2,
    right: rect.x + rect.width / 2,
    top: rect.y + rect.height / 2,
    bottom: rect.y - rect.height / 2,
  };
}

export function layoutRectsOverlap(
  left: LayoutRect,
  right: LayoutRect,
  gap = 0,
): boolean {
  const leftBounds = getLayoutBounds(left);
  const rightBounds = getLayoutBounds(right);

  return !(
    leftBounds.right + gap <= rightBounds.left ||
    rightBounds.right + gap <= leftBounds.left ||
    leftBounds.top + gap <= rightBounds.bottom ||
    rightBounds.top + gap <= leftBounds.bottom
  );
}
