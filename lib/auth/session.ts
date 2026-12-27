import type { CurrentUser } from "@/lib/api/types";
import { isPermission, isRole } from "./permissions";

export type AuthSession = {
  accessToken: string;
  user: CurrentUser;
  expiresAt: string;
};

export type SessionStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export const sessionKey = "soj.session";
export const sessionChangeEvent = "soj:session-change";

export function restoreSession(store: SessionStore, now: Date = new Date()) {
  const session = readSession(store);
  if (session && Date.parse(session.expiresAt) <= now.getTime()) {
    clearSession(store, "expired");
    return null;
  }
  return session;
}

export function expireBrowserSession(accessToken: string) {
  if (readBrowserSession()?.accessToken === accessToken) clearSession(window.localStorage, "expired");
}

export function readSession(store: SessionStore) {
  const value = store.getItem(sessionKey);
  if (!value) return null;

  try {
    const session: unknown = JSON.parse(value);
    if (!isAuthSession(session)) {
      clearSession(store);
      return null;
    }
    return session;
  } catch {
    clearSession(store);
    return null;
  }
}

export function readBrowserSession() {
  return fromBrowser(readSession);
}

export function restoreBrowserSession() {
  return fromBrowser(restoreSession);
}

function fromBrowser(read: typeof readSession) {
  if (typeof window === "undefined") return null;
  try {
    return read(window.localStorage);
  } catch {
    return null;
  }
}

export function saveSession(store: SessionStore, session: AuthSession) {
  store.setItem(sessionKey, JSON.stringify(session));
  notifyBrowserSessionChange(store);
}

export function clearSession(store: SessionStore, reason?: "expired") {
  store.removeItem(sessionKey);
  notifyBrowserSessionChange(store, reason);
}

export function createMockSession(user: CurrentUser, now: Date = new Date()): AuthSession {
  return {
    accessToken: `mock-access-${user.id}-${now.getTime()}`,
    user,
    expiresAt: new Date(now.getTime() + 1000 * 60 * 60 * 12).toISOString(),
  };
}

export function createMemorySessionStore(initial?: AuthSession): SessionStore {
  const values = new Map<string, string>();
  if (initial) values.set(sessionKey, JSON.stringify(initial));

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

function isAuthSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== "object") return false;

  const session = value as Partial<AuthSession>;
  return (
    typeof session.accessToken === "string" &&
    session.accessToken.length > 0 &&
    isCurrentUser(session.user) &&
    typeof session.expiresAt === "string" &&
    Number.isFinite(Date.parse(session.expiresAt))
  );
}

function isCurrentUser(value: unknown): value is CurrentUser {
  if (!value || typeof value !== "object") return false;

  const user = value as Partial<CurrentUser>;
  return (
    typeof user.id === "number" &&
    Number.isFinite(user.id) &&
    user.id > 0 &&
    typeof user.handle === "string" &&
    user.handle.length > 0 &&
    typeof user.displayName === "string" &&
    user.displayName.length > 0 &&
    Array.isArray(user.roles) &&
    user.roles.every(isRole) &&
    Array.isArray(user.permissions) &&
    user.permissions.every(isPermission)
  );
}

function notifyBrowserSessionChange(store: SessionStore, reason?: "expired") {
  if (typeof window === "undefined") return;

  try {
    if (store === window.localStorage) {
      window.dispatchEvent(new CustomEvent(sessionChangeEvent, { detail: reason }));
    }
  } catch {
    // Storage access can be unavailable in privacy-restricted browser contexts.
  }
}
