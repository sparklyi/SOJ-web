"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError, isNotFoundError } from "@/lib/api/errors";

export type AuthedData<T> =
  | { status: "loading" }
  | { status: "ready"; data: T; stale?: boolean }
  | { status: "notFound" }
  | { status: "error"; httpStatus?: number; code?: string; message: string; retry: () => void };

type RefreshPolicy<T> = {
  intervalMs: number;
  while: (data: T) => boolean;
};

// The expiry dialog keeps editors mounted. After sign-in, only resume reads
// interrupted during loading or explicit live views, never a write.
export function useAuthedData<T>(load: () => Promise<T>, refresh?: RefreshPolicy<T>): AuthedData<T> {
  const [state, setState] = useState<AuthedData<T>>({ status: "loading" });
  const { status } = useAuth();
  const read = useEffectEvent(load);
  const delay = useEffectEvent((data: T) => refresh?.while(data) ? refresh.intervalMs : 0);
  const pending = state.status === "loading";
  const live = state.status === "ready" && Boolean(refresh?.while(state.data));
  const active = status === "authenticated" && (pending || live);
  const isLive = useEffectEvent(() => live);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    let timer: number | undefined;
    let interval = 0;

    function whenVisible() {
      if (document.hidden) {
        document.addEventListener("visibilitychange", whenVisible, { once: true });
      } else {
        void update();
      }
    }

    async function update() {
      try {
        const data = await read();
        if (!alive) return;
        interval = delay(data);
        setState({ status: "ready", data });
      } catch (error) {
        if (!alive || (error instanceof ApiError && error.status === 401)) return;
        if (isNotFoundError(error)) {
          setState({ status: "notFound" });
          return;
        }
        if (!interval || (error instanceof ApiError && error.status === 403)) {
          setState({
            status: "error",
            httpStatus: error instanceof ApiError ? error.status : undefined,
            code: error instanceof ApiError ? error.code : undefined,
            retry: () => setState({ status: "loading" }),
            message: error instanceof Error ? error.message : String(error),
          });
          return;
        }
        setState((previous) => previous.status === "ready" ? { ...previous, stale: true } : previous);
      }
      if (interval > 0) timer = window.setTimeout(whenVisible, interval);
    }

    // Discard the first Strict Mode mount before starting a cursor chain.
    queueMicrotask(() => {
      if (!alive) return;
      if (isLive()) whenVisible();
      else void update();
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", whenVisible);
    };
  }, [active]);

  return state;
}
