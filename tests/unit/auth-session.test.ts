import { describe, expect, it } from "vitest";
import { permissionsForRoles } from "@/lib/mock/role-permissions";
import { clearSession, createMemorySessionStore, createMockSession, restoreSession, saveSession } from "@/lib/auth/session";
import { mockUser } from "@/lib/mock/fixtures";

describe("auth session boundary", () => {
  it("restores a saved session", () => {
    const now = new Date("2026-07-07T10:00:00Z");
    const session = createMockSession(mockUser, now);
    const store = createMemorySessionStore();

    saveSession(store, session);

    expect(restoreSession(store, now)).toMatchObject({
      accessToken: expect.stringContaining("mock-access-"),
      user: { handle: "lin-chen" },
      expiresAt: "2026-07-07T22:00:00.000Z",
    });
  });

  it("returns anonymous state when no session exists", () => {
    expect(restoreSession(createMemorySessionStore())).toBeNull();
  });

  it("removes expired credentials", () => {
    const now = new Date("2026-07-07T10:00:00Z");
    const session = createMockSession(mockUser, new Date("2026-07-06T10:00:00Z"));
    const store = createMemorySessionStore(session);

    expect(restoreSession(store, now)).toBeNull();
    expect(store.getItem("soj.session")).toBeNull();
  });

  it("clears sessions missing token fields", () => {
    const store = createMemorySessionStore();
    store.setItem(
      "soj.session",
      JSON.stringify({
        token: "legacy-token",
        user: mockUser,
        expiresAt: "2026-07-07T22:00:00.000Z",
      }),
    );

    expect(restoreSession(store, new Date("2026-07-07T10:00:00Z"))).toBeNull();
    expect(store.getItem("soj.session")).toBeNull();
  });

  it("clears sessions with malformed expiry values", () => {
    const store = createMemorySessionStore();
    store.setItem(
      "soj.session",
      JSON.stringify({
        accessToken: "access-token",
        user: mockUser,
        expiresAt: "not-a-date",
      }),
    );

    expect(restoreSession(store, new Date("2026-07-07T10:00:00Z"))).toBeNull();
    expect(store.getItem("soj.session")).toBeNull();
  });

  it("clears session on logout", () => {
    const session = createMockSession(mockUser);
    const store = createMemorySessionStore(session);

    clearSession(store);

    expect(restoreSession(store)).toBeNull();
  });

  it("accepts custom role codes", () => {
    const now = new Date("2026-07-07T10:00:00Z");
    const session = createMockSession(
      {
        ...mockUser,
        roles: ["user", "club_author"],
        permissions: permissionsForRoles("user"),
      },
      now,
    );
    const store = createMemorySessionStore(session);

    expect(restoreSession(store, now)).toMatchObject({
      user: { roles: ["user", "club_author"] },
    });
  });

  it("clears sessions carrying an invalid role code", () => {
    const store = createMemorySessionStore({
      accessToken: "access-token",
      user: { ...mockUser, roles: ["user", "invalid role"] as never },
      expiresAt: "2026-07-07T22:00:00.000Z",
    });

    expect(restoreSession(store, new Date("2026-07-07T10:00:00Z"))).toBeNull();
    expect(store.getItem("soj.session")).toBeNull();
  });
});
