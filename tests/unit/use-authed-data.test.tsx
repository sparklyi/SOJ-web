import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { ApiError } from "@/lib/api/errors";

const auth = vi.hoisted(() => ({ status: "authenticated" }));
vi.mock("@/components/providers/auth-provider", () => ({ useAuth: () => auth }));

const policy = { intervalMs: 1000, while: (value: string) => value !== "finished" };

async function tick(ms = 0) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}

describe("live view refresh", () => {
  beforeEach(() => {
    auth.status = "authenticated";
    vi.useFakeTimers();
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("does not overlap slow requests and stops after a terminal state", async () => {
    let resolve!: (value: string) => void;
    const response = new Promise<string>((done) => { resolve = done; });
    const load = vi.fn().mockResolvedValueOnce("running").mockReturnValueOnce(response);
    const { result } = renderHook(() => useAuthedData(load, policy));
    await tick();
    expect(result.current).toEqual({ status: "ready", data: "running" });
    await tick(7000);
    expect(load).toHaveBeenCalledTimes(2);
    resolve("finished");
    await tick(6000);
    expect(result.current).toEqual({ status: "ready", data: "finished" });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("holds the last known data through a network failure and clears the warning on recovery", async () => {
    const load = vi.fn().mockResolvedValueOnce("early")
      .mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("late");
    const { result } = renderHook(() => useAuthedData(load, policy));
    await tick();
    await tick(1000);
    expect(result.current).toEqual({ status: "ready", stale: true, data: "early" });
    await tick(1000);
    expect(result.current).toEqual({ status: "ready", data: "late" });
  });

  it("pauses while hidden, refreshes on return and cleans up the listener", async () => {
    const hidden = vi.spyOn(document, "hidden", "get");
    const load = vi.fn().mockResolvedValue("running");
    const { unmount } = renderHook(() => useAuthedData(load, policy));
    await tick();
    hidden.mockReturnValue(true);
    await tick(60000);
    expect(load).toHaveBeenCalledTimes(1);
    hidden.mockReturnValue(false);
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(load).toHaveBeenCalledTimes(2);
    hidden.mockReturnValue(true);
    await tick(3000);
    unmount();
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    await tick(3000);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("waits for a fresh session before retrying an interrupted initial read", async () => {
    const load = vi.fn().mockRejectedValueOnce(new ApiError("expired", "auth.unauthorized", 401))
      .mockResolvedValueOnce("ready");
    const { result, rerender } = renderHook(() => useAuthedData(load));
    await tick();
    auth.status = "expired";
    rerender();
    await tick(5000);
    expect(load).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("loading");
    auth.status = "authenticated";
    rerender();
    await tick();
    expect(result.current).toEqual({ status: "ready", data: "ready" });
    auth.status = "expired";
    rerender();
    auth.status = "authenticated";
    rerender();
    await tick();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it.each([[403, "error"], [404, "notFound"]] as const)(
    "drops stale reads and stops refreshing after HTTP %d",
    async (status, expected) => {
      const load = vi.fn().mockResolvedValueOnce("running")
        .mockRejectedValueOnce(new ApiError("unavailable", "unavailable", status));
      const { result } = renderHook(() => useAuthedData(load, policy));
      await tick();
      await tick(7000);
      expect(result.current.status).toBe(expected);
      expect(result.current).not.toHaveProperty("data");
      expect(load).toHaveBeenCalledTimes(2);
    },
  );
});
