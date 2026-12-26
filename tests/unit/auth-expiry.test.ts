import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import { request } from "@/lib/api/http-client";
import { clearSession, createMockSession, readBrowserSession, saveSession, sessionKey } from "@/lib/auth/session";
import { mockUser } from "@/lib/mock/fixtures";

beforeEach(() => window.localStorage.clear());
afterEach(() => { window.localStorage.clear(); vi.unstubAllGlobals(); });

const ok = (data: unknown) => Response.json({ data, error: null });
const denied = (status = 401) => Response.json({ data: null, error: { code: "auth.unauthorized", message: "Unauthorized" } }, { status });
const browserToken = () => readBrowserSession()?.accessToken;

function session(expired = false) {
  const saved = createMockSession(mockUser);
  if (expired) saved.expiresAt = new Date(Date.now() - 1000).toISOString();
  saveSession(window.localStorage, saved);
  return saved;
}

describe("stateless browser authentication", () => {
  it("rejects an expired token before sending it", async () => {
    session(true);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(createApiClient({ mode: "http" }).auth.me()).resolves.toBeNull();
    expect(window.localStorage.getItem(sessionKey)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads the latest login for long-lived clients", async () => {
    const saved = session();
    const client = createApiClient({ mode: "http" });
    const fetchMock = vi.fn(async () => ok({ items: [], total: 0 }));
    vi.stubGlobal("fetch", fetchMock);
    await client.languages.list();
    saveSession(window.localStorage, { ...saved, accessToken: "next" });
    await client.languages.list();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ headers: { Authorization: "Bearer next" } }));
  });

  it("clears the rejected token once across simultaneous requests", async () => {
    session();
    const fetchMock = vi.fn(async () => denied());
    vi.stubGlobal("fetch", fetchMock);
    const remove = vi.spyOn(Storage.prototype, "removeItem");
    try {
      const requests = ["/a", "/b"].map((path) => request(path, { accessToken: browserToken }));
      const results = await Promise.allSettled(requests);
      expect(results.every((r) => r.status === "rejected")).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(remove).toHaveBeenCalledTimes(1);
      expect(readBrowserSession()).toBeNull();
    } finally {
      remove.mockRestore();
    }
  });

  it("never replays a rejected POST", async () => {
    session();
    const fetchMock = vi.fn(async () => denied());
    vi.stubGlobal("fetch", fetchMock);
    await expect(request("/api/v1/submissions", { accessToken: browserToken, method: "POST", body: "{}" })).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readBrowserSession()).toBeNull();
  });

  it.each(["logout", "same account", "different account"])("ignores late rejections after %s", async (change) => {
    const saved = session();
    vi.stubGlobal("fetch", vi.fn(async () => {
      if (change === "logout") clearSession(window.localStorage);
      else saveSession(window.localStorage, { ...saved, user: { ...mockUser, id: change === "same account" ? mockUser.id : 999 }, accessToken: "next" });
      return denied();
    }));
    await expect(request("/a", { accessToken: browserToken })).rejects.toMatchObject({ status: 401 });
    expect(readBrowserSession()?.accessToken ?? null).toBe(change === "logout" ? null : "next");
  });

  it.each([403, 429, 503])("keeps credentials when a request returns %i", async (status) => {
    const saved = session();
    vi.stubGlobal("fetch", vi.fn(async () => denied(status)));
    await expect(request("/a", { accessToken: browserToken })).rejects.toMatchObject({ status });
    expect(readBrowserSession()).toEqual(saved);
  });

  it("keeps credentials when offline", async () => {
    const saved = session();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    await expect(request("/a", { accessToken: browserToken })).rejects.toThrow("offline");
    expect(readBrowserSession()).toEqual(saved);
  });

  it("leaves login attempts and explicit tokens independent of browser state", async () => {
    const saved = session();
    vi.stubGlobal("fetch", vi.fn(async () => denied()));
    await expect(request("/a", { accessToken: "explicit" })).rejects.toMatchObject({ status: 401 });
    await expect(request("/api/v1/auth/login", { method: "POST" })).rejects.toMatchObject({ status: 401 });
    expect(readBrowserSession()).toEqual(saved);
  });

  it("clears a rejected JWT even when the 401 has no JSON body", async () => {
    session();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 401 })));
    await expect(request("/a", { accessToken: browserToken })).rejects.toMatchObject({ status: 401 });
    expect(readBrowserSession()).toBeNull();
  });
});
