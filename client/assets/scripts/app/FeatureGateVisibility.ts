import {
  CLIENT_FEATURE_ENTRY_NODE_NAMES,
  CLIENT_FEATURE_FLAG_KEYS,
  getClosedFeatureEntryNodeNames,
} from "../services/api/ApiClient";
import type { ConfigGetClientResponse } from "../services/api/ApiTypes";

export type ClientFeatureEntryVisibility = Record<string, boolean>;

export function getManagedFeatureEntryNodeNames(): string[] {
  const nodeNames = new Set<string>();

  CLIENT_FEATURE_FLAG_KEYS.forEach((key) => {
    CLIENT_FEATURE_ENTRY_NODE_NAMES[key].forEach((name) => {
      nodeNames.add(name);
    });
  });

  return [...nodeNames];
}

export function getClientFeatureEntryVisibility(
  config: ConfigGetClientResponse | undefined | null,
): ClientFeatureEntryVisibility {
  const closedNodeNames = new Set(getClosedFeatureEntryNodeNames(config));
  const visibility: ClientFeatureEntryVisibility = {};

  getManagedFeatureEntryNodeNames().forEach((name) => {
    visibility[name] = !closedNodeNames.has(name);
  });

  return visibility;
}

export function isClientFeatureEntryVisible(
  config: ConfigGetClientResponse | undefined | null,
  nodeName: string,
): boolean {
  return getClientFeatureEntryVisibility(config)[nodeName] ?? true;
}
