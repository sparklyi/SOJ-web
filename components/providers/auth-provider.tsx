"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createBrowserApiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { Permission } from "@/lib/auth/permissions";
import type { CurrentUser } from "@/lib/api/types";
import { clearSession, expireBrowserSession, readBrowserSession, sessionChangeEvent, sessionKey, type AuthSession } from "@/lib/auth/session";

type AuthState = {
  status: "loading" | "authenticated" | "anonymous" | "expired";
  user: CurrentUser | null;
  session: AuthSession | null;
  expired?: boolean;
};

type AuthContextValue = AuthState & {
  can: (permission: Permission) => boolean;
  reloadUser: () => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const anonymous: AuthState = { status: "anonymous", user: null, session: null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ ...anonymous, status: "loading" });
  const requestRef = useRef(0);

  const expire = useCallback(() => {
    ++requestRef.current;
    // Keep the already validated view mounted behind the login dialog. Never
    // expose an unverified identity restored from storage on a cold load.
    setState((current) => current.user
      ? { status: "expired", user: current.user, session: null, expired: true }
      : { ...anonymous, expired: true });
  }, []);

  const reloadUser = useCallback(async () => {
    const requestId = ++requestRef.current;
    const candidate = readBrowserSession();
    if (!candidate) {
      setState(anonymous);
      return;
    }
    if (Date.parse(candidate.expiresAt) <= Date.now()) {
      expireBrowserSession(candidate.accessToken);
      return;
    }

    setState((current) => current.user?.id === candidate.user.id ? current : { ...anonymous, status: "loading" });
    try {
      const user = await createBrowserApiClient().auth.me();
      if (requestId !== requestRef.current || readBrowserSession()?.accessToken !== candidate.accessToken) return;
      if (!user || user.id !== candidate.user.id || Date.parse(candidate.expiresAt) <= Date.now()) {
        expireBrowserSession(candidate.accessToken);
        return;
      }
      setState({ status: "authenticated", user, session: { ...candidate, user } });
    } catch (error) {
      if (requestId !== requestRef.current) return;
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        expireBrowserSession(candidate.accessToken);
      } else {
        setState((current) => current.user ? current : anonymous);
      }
    }
  }, []);

  const logout = useCallback(() => clearSession(window.localStorage), []);
  const can = useCallback((permission: Permission) => state.user?.permissions.includes(permission) ?? false, [state.user]);

  useEffect(() => {
    const session = state.session;
    if (!session) return;
    let timer: number;
    function schedule() {
      if (!session) return;
      const remaining = Date.parse(session.expiresAt) - Date.now();
      if (remaining <= 0) expireBrowserSession(session.accessToken);
      else timer = window.setTimeout(schedule, Math.min(remaining, 2_147_483_647));
    }
    schedule();
    return () => window.clearTimeout(timer);
  }, [state.session]);

  useEffect(() => {
    const requests = requestRef;
    function handleChange(event: Event) {
      if (event instanceof CustomEvent && event.detail === "expired") expire();
      else void reloadUser();
    }
    function handleStorage(event: StorageEvent) {
      if (event.storageArea !== window.localStorage || (event.key !== sessionKey && event.key !== null)) return;
      if (event.key === sessionKey && !event.newValue && event.oldValue) {
        try {
          if (Date.parse(JSON.parse(event.oldValue).expiresAt) <= Date.now()) {
            expire();
            return;
          }
        } catch { /* Malformed entries are ignored. */ }
      }
      void reloadUser();
    }

    window.addEventListener(sessionChangeEvent, handleChange);
    window.addEventListener("storage", handleStorage);
    let active = true;
    queueMicrotask(() => { if (active) void reloadUser(); });
    return () => {
      active = false;
      ++requests.current;
      window.removeEventListener(sessionChangeEvent, handleChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [expire, reloadUser]);

  return <AuthContext.Provider value={{ ...state, can, reloadUser, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
