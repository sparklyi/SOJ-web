"use client";

import { useState } from "react";
import { ArrowRight, CalendarDays, ChartNoAxesColumn, ChevronRight, Layers, Radio, Timer } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { ContestClock } from "@/components/soj/contest-clock";
import { Button, buttonVariants } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { Panel } from "@/components/ui/panel";
import { ContestState } from "@/features/contests/contest-status";
import type { ContestSummary } from "@/lib/api/types";
import { contestDate, contestDuration } from "./contest-schedule";
import { ContestInviteEntry } from "./contest-registration";
import styles from "./contest-list.module.css";

function ContestSpotlight({ contest }: { contest: ContestSummary }) {
  const { t, locale } = useI18n();
  const path = `/contests/${contest.id}`;
  const live = contest.status === "running" || contest.status === "frozen";
  return (
    <section aria-label={t("contests.list.featured")} className={`soj-panel ${styles.spotlight}`}>
      <div className="relative z-10 grid min-w-0 grid-cols-1 content-center justify-items-start">
        <div className="flex flex-wrap items-center gap-4">
          <ContestState status={contest.status} t={t} />
          {live && <ContestClock label={t("contests.endsIn")} until={contest.endsAt} />}
        </div>
        <h1 className="mt-4 wrap-anywhere text-[clamp(32px,3.1vw,48px)] font-semibold leading-tight tracking-[-0.04em]">
          {contest.title}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-soj-muted">
          <span className="flex items-center gap-2">
            <CalendarDays size={16} aria-hidden />
            <time dateTime={contest.startsAt}>{contestDate(contest.startsAt, locale)}</time>
            <span className="text-xs">({t("home.localTime")})</span>
          </span>
          <span className="flex items-center gap-2">
            <Timer size={16} aria-hidden />
            {contestDuration(contest, t)}
          </span>
          <span className="flex items-center gap-2">
            <Layers size={16} aria-hidden />
            {t("contests.list.problemCount", { count: contest.problems.length })}
          </span>
        </div>
        <div className={styles.actions}>
          <LocalizedLink href={path} className={buttonVariants({ size: "lg" })}>
            {t("contests.list.contest")}
            <ArrowRight size={17} aria-hidden />
          </LocalizedLink>
          <LocalizedLink href={`${path}/scoreboard`} className={buttonVariants({ variant: "outline", size: "lg" })}>
            <ChartNoAxesColumn size={17} aria-hidden />
            {t("contests.action.scoreboard")}
          </LocalizedLink>
          <LocalizedLink href={`${path}/arena`} className={buttonVariants({ variant: "ghost", size: "lg" })}>
            <Radio size={17} aria-hidden />
            {t("contests.action.arena")}
          </LocalizedLink>
        </div>
      </div>
      <Summit />
    </section>
  );
}

function Summit() {
  return (
    <svg className={styles.summit} viewBox="0 0 480 280" fill="none" aria-hidden>
      <circle cx="272" cy="140" r="82" fill="var(--soj-summit-sun)" />
      <g stroke="var(--color-soj-accent)" opacity=".38">
        <circle cx="272" cy="140" r="96" />
        <circle cx="272" cy="140" r="110" strokeDasharray="1 7" />
      </g>
      <g stroke="currentColor" strokeWidth="1.4">
        <path d="M214 114V46" />
        <circle cx="214" cy="44" r="2.6" fill="currentColor" />
        <path fill="currentColor" d="M215 50c20-11 32 5 53-1l-10 9 10 8c-18 7-34-7-53 1Z" />
      </g>
      <g stroke="currentColor" strokeWidth=".8">
        <path
          fill="var(--color-soj-bg-raised)"
          d="M-28 211Q42 207 113 164T214 112C247 113 295 202 351 190S439 147 509 164V300H-28Z"
        />
        {Array.from({ length: 18 }, (_, row) => (
          <path
            key={row}
            opacity={0.71 - row * 0.032}
            d={`M-28 ${211 + row * 2}Q42 207 113 ${164 + row * 4}T${214 + row} ${112 + row * 6}C247 ${113 + row * 7} 295 ${202 + row * 3} 351 ${190 + row * 3}S439 ${147 + row * 4} 509 ${164 + row * 4}`}
          />
        ))}
      </g>
    </svg>
  );
}

export function ContestList({ contests, total }: { contests: ContestSummary[]; total: number }) {
  const { t, locale } = useI18n();
  const [search, setSearch] = useState("");
  const order = { running: 0, frozen: 1, scheduled: 2, ended: 3, draft: 4 };
  const ordered = [...contests].sort((a, b) => {
    const group = order[a.status] - order[b.status];
    if (group) return group;
    return (Date.parse(a.startsAt) - Date.parse(b.startsAt)) * (a.status === "ended" ? -1 : 1);
  });
  const featured = ordered[0];
  const keyword = search.trim().toLowerCase();
  const rows = ordered.filter((contest) => contest.title.toLowerCase().includes(keyword));

  return (
    <div className="grid min-w-0 grid-cols-1 gap-8">
      {featured && <ContestSpotlight contest={featured} />}
      <section className="grid min-w-0 grid-cols-1 gap-4" aria-labelledby="contest-list-title">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 id="contest-list-title" className="text-2xl font-semibold">
              {t("contests.list.manifest")}
            </h2>
            <span className="text-[13px] text-soj-muted" aria-live="polite">
              {t("contests.list.rounds", { count: keyword ? rows.length : total })}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
            <ContestInviteEntry />
            <SearchField
              wrapperClassName="w-full sm:w-64"
              label={t(total > contests.length ? "contests.list.searchPage" : "contests.list.search")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>
        <div className={styles.calendar}>
          {rows.map((contest) => (
            <Panel key={contest.id} className={styles.event}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ContestState status={contest.status} t={t} />
                <time dateTime={contest.startsAt} title={t("home.localTime")}>
                  {contestDate(contest.startsAt, locale)}
                </time>
              </div>
              <p className={styles.eventTitle}>
                <LocalizedLink href={`/contests/${contest.id}`}>{contest.title}</LocalizedLink>
              </p>
              <footer>
                <div className="flex flex-wrap gap-4 text-[13px] text-soj-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Timer size={15} />
                    {contestDuration(contest, t)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Layers size={15} />
                    {t("contests.list.problemCount", { count: contest.problems.length })}
                  </span>
                </div>
                <LocalizedLink
                  href={`/contests/${contest.id}`}
                  className="relative inline-flex items-center gap-1 text-sm font-medium text-soj-accent"
                >
                  {t("contests.list.open")}
                  <ChevronRight size={15} />
                </LocalizedLink>
              </footer>
            </Panel>
          ))}
        </div>
        {!rows.length && (
          <div className="flex flex-wrap items-center justify-center gap-4 p-5 sm:p-10 text-sm text-soj-muted">
            {t("contests.list.noMatches")}
            <Button type="button" variant="link" onClick={() => setSearch("")}>
              {t("contests.list.clearSearch")}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
