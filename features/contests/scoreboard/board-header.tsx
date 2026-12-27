"use client";

import type { ReactNode } from "react";
import { ArrowLeft, ChartNoAxesColumn, Radio } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { buttonVariants } from "@/components/ui/button";
import { ContestState } from "@/features/contests/contest-status";
import type { ContestSummary } from "@/lib/api/types";

type BoardHeaderProps = {
  contest: ContestSummary;
  arena?: boolean;
  frozen: boolean;
  final?: boolean;
  children?: ReactNode;
};

export function BoardHeader({ contest, arena, frozen, final, children }: BoardHeaderProps) {
  const { t } = useI18n();
  const path = `/contests/${contest.id}`;
  const Icon = arena ? ChartNoAxesColumn : Radio;
  return (
    <header className="flex min-w-0 flex-wrap items-end justify-between gap-5">
      <div className="grid min-w-0 justify-items-start gap-2">
        <LocalizedLink
          href={path}
          className="inline-flex max-w-full min-w-0 items-center gap-2 text-sm text-soj-muted hover:text-soj-accent"
        >
          <ArrowLeft size={16} />
          <span className="truncate">{contest.title}</span>
        </LocalizedLink>
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight">
            {t(arena ? "arena.liveBoard" : "contests.scoreboard.title")}
          </h1>
          <ContestState status={final ? "ended" : frozen ? "frozen" : contest.status} t={t} />
          {arena && <span className="text-sm font-medium text-soj-muted">{t("arena.label")}</span>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <LocalizedLink href={`${path}/${arena ? "scoreboard" : "arena"}`} className={buttonVariants({ variant: "outline" })}>
          <Icon size={17} />
          {t(arena ? "contests.action.scoreboard" : "contests.action.arena")}
        </LocalizedLink>
      </div>
    </header>
  );
}
