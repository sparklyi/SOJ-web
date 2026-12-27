"use client";

import NumberFlow from "@number-flow/react";
import { useState } from "react";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { ArrowRight, ChevronRight, History, ListChecks, RefreshCw } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { VerdictBadge } from "@/components/soj/verdict-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { listSubmissions } from "@/features/submissions/api";
import { createBrowserApiClient } from "@/lib/api/client";
import type { JudgeStatus } from "@/lib/api/types";
import { cn } from "@/lib/ui/cn";
import { AccountSurface } from "./account-surface";

const categories = [
  { id: "accepted", color: "text-soj-success" },
  { id: "failed", color: "text-soj-danger" },
  { id: "pending", color: "text-soj-accent" },
  { id: "other", color: "text-soj-faint" },
] as const;

type Category = (typeof categories)[number]["id"];
type HistoryPage = Awaited<ReturnType<typeof listSubmissions>>;

function categoryOf(status: JudgeStatus): Category {
  if (status === "accepted") return "accepted";
  if (status === "queued" || status === "running") return "pending";
  if (status === "frozen" || status === "system_error" || status === "canceled") return "other";
  return "failed";
}

export function AccountOverview() {
  const { user } = useAuth();
  return <AccountSurface page="me">{user && <ProgressSection key={user.id} userId={user.id} />}</AccountSurface>;
}

function ProgressSection({ userId }: { userId: number }) {
  const { t } = useI18n();
  // The public catalog does not include a user's solve history. Scope this
  // request even for judges who can inspect submissions from other users.
  const state = useAuthedData(() => listSubmissions(createBrowserApiClient(), { userId, pageSize: 100 }));
  if (state.status === "loading") return <Skeleton className="h-96" />;
  if (state.status !== "ready")
    return (
      <Panel>
        <EmptyState
          title={t("auth.me.progressFailed")}
          action={
            state.status === "error" && (
              <Button variant="outline" onClick={state.retry}>
                <RefreshCw size={16} />
                {t("common.refresh")}
              </Button>
            )
          }
        />
      </Panel>
    );
  if (!state.data.items.length)
    return (
      <Panel>
        <EmptyState
          icon={ListChecks}
          title={t("auth.me.progressEmptyTitle")}
          description={t("auth.me.progressEmptyDescription")}
          action={
            <LocalizedLink href="/problems" className="text-sm font-medium text-soj-accent hover:underline">
              {t("auth.me.openProblemSet")}
            </LocalizedLink>
          }
        />
      </Panel>
    );
  return <ActivityPanel history={state.data} />;
}

function ActivityPanel({ history: { items, total } }: { history: HistoryPage }) {
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<Category>();
  const [limit, setLimit] = useState(5);
  const groups = categories.map((category) => ({
    ...category,
    count: items.filter((item) => categoryOf(item.status) === category.id).length,
  }));
  const attempted = new Set(items.map((item) => item.problemId)).size;
  const solved = new Set(items.filter((item) => item.status === "accepted").map((item) => item.problemId)).size;
  const matches = filter ? items.filter((item) => categoryOf(item.status) === filter) : items;
  const date = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  function show(next?: Category) {
    setFilter(next === filter ? undefined : next);
    setLimit(5);
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <Panel className="grid min-w-0 grid-cols-1 gap-4 p-4 sm:gap-5 sm:p-6" aria-label={t("auth.me.progress")}>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">{t("auth.me.progress")}</h2>
            {items.length < total && (
              <p className="mt-1.5 text-[13px] text-soj-muted">{t("auth.me.progressScope", { count: items.length, total })}</p>
            )}
          </div>
          <LocalizedLink
            href="/problems"
            className="inline-flex items-center gap-2 text-sm font-medium text-soj-accent hover:underline"
          >
            {t("auth.me.openProblemSet")}
            <ArrowRight size={16} />
          </LocalizedLink>
        </header>
        <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[9rem_minmax(10rem,1fr)_minmax(9rem,.8fr)] sm:gap-6">
          <div className="relative grid aspect-square w-full max-w-36 place-content-center justify-items-center">
            <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90" fill="none" aria-hidden>
              <circle cx={60} cy={60} r={54} strokeWidth={1} stroke="currentColor" className="text-soj-line" />
              {groups.map(({ id, count, color }, index) => {
                if (!count) return null;
                const start = groups.slice(0, index).reduce((sum, group) => sum + group.count, 0);
                const span = (count / items.length) * 100;
                const gap = count === items.length ? 0 : Math.min(0.85, span / 4);
                return (
                  <circle
                    key={id}
                    cx={60}
                    cy={60}
                    r={46}
                    pathLength={100}
                    stroke="currentColor"
                    strokeWidth={filter === id ? 12 : 9}
                    strokeDasharray={`${span - gap} ${100 - span + gap}`}
                    strokeDashoffset={(-start / items.length) * 100}
                    onClick={() => show(id)}
                    className={cn("cursor-pointer transition-[stroke-width,opacity] hover:stroke-[12] hover:opacity-100", color, filter && filter !== id && "opacity-20")}
                  />
                );
              })}
            </svg>
            <NumberFlow
              className="font-display text-3xl font-semibold tabular-nums"
              locales={locale}
              value={matches.length}
            />
            <span className="text-xs text-soj-muted">{t(filter ? `auth.me.${filter}` : "auth.me.submissions")}</span>
          </div>
          <div role="group" aria-label={t("submissions.list.verdict")} className="grid gap-0.5">
            {groups.map(({ id, color, count }) => (
              <Button
                key={id}
                type="button"
                variant="ghost"
                size="sm"
                disabled={!count}
                aria-pressed={filter === id}
                onClick={() => show(id)}
                className="justify-start gap-1.5 max-sm:px-1 sm:gap-3 aria-pressed:bg-soj-surface aria-pressed:text-soj-text"
              >
                <span aria-hidden className={cn("size-2 rounded-full bg-current", color)} />
                {t(`auth.me.${id}`)}
                <span className="ml-auto font-mono font-semibold text-soj-text">{count}</span>
              </Button>
            ))}
          </div>
          <dl className="col-span-2 grid grid-cols-2 gap-3 border-soj-line max-sm:border-t max-sm:pt-4 sm:col-span-1 sm:grid-cols-1 sm:border-l sm:pl-6">
            {(
              [
                ["auth.me.totalAttempted", attempted],
                ["auth.me.totalSolved", solved],
              ] as const
            ).map(([key, value]) => (
              <div key={key}>
                <dt className="text-[13px] text-soj-muted">{t(key)}</dt>
                <dd className="mt-0.5 font-display text-2xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Panel>
      <Panel variant="flush" aria-label={t("auth.me.latest")}>
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-soj-line px-4 py-3 sm:px-6">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold">
            <History size={18} className="text-soj-accent" />
            {t("auth.me.latest")}
          </h2>
          {filter && (
            <Button variant="link" size="sm" onClick={() => show()}>
              {t("auth.me.reset")}
            </Button>
          )}
        </header>
        <ul className="divide-y divide-soj-line">
          {matches.slice(0, limit).map((item) => (
            <li key={item.id}>
              <LocalizedLink
                href={`/submissions/${item.id}`}
                className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-4 py-3.5 text-sm sm:flex sm:gap-4 sm:px-6 transition-colors hover:bg-soj-surface focus-visible:-outline-offset-2"
              >
                <span className="min-w-10 font-mono text-[13px] text-soj-muted">#{item.id}</span>
                <span className="min-w-0 flex-1 truncate font-medium group-hover:text-soj-accent">{item.problemTitle}</span>
                <VerdictBadge status={item.status} />
                <time dateTime={item.submittedAt} className="col-span-2 col-start-2 text-[13px] tabular-nums text-soj-muted sm:min-w-28 sm:text-right">
                  {date.format(new Date(item.submittedAt))}
                </time>
                <ChevronRight size={15} className="hidden text-soj-muted sm:block group-hover:text-soj-accent" />
              </LocalizedLink>
            </li>
          ))}
        </ul>
        {matches.length > limit && (
          <div className="grid justify-items-center border-t border-soj-line py-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setLimit((value) => value + 10)}>
              {t("auth.me.more")}
            </Button>
          </div>
        )}
      </Panel>
    </div>
  );
}
