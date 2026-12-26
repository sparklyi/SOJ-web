"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api/errors";

export type AuthedData<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "notFound" }
  | { status: "error"; code?: string; message: string; retry: () => void };

/** Only retry an interrupted initial read after login. A ready view owns its
 * edits and stays mounted across expiry. Mutations are never retried here. */
export function useAuthedData<T>(load: () => Promise<T>): AuthedData<T> {
  const [state, setState] = useState<AuthedData<T>>({ status: "loading" });

  const { status } = useAuth();
  const read = useEffectEvent(load);
  const loading = state.status === "loading" && status === "authenticated";

  useEffect(() => {
    if (!loading) return;
    let alive = true;
    // A development Strict Mode remount can dispose this effect immediately.
    // Start only the active read, including the first page of a cursor chain.
    queueMicrotask(async () => {
      if (!alive) return;
      try {
        const data = await read();
        if (alive) setState({ status: "ready", data });
      } catch (error) {
        if (!alive || (error instanceof ApiError && error.status === 401)) return;
        if (error instanceof ApiError && error.code === "not_found") {
          setState({ status: "notFound" });
          return;
        }
        setState({
          status: "error",
          code: error instanceof ApiError ? error.code : undefined,
          retry: () => setState({ status: "loading" }),
          message: error instanceof Error ? error.message : String(error),
        });
      }
    });

    return () => {
      alive = false;
    };
  }, [loading]);

  return state;
}
