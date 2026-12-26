"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { createBrowserApiClient } from "@/lib/api/client";
import { getContest } from "@/features/contests/api";
import { ContestSubpageState } from "@/features/contests/contest-subpage-state";
import { ContestWorkspacePage } from "@/features/contests/workspace/contest-workspace-page";

/**
 * 比赛答题页（客户端取数）。
 *
 * 比赛内容已全部要求登录：会话与登录墙由上游 `SessionGate` 负责，
 * 这里只在已登录的前提下带 token 取数；「比赛或题目不存在」由共用状态组件渲染。
 */
export function ContestWorkspaceClient({ contestId, problemId }: { contestId: number; problemId: number }) {
  const { user } = useAuth();
  const state = useAuthedData(() => {
    const client = createBrowserApiClient();
    return Promise.all([getContest(contestId, client, user), client.problems.get(problemId, contestId)]);
  });

  return (
    <>
      <ContestSubpageState state={state} />
      {state.status === "ready" ? <ContestWorkspacePage contest={state.data[0]} problem={state.data[1]} /> : null}
    </>
  );
}
