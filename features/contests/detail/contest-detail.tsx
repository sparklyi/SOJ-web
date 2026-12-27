"use client";

import { useEffect, useState } from "react";
import styles from "./contest-list.module.css";
import { ArrowLeft, CalendarDays, ChartNoAxesColumn, Flag, Radio, Snowflake, Timer } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { ContestClock } from "@/components/soj/contest-clock";
import { buttonVariants } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ContestState } from "@/features/contests/contest-status";
import type { ContestSummary } from "@/lib/api/types";
import { ContestManageEntries } from "./contest-manage-entries";
import { ContestProblemTable } from "./contest-problem-table";
import { ContestRegistration } from "./contest-registration";
import { contestDate, contestDuration } from "./contest-schedule";

type ContestDetailProps = {
  onReload: () => void;
  contest: ContestSummary & { canRegister: boolean; canSubmit: boolean };
};

function ScheduleTrack({ contest }: { contest: ContestSummary }) {
  const [now, setNow] = useState<number>();
  const start = Date.parse(contest.startsAt);
  const duration = Date.parse(contest.endsAt) - start;
  const live = contest.status === "running" || contest.status === "frozen";
  useEffect(() => {
    if (!live) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 15000);
    return () => window.clearInterval(timer);
  }, [live]);
  if (!(duration > 0)) return null;
  const freeze = (100 * (Date.parse(contest.freezeAt) - start)) / duration;
  const elapsed =
    contest.status === "ended" ? 100 : live && now ? Math.min(100, Math.max(0, (100 * (now - start)) / duration)) : 0;
  return (
    <div aria-hidden className={styles.track}>
      <span style={{ width: elapsed + "%" }} />
      {freeze >= 0 && freeze < 100 && <i style={{ left: freeze + "%" }} />}
      {live && now && <b style={{ left: elapsed + "%" }} />}
    </div>
  );
}

export function ContestDetail({ contest, onReload }: ContestDetailProps) {
  const { t, locale } = useI18n();
  const { id, title, status, startsAt, freezeAt, endsAt } = contest;
  const isLive = status === "running" || status === "frozen";
  const hasFreeze = Date.parse(freezeAt) >= Date.parse(startsAt) && Date.parse(freezeAt) < Date.parse(endsAt);
  const schedule = [
    { label: t("contests.detail.starts"), date: startsAt, icon: Flag },
    ...(hasFreeze ? [{ label: t("contests.detail.freeze"), date: freezeAt, icon: Snowflake }] : []),
    { label: t("contests.detail.ends"), date: endsAt, icon: Timer },
  ];

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5 lg:gap-7">
      <header aria-label={t("contests.detail.command")} className="grid grid-cols-1 gap-4">
        <LocalizedLink
          href="/contests"
          className="inline-flex w-fit items-center gap-2 text-sm text-soj-muted hover:text-soj-accent"
        >
          <ArrowLeft size={16} aria-hidden />
          {t("contests.backToList")}
        </LocalizedLink>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 flex-wrap items-center gap-4">
            <h1 className="min-w-0 wrap-anywhere text-[32px] font-semibold leading-tight tracking-tight">{title}</h1>
            <ContestState status={status} t={t} />
            <span className="text-sm text-soj-muted">
              {t(contest.visibility === "private" ? "authoring.visibility.private" : "contests.state.public")} ·{" "}
              {t("contests.type.acmPenalty")}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <ContestManageEntries contestId={id} contest={contest} onReload={onReload} />
            <LocalizedLink href={`/contests/${id}/scoreboard`} className={buttonVariants({ variant: "outline" })}>
              <ChartNoAxesColumn size={17} aria-hidden />
              {t("contests.action.scoreboard")}
            </LocalizedLink>
            <LocalizedLink href={`/contests/${id}/arena`} className={buttonVariants({ variant: "outline" })}>
              <Radio size={17} aria-hidden />
              {t("contests.action.arena")}
            </LocalizedLink>
          </div>
        </div>
      </header>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,30%)] lg:gap-6">
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:gap-6">
          <Panel className="p-4 sm:p-6" aria-labelledby="schedule-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <CalendarDays size={20} className="text-soj-accent" aria-hidden />
                <h2 id="schedule-heading" className="text-lg font-semibold">
                  {t("contests.detail.schedule")}
                </h2>
                <span className="text-[13px] text-soj-muted">
                  {t("home.localTime")} · {contestDuration(contest, t)}
                </span>
              </div>
              {isLive && <ContestClock label={t("contests.endsIn")} until={endsAt} />}
            </div>
            <ScheduleTrack contest={contest} />
            <dl className="grid gap-3 sm:auto-cols-fr sm:grid-flow-col">
              {schedule.map(({ label, date, icon: Icon }) => (
                <div key={label} className="group max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:justify-between max-sm:gap-x-2">
                  <dt className="flex items-center gap-3 text-[13px] font-medium text-soj-muted">
                    <Icon size={15} aria-hidden className="text-soj-accent" />
                    {label}
                    <span className="mr-2 h-px flex-1 bg-soj-line group-last:hidden max-sm:hidden" />
                  </dt>
                  <dd className="text-sm font-medium sm:mt-2 sm:text-[15px]">
                    <time dateTime={date}>{contestDate(date, locale)}</time>
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
          <ContestProblemTable contest={contest} t={t} />
        </div>
        <aside className="grid min-w-0 grid-cols-1 gap-4 max-lg:order-first">
          <ContestRegistration contest={contest} onPrivateCancel={onReload} />
          <details className="soj-panel px-5 py-4">
            <summary className="cursor-pointer font-medium">{t("contests.detail.rules")}</summary>
            <ul className="mt-3 grid list-disc gap-2 pl-4 text-sm leading-6 text-soj-muted">
              <li>{t("contests.rules.registered")}</li>
              <li>{t("contests.rules.acm.accepted")}</li>
              {hasFreeze && <li>{t("contests.rules.acm.freeze")}</li>}
            </ul>
          </details>
        </aside>
      </div>
    </div>
  );
}
