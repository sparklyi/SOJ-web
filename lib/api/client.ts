import { createHttpAdapter } from "./http-adapter";
import { createMockAdapter } from "./mock-adapter";
import { getApiMode } from "./mode";
import { readBrowserSession, restoreBrowserSession } from "@/lib/auth/session";
import type { ApiClient, ApiMode } from "./types";

type ClientOptions = {
  mode?: ApiMode;
  accessToken?: string;
};

export function createApiClient(options: ClientOptions = {}): ApiClient {
  const mode = options.mode ?? getApiMode();
  // A getter keeps long-lived clients on the current browser login.
  // Explicit tokens and server-side clients keep their existing behavior.
  const accessToken = options.accessToken ?? (typeof window !== "undefined" ? () => readBrowserSession()?.accessToken : undefined);

  return mode === "http" ? createHttpAdapter({ accessToken }) : createMockAdapter({ currentUser: restoreBrowserSession()?.user });
}

export function createBrowserApiClient(options: ClientOptions = {}): ApiClient {
  return createApiClient(options);
}
