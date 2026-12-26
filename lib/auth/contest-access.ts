"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { createBrowserApiClient } from "@/lib/api/client";
import type { ContestSummary } from "@/lib/api/types";
import { contestCapabilities } from "@/lib/domain/contest";

type Lookup = { contestId: number; userId: number; contest: ContestSummary | null };
type Access = "checking" | "granted" | "denied";

/** Detail already has scoped grants. Direct links to management routes load them once. */
export function useContestAccess(contestId: number, initial?: ContestSummary) {
  const { status, user, can } = useAuth();
  const [lookup, setLookup] = useState<Lookup | null>(null);

  useEffect(() => {
    if (initial || !user || status !== "authenticated") return;
    let active = true;
    const resolve = (contest: ContestSummary | null) => {
      if (active) setLookup({ contestId, userId: user.id, contest });
    };
    createBrowserApiClient().contests.get(contestId).then(resolve, () => resolve(null));
    return () => { active = false; };
  }, [contestId, initial, status, user]);

  const contest = initial ?? (lookup?.contestId === contestId && lookup.userId === user?.id ? lookup.contest : undefined);
  const capabilities = contest ? contestCapabilities(contest, user) : undefined;
  function access(granted?: boolean): Access {
    if (status === "loading") return "checking";
    if (!user) return "denied";
    if (can("contest.manage_all") || granted) return "granted";
    return contest === undefined ? "checking" : "denied";
  }

  return { manage: access(capabilities?.manage), judge: access(capabilities?.judge), ended: contest?.status === "ended" };
}
