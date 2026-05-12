const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  ok,
  toIso,
} = require("../match/mock-store");

const COLLECTION_REMOTE_CONFIGS = "remoteConfigs";
const FEATURE_FLAG_KEYS = [
  "payment",
  "pass",
  "ad",
  "poster",
  "groupShare",
  "leaderboard",
];
const FEATURE_OWNERS = {
  payment: "合规/支付负责人",
  pass: "商业化负责人",
  ad: "商业化负责人",
  poster: "社交传播负责人",
  groupShare: "社交传播负责人",
  leaderboard: "社交传播负责人",
};
const DEFAULT_ENVIRONMENT_FLAGS = {
  dev: {
    payment: false,
    pass: false,
    ad: true,
    poster: true,
    groupShare: true,
    leaderboard: true,
  },
  staging: {
    payment: false,
    pass: false,
    ad: true,
    poster: true,
    groupShare: true,
    leaderboard: true,
  },
  review: {
    payment: false,
    pass: false,
    ad: false,
    poster: true,
    groupShare: false,
    leaderboard: false,
  },
  gray: {
    payment: false,
    pass: false,
    ad: true,
    poster: true,
    groupShare: true,
    leaderboard: true,
  },
  production: {
    payment: false,
    pass: false,
    ad: true,
    poster: true,
    groupShare: true,
    leaderboard: true,
  },
};

async function main(event = {}, context = {}) {
  const action = getAction(event);

  if (!action || action === "get" || action === "getClientConfig") {
    return getClientConfig(event, context);
  }

  return fail(
    "REQUEST_INVALID",
    `Unsupported config action: ${action || "empty"}`,
    context,
  );
}

async function getClientConfig(event, context) {
  const payload = getPayload(event);
  const environment = normalizeEnvironment(
    payload.environment ||
      payload.configEnvironment ||
      payload.env ||
      payload.channel ||
      process.env.M13_CONFIG_ENV ||
      process.env.CONFIG_ENV ||
      process.env.NODE_ENV,
  );
  const nowIso = toIso(getServerNow(event));
  const defaultConfig = makeDefaultClientConfig(environment, nowIso);
  const remoteDocument = await findRemoteConfigDocument(
    event,
    context,
    environment,
  );

  return ok(mergeClientConfig(defaultConfig, remoteDocument, nowIso), context);
}

async function findRemoteConfigDocument(event, context, environment) {
  const payload = getPayload(event);

  if (payload.__mockConfigDocument) {
    return payload.__mockConfigDocument;
  }

  if (
    payload.__mockConfigDocuments &&
    typeof payload.__mockConfigDocuments === "object"
  ) {
    return (
      payload.__mockConfigDocuments[environment] ||
      payload.__mockConfigDocuments[`client:${environment}`] ||
      null
    );
  }

  const db = context?.__cloudbaseDb || createCloudBaseDatabaseIfAvailable();

  if (!db) {
    return null;
  }

  const byId = await getOneConfigDocument(db, {
    id: `client:${environment}`,
  });

  if (byId) {
    return byId;
  }

  return getOneConfigDocument(db, {
    environment,
  });
}

async function getOneConfigDocument(db, query) {
  const response = await db
    .collection(COLLECTION_REMOTE_CONFIGS)
    .where(query)
    .limit(1)
    .get();

  return response.data?.[0] || null;
}

function makeDefaultClientConfig(environment, nowIso) {
  return {
    environment,
    version: `default-${environment}-20260512`,
    featureFlags: makeFeatureFlags(
      DEFAULT_ENVIRONMENT_FLAGS[environment] || DEFAULT_ENVIRONMENT_FLAGS.dev,
      nowIso,
    ),
    maintenance: {
      enabled: false,
    },
    fetchedAt: nowIso,
  };
}

function mergeClientConfig(defaultConfig, remoteDocument, nowIso) {
  if (!remoteDocument || typeof remoteDocument !== "object") {
    return defaultConfig;
  }

  return {
    environment: normalizeEnvironment(
      remoteDocument.environment || defaultConfig.environment,
    ),
    version:
      typeof remoteDocument.version === "string" && remoteDocument.version.trim()
        ? remoteDocument.version.trim()
        : defaultConfig.version,
    featureFlags: mergeFeatureFlags(
      defaultConfig.featureFlags,
      remoteDocument.featureFlags,
      nowIso,
    ),
    maintenance: normalizeMaintenanceConfig(remoteDocument.maintenance),
    fetchedAt: nowIso,
  };
}

function makeFeatureFlags(enabledByKey, nowIso) {
  const flags = {};

  for (const key of FEATURE_FLAG_KEYS) {
    flags[key] = {
      enabled: enabledByKey[key] === true,
      owner: FEATURE_OWNERS[key],
      updatedAt: nowIso,
    };
  }

  return flags;
}

function mergeFeatureFlags(defaultFlags, remoteFlags, nowIso) {
  const flags = {};

  for (const key of FEATURE_FLAG_KEYS) {
    const remoteGate = remoteFlags?.[key];
    const defaultGate = defaultFlags[key];
    const enabled =
      typeof remoteGate?.enabled === "boolean"
        ? remoteGate.enabled
        : defaultGate.enabled;

    flags[key] = {
      enabled,
      owner:
        typeof remoteGate?.owner === "string" && remoteGate.owner.trim()
          ? remoteGate.owner.trim()
          : defaultGate.owner || FEATURE_OWNERS[key],
      ...(remoteGate?.reason ? { reason: String(remoteGate.reason) } : {}),
      updatedAt:
        typeof remoteGate?.updatedAt === "string" && remoteGate.updatedAt.trim()
          ? remoteGate.updatedAt.trim()
          : nowIso,
    };
  }

  return flags;
}

function normalizeMaintenanceConfig(input) {
  if (!input || typeof input !== "object") {
    return {
      enabled: false,
    };
  }

  return {
    enabled: input.enabled === true,
    ...(input.message ? { message: String(input.message) } : {}),
  };
}

function normalizeEnvironment(value) {
  const normalized = String(value || "").trim().toLowerCase();

  if (normalized === "prod" || normalized === "production") {
    return "production";
  }

  if (normalized === "gray" || normalized === "grayscale") {
    return "gray";
  }

  if (normalized === "audit" || normalized === "review") {
    return "review";
  }

  if (normalized === "staging" || normalized === "stage") {
    return "staging";
  }

  return "dev";
}

function createCloudBaseDatabaseIfAvailable() {
  try {
    return createCloudBaseDatabase();
  } catch (error) {
    return null;
  }
}

function createCloudBaseDatabase() {
  const cloud = loadCloudBaseSdk();

  if (cloud.__sdkName === "wx-server-sdk") {
    cloud.init({
      env: process.env.TCB_ENV || cloud.DYNAMIC_CURRENT_ENV,
    });
    return cloud.database();
  }

  const app = cloud.init({
    env:
      process.env.TCB_ENV ||
      process.env.CLOUDBASE_ENV ||
      cloud.SYMBOL_CURRENT_ENV,
  });

  return app.database();
}

function loadCloudBaseSdk() {
  try {
    return require("@cloudbase/node-sdk");
  } catch (cloudbaseError) {
    const wxCloud = require("wx-server-sdk");
    wxCloud.__sdkName = "wx-server-sdk";
    return wxCloud;
  }
}

module.exports = {
  main,
  _internals: {
    DEFAULT_ENVIRONMENT_FLAGS,
    FEATURE_FLAG_KEYS,
    FEATURE_OWNERS,
    mergeClientConfig,
    normalizeEnvironment,
  },
};
