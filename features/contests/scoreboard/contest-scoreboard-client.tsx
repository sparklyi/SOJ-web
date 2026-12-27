"use client";

import { useAuthedData } from "@/components/auth/use-authed-data";
import { createBrowserApiClient } from "@/lib/api/client";
import { getContest, getContestScoreboard } from "@/features/contests/api";
import { ContestSubpageState } from "@/features/contests/contest-subpage-state";
import { ContestScoreboardPage } from "@/features/contests/scoreboard/contest-scoreboard-page";

/**
 * 排行榜（客户端取数）。
 *
 * 比赛内容已全部要求登录：会话与登录墙由上游 `SessionGate` 负责，
 * 这里只在已登录的前提下带 token 取数。
 */
export function ContestScoreboardClient({ contestId, initialId }: { contestId: number; initialId?: string }) {
  const state = useAuthedData(
    () =>
      Promise.all([
        getContest(contestId, createBrowserApiClient()),
        getContestScoreboard(contestId, createBrowserApiClient()),
      ]),
    {
      intervalMs: 30_000,
      while: ([contest, board]) => board.view !== "final" && (contest.status === "running" || contest.status === "frozen"),
    },
  );

  return (
    <>
      <ContestSubpageState state={state} />
      {state.status === "ready" ? (
        <ContestScoreboardPage key={contestId} initialId={initialId} contest={state.data[0]} scoreboard={state.data[1]} />
      ) : null}
    </>
  );
}
