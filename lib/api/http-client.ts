import { ApiError, type ApiErrorDetails } from "./errors";
import type { BackendError, Envelope } from "./backend-types";
import { expireBrowserSession, readBrowserSession } from "@/lib/auth/session";
import type { TestcaseFinding } from "./types";

type QueryValue = string | number | boolean | null | undefined;

export type RequestOptions = Omit<RequestInit, "cache"> & {
  accessToken?: string | (() => string | undefined);
  query?: Record<string, QueryValue | QueryValue[]>;
};

export function apiBaseUrl() {
  const publicBaseUrl = process.env.NEXT_PUBLIC_SOJ_API_BASE_URL;

  if (typeof window === "undefined") {
    if (publicBaseUrl?.startsWith("/")) {
      return process.env.SOJ_API_INTERNAL_BASE_URL ?? "http://localhost:8080";
    }
    return publicBaseUrl ?? process.env.SOJ_API_INTERNAL_BASE_URL ?? "http://localhost:8080";
  }

  if (process.env.NODE_ENV === "test") {
    return publicBaseUrl ?? "http://localhost:8080";
  }

  return publicBaseUrl ?? "/soj-api";
}

export function buildQuery(params: Record<string, QueryValue | QueryValue[]> = {}) {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      if (item === null || typeof item === "undefined") continue;
      search.append(key, String(item));
    }
  }

  const query = search.toString();
  return query ? `?${query}` : "";
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { accessToken: token, headers, query, ...init } = options;
  const accessToken = typeof token === "function" ? token() : token;
  const managed = typeof token === "function" && accessToken;
  if (managed) {
    const current = readBrowserSession();
    if (current?.accessToken === managed && Date.parse(current.expiresAt) <= Date.now()) {
      expireBrowserSession(managed);
      throw new ApiError("Sign in again to continue.", "auth.expired", 401);
    }
  }
  const requestHeaders: Record<string, string> = {};
  new Headers(headers).forEach((value, key) => {
    requestHeaders[key] = value;
  });
  if (accessToken) requestHeaders.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(`${apiBaseUrl()}${appendQuery(path, query)}`, {
    ...init,
    cache: "no-store",
    ...(Object.keys(requestHeaders).length > 0 ? { headers: requestHeaders } : {}),
  });

  // Never replay a mutation. A late rejection belongs only to the JWT sent.
  if (response.status === 401 && managed) expireBrowserSession(managed);
  const envelope = await parseEnvelope<T>(response);

  if (!response.ok || envelope.error) {
    throw apiErrorFromBackend(envelope.error, response.status);
  }

  if (!Object.prototype.hasOwnProperty.call(envelope, "data")) {
    throw new ApiError("HTTP API response did not include data.", "api.invalid_response", response.status);
  }

  return envelope.data as T;
}

async function parseEnvelope<T>(response: Response): Promise<Envelope<T>> {
  const body = await response.text();
  if (body.length === 0) {
    if (response.ok && (response.status === 202 || response.status === 204)) {
      return { data: undefined as T };
    }

    throw new ApiError("HTTP API response was empty.", "api.invalid_response", response.status);
  }

  try {
    return JSON.parse(body) as Envelope<T>;
  } catch {
    throw new ApiError("HTTP API response was not valid JSON.", "api.invalid_response", response.status);
  }
}

function apiErrorFromBackend(error: BackendError | null | undefined, status: number) {
  return new ApiError(error?.message ?? "HTTP API request failed.", error?.code ?? "api.request_failed", status, parseErrorDetails(error?.details));
}

function parseErrorDetails(details: unknown): ApiErrorDetails | undefined {
  if (!details || typeof details !== "object") return undefined;
  const findings = (details as { findings?: unknown }).findings;
  if (!Array.isArray(findings)) return undefined;
  return { findings: findings.filter(isTestcaseFinding) };
}

function isTestcaseFinding(value: unknown): value is TestcaseFinding {
  if (!value || typeof value !== "object") return false;
  const finding = value as { code?: unknown; message?: unknown };
  return typeof finding.code === "string" && typeof finding.message === "string";
}

function appendQuery(path: string, query?: Record<string, QueryValue | QueryValue[]>) {
  const serialized = buildQuery(query);
  if (!serialized) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${serialized.slice(1)}`;
}
