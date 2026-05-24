import assert from "node:assert/strict";

const {
  GROUP_PREDICTION_SOURCE,
  MOCK_GROUP_KEY,
} = await import("../../../../client/assets/scripts/features/social/GroupPredictionCard.ts");
const {
  resolveGroupPredictionLaunchTarget,
} = await import("../../../../client/assets/scripts/features/social/GroupContextRuntime.ts");

const matchId = "match_mock_001";

const resolvedTarget = await resolveGroupPredictionLaunchTarget({
  socialApi: {
    resolveGroupContext: async (request) => ({
      ok: true,
      requestId: "req_group_resolved",
      data: {
        sourceGroupKey: "wxgrp_resolved_001",
        groupKeyMode: "wechat_group",
        resolved: true,
        resolvedAt: "2026-05-18T10:00:00.000Z",
        traceSource: request.shareTicket ? "share_ticket" : "provided",
      },
    }),
  },
  launchContext: {
    shareTicket: "share_ticket_001",
    query: {
      source: GROUP_PREDICTION_SOURCE,
      matchId,
    },
  },
});

assert.equal(resolvedTarget?.matchId, matchId);
assert.equal(resolvedTarget?.sourceGroupKey, "wxgrp_resolved_001");
assert.equal(resolvedTarget?.groupKeyMode, "wechat_group");
assert.equal(resolvedTarget?.openMatchDetail, true);
assert.equal(resolvedTarget?.fallbackReason, undefined);

let platformShareTicket = "";
let platformResolveRequest = null;
const platformResolvedTarget = await resolveGroupPredictionLaunchTarget({
  socialApi: {
    resolveGroupContext: async (request) => {
      platformResolveRequest = request;
      return {
        ok: true,
        requestId: "req_group_platform_resolved",
        data: {
          sourceGroupKey: "wxgrp_platform_001",
          groupKeyMode: "wechat_group",
          resolved: true,
          resolvedAt: "2026-05-18T10:00:30.000Z",
        },
      };
    },
  },
  platform: {
    getLaunchContext: () => ({
      shareTicket: "share_ticket_platform_001",
      query: {
        source: GROUP_PREDICTION_SOURCE,
        matchId,
        sourceGroupKey: "mock_group_alpha",
      },
    }),
    getShareInfo: async (shareTicket) => {
      platformShareTicket = shareTicket;
      return {
        ok: true,
        shareTicket,
        encryptedData: "encrypted_group_payload_001",
        iv: "iv_001",
      };
    },
  },
});

assert.equal(platformShareTicket, "share_ticket_platform_001");
assert.equal(platformResolveRequest.encryptedData, "encrypted_group_payload_001");
assert.equal(platformResolveRequest.iv, "iv_001");
assert.equal(platformResolveRequest.shareTicket, "share_ticket_platform_001");
assert.equal(platformResolveRequest.sourceGroupKey, undefined);
assert.equal(platformResolvedTarget?.sourceGroupKey, "wxgrp_platform_001");
assert.equal(platformResolvedTarget?.groupKeyMode, "wechat_group");

const fallbackTarget = await resolveGroupPredictionLaunchTarget({
  socialApi: {
    resolveGroupContext: async () => ({
      ok: true,
      requestId: "req_group_fallback",
      data: {
        sourceGroupKey: MOCK_GROUP_KEY,
        groupKeyMode: "mock",
        resolved: false,
        fallbackReason: "group_decrypt_unavailable",
        resolvedAt: "2026-05-18T10:01:00.000Z",
      },
    }),
  },
  launchContext: {
    shareTicket: "share_ticket_without_decrypt",
    query: {
      source: GROUP_PREDICTION_SOURCE,
      matchId,
    },
  },
});

assert.equal(fallbackTarget?.sourceGroupKey, MOCK_GROUP_KEY);
assert.equal(fallbackTarget?.groupKeyMode, "mock");
assert.equal(fallbackTarget?.fallbackReason, "group_decrypt_unavailable");
assert.equal(fallbackTarget?.openMatchDetail, true);

const backendErrorTarget = await resolveGroupPredictionLaunchTarget({
  socialApi: {
    resolveGroupContext: async () => ({
      ok: false,
      errorCode: "INTERNAL_ERROR",
      message: "decrypt failed with raw stack",
      requestId: "req_group_error",
    }),
  },
  launchContext: {
    shareTicket: "share_ticket_error",
    query: {
      source: GROUP_PREDICTION_SOURCE,
      matchId,
      sourceGroupKey: "manual_group_alpha",
    },
  },
});

assert.equal(backendErrorTarget?.sourceGroupKey, "manual_group_alpha");
assert.equal(backendErrorTarget?.groupKeyMode, "provided");
assert.equal(backendErrorTarget?.fallbackReason, "resolve_failed");
assert.equal(JSON.stringify(backendErrorTarget).includes("raw stack"), false);

const nonGroupLaunch = await resolveGroupPredictionLaunchTarget({
  socialApi: {
    resolveGroupContext: async () => {
      throw new Error("should not call social API");
    },
  },
  launchContext: {
    query: {
      source: "poster_share",
      matchId,
    },
  },
});

assert.equal(nonGroupLaunch, null);

console.log("GroupContextRuntime passed");
