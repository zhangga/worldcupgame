import assert from "node:assert/strict";
import indexManifest from "./m05-indexes.json" with { type: "json" };

const requiredIndexes = {
  matches: [
    ["kickoffAt"],
    ["status", "kickoffAt"],
    ["source.provider", "source.sourceMatchId"],
  ],
  players: [
    ["userId"],
    ["rank", "rankScore"],
    ["rankScore"],
  ],
  inventories: [["userId"]],
  predictions: [
    ["userId", "matchId", "level"],
    ["matchId", "level"],
    ["userId", "submittedAt"],
    ["status", "matchId"],
    ["sourceGroupKey", "matchId"],
  ],
  settlements: [
    ["idempotencyKey"],
    ["predictionId"],
    ["matchId", "status"],
    ["userId", "settledAt"],
  ],
  rewards: [
    ["sourceType", "sourceId", "userId"],
    ["userId", "status"],
    ["expiresAt"],
  ],
  remoteConfigs: [
    ["id"],
    ["environment"],
  ],
  adRewardWatches: [
    ["id"],
    ["userId", "rewardId", "adScene"],
  ],
  adRewardGrants: [
    ["idempotencyKey"],
    ["userId", "rewardId", "adScene"],
  ],
  adminAuditLogs: [
    ["requestId"],
    ["matchId", "createdAt"],
    ["operation", "status"],
  ],
  adminCompensationRecords: [
    ["id"],
    ["auditLogId"],
    ["matchId", "operation"],
  ],
  securityReviewLogs: [
    ["id"],
    ["operation", "status"],
    ["userId", "createdAt"],
  ],
  wechatSessions: [
    ["openid"],
    ["updatedAt"],
  ],
  posterMetas: [
    ["id"],
    ["userId", "createdAt"],
    ["templateId", "status"],
  ],
  leaderboards: [
    ["id"],
    ["scope", "scoreType", "dateKey"],
  ],
};

const collectionByName = new Map(
  indexManifest.collections.map((collection) => [collection.name, collection]),
);

for (const [collectionName, fieldGroups] of Object.entries(requiredIndexes)) {
  const collection = collectionByName.get(collectionName);

  assert.ok(collection, `missing collection ${collectionName}`);

  for (const fields of fieldGroups) {
    const index = collection.indexes.find((candidate) =>
      sameFields(candidate.fields, fields),
    );

    assert.ok(
      index,
      `missing ${collectionName} index for fields ${fields.join(",")}`,
    );
  }
}

assert.equal(
  isUnique("remoteConfigs", ["id"]),
  true,
  "remoteConfigs.id must be unique",
);
assert.equal(
  isUnique("adRewardGrants", ["idempotencyKey"]),
  true,
  "adRewardGrants.idempotencyKey must be unique",
);
assert.equal(
  isUnique("adminCompensationRecords", ["id"]),
  true,
  "adminCompensationRecords.id must be unique",
);
assert.equal(
  isUnique("securityReviewLogs", ["id"]),
  true,
  "securityReviewLogs.id must be unique",
);
assert.equal(
  isUnique("wechatSessions", ["openid"]),
  true,
  "wechatSessions.openid must be unique",
);
assert.equal(isUnique("posterMetas", ["id"]), true, "posterMetas.id unique");
assert.equal(isUnique("leaderboards", ["id"]), true, "leaderboards.id unique");

function sameFields(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function isUnique(collectionName, fields) {
  const collection = collectionByName.get(collectionName);
  const index = collection?.indexes.find((candidate) =>
    sameFields(candidate.fields, fields),
  );

  return index?.unique === true;
}

console.log("W0-01 index manifest passed");
