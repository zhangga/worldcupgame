import { CocosPlatformAdapter } from "./CocosPlatformAdapter";
import type { PlatformAdapter } from "./PlatformAdapter";

export function createPlatformAdapter(): PlatformAdapter {
  return new CocosPlatformAdapter();
}
