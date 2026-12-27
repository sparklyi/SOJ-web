import { notFound } from "next/navigation";
import { SessionGate } from "@/components/auth/session-gate";
import { PageShell } from "@/components/layout/page-shell";
import { ContestScoreboardClient } from "@/features/contests/scoreboard/contest-scoreboard-client";

/**
 * 排行榜页。
 *
 * 比赛内容已全部要求登录：`SessionGate` 在会话落定前不渲染内容
 * （匿名 → 登录墙），取数由客户端带 token 完成，见 `ContestScoreboardClient`。
 */
export default async function ContestScoreboardRoute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ player?: string | string[] }>;
}) {
  const [{ id }, { player }] = await Promise.all([params, searchParams]);
  const contestId = Number(id);

  if (!Number.isInteger(contestId)) {
    notFound();
  }

  return (
    <PageShell>
      <SessionGate>
        <ContestScoreboardClient contestId={contestId} initialId={typeof player === "string" ? player : undefined} />
      </SessionGate>
    </PageShell>
  );
}
