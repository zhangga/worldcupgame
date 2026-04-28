import type { ApiClient } from "./ApiClient";
import { CloudBaseApiClient } from "./CloudBaseApiClient";
import { MockApiClient } from "./MockApiClient";

export interface ApiClientOptions {
  useMock: boolean;
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  if (options.useMock) {
    return new MockApiClient();
  }

  return new CloudBaseApiClient();
}
