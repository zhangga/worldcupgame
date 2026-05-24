const {
  fail,
  getAction,
  getPayload,
  getServerNow,
  ok,
  toIso,
} = require("../match/mock-store");
const CLIENT_CONFIG_PRESETS = require("./client-config-presets.json");

const COLLECTION_REMOTE_CONFIGS = "remoteConfigs";
const FEATURE_FLAG_KEYS = [
  "payment",
  "pass",
  "ad",
  "poster",
  "groupShare",
  "pk",
  "leaderboard",
  "subscribe",
];
const FORCE_DISABLED_FEATURE_FLAGS = new Set(["payment", "pass"]);
const FEATURE_OWNERS = {
  payment: "合规/支付负责人",
  pass: "商业化负责人",
  ad: "商业化负责人",
  poster: "社交传播负责人",
  groupShare: "社交传播负责人",
  pk: "社交传播负责人",
  leaderboard: "社交传播负责人",
  subscribe: "召回负责人",
};
const DEFAULT_ENVIRONMENT_FLAGS = {
  dev: {
    payment: false,
    pass: false,
    ad: true,
    poster: true,
    groupShare: true,
    pk: true,
    leaderboard: true,
    subscribe: true,
  },
  staging: {
    payment: false,
    pass: false,
    ad: true,
    poster: true,
    groupShare: true,
    pk: true,
    leaderboard: true,
    subscribe: true,
  },
  review: {
    payment: false,
    pass: false,
    ad: false,
    poster: true,
    groupShare: false,
    pk: false,
    leaderboard: false,
    subscribe: false,
  },
  gray: {
    payment: false,
    pass: false,
    ad: true,
    poster: true,
    groupShare: true,
    pk: true,
    leaderboard: true,
    subscribe: true,
  },
  production: {
    payment: false,
    pass: false,
    ad: true,
    poster: true,
    groupShare: true,
    pk: true,
    leaderboard: true,
    subscribe: true,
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
  const presetDocument = getPresetDocument(environment);

  if (presetDocument) {
    return normalizePresetConfigDocument(presetDocument, environment, nowIso);
  }

  return {
    environment,
    version: `default-${environment}-20260512`,
    featureFlags: makeFeatureFlags(
      DEFAULT_ENVIRONMENT_FLAGS[environment] || DEFAULT_ENVIRONMENT_FLAGS.dev,
      nowIso,
    ),
    subscribe: normalizeSubscribeConfig(null),
    maintenance: {
      enabled: false,
    },
    fetchedAt: nowIso,
  };
}

function getPresetDocument(environment) {
  return (
    CLIENT_CONFIG_PRESETS.documents?.[`client:${environment}`] ||
    CLIENT_CONFIG_PRESETS.documents?.[environment] ||
    null
  );
}

function normalizePresetConfigDocument(document, environment, nowIso) {
  return {
    environment,
    version:
      typeof document.version === "string" && document.version.trim()
        ? document.version.trim()
        : `default-${environment}-20260517`,
    featureFlags: makeFeatureFlagsFromDocument(
      document.featureFlags,
      environment,
      nowIso,
    ),
    subscribe: normalizeSubscribeConfig(document.subscribe),
    maintenance: normalizeMaintenanceConfig(document.maintenance),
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
    subscribe: normalizeSubscribeConfig(
      remoteDocument.subscribe || defaultConfig.subscribe,
    ),
    maintenance: normalizeMaintenanceConfig(remoteDocument.maintenance),
    fetchedAt: nowIso,
  };
}

function makeFeatureFlags(enabledByKey, nowIso) {
  const flags = {};

  for (const key of FEATURE_FLAG_KEYS) {
    flags[key] = {
      enabled:
        !FORCE_DISABLED_FEATURE_FLAGS.has(key) && enabledByKey[key] === true,
      owner: FEATURE_OWNERS[key],
      updatedAt: nowIso,
    };
  }

  return flags;
}

function makeFeatureFlagsFromDocument(documentFlags, environment, nowIso) {
  const fallbackFlags =
    DEFAULT_ENVIRONMENT_FLAGS[environment] || DEFAULT_ENVIRONMENT_FLAGS.dev;
  const flags = {};

  for (const key of FEATURE_FLAG_KEYS) {
    const documentGate = documentFlags?.[key];
    const forcedDisabled = FORCE_DISABLED_FEATURE_FLAGS.has(key);
    const enabled = forcedDisabled
      ? false
      : typeof documentGate?.enabled === "boolean"
        ? documentGate.enabled
        : fallbackFlags[key] === true;

    flags[key] = {
      enabled,
      owner:
        typeof documentGate?.owner === "string" && documentGate.owner.trim()
          ? documentGate.owner.trim()
          : FEATURE_OWNERS[key],
      ...(documentGate?.reason ? { reason: String(documentGate.reason) } : {}),
      updatedAt:
        typeof documentGate?.updatedAt === "string" &&
        documentGate.updatedAt.trim()
          ? documentGate.updatedAt.trim()
          : CLIENT_CONFIG_PRESETS.updatedAt || nowIso,
    };
  }

  return flags;
}

function mergeFeatureFlags(defaultFlags, remoteFlags, nowIso) {
  const flags = {};

  for (const key of FEATURE_FLAG_KEYS) {
    const remoteGate = remoteFlags?.[key];
    const defaultGate = defaultFlags[key];
    const forcedDisabled = FORCE_DISABLED_FEATURE_FLAGS.has(key);
    const enabled = forcedDisabled
      ? false
      : typeof remoteGate?.enabled === "boolean"
        ? remoteGate.enabled
        : defaultGate.enabled;

    flags[key] = {
      enabled,
      owner:
        typeof remoteGate?.owner === "string" && remoteGate.owner.trim()
          ? remoteGate.owner.trim()
          : defaultGate.owner || FEATURE_OWNERS[key],
      ...(forcedDisabled && defaultGate.reason
        ? { reason: defaultGate.reason }
        : remoteGate?.reason
          ? { reason: String(remoteGate.reason) }
          : defaultGate.reason
            ? { reason: defaultGate.reason }
            : {}),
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

function normalizeSubscribeConfig(input) {
  const reminder = input?.settlementReminder || {};
  const templateId =
    typeof reminder.templateId === "string" && reminder.templateId.trim()
      ? reminder.templateId.trim()
      : "";
  const rawStatus =
    typeof reminder.templateStatus === "string"
      ? reminder.templateStatus.trim()
      : "";
  const templateStatus =
    templateId && rawStatus === "ready"
      ? "ready"
      : rawStatus === "pending_review"
        ? "pending_review"
        : "missing";

  return {
    settlementReminder: {
      templateStatus,
      ...(templateStatus === "ready" ? { templateId } : {}),
    },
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
    CLIENT_CONFIG_PRESETS,
    DEFAULT_ENVIRONMENT_FLAGS,
    FEATURE_FLAG_KEYS,
    FEATURE_OWNERS,
    FORCE_DISABLED_FEATURE_FLAGS,
    mergeClientConfig,
    normalizeEnvironment,
  },
};
