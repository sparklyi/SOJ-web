"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Layers, Maximize, Minimize, Timer, Trophy, Users } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { ContestCountdown } from "@/components/soj/contest-countdown";
import { RankMovement } from "@/components/soj/rank-movement";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import { ContestState } from "@/features/contests/contest-status";
import { BoardHeader } from "@/features/contests/scoreboard/board-header";
import { readStandings, resultLabel } from "@/features/contests/scoreboard/standings";
import type { ContestSummary } from "@/lib/api/types";
import type { ArenaEvent } from "@/lib/domain/arena";
import type { ScoreboardModel } from "@/lib/domain/scoreboard";
import styles from "./arena.module.css";

type ContestArenaPageProps = {
  contest: ContestSummary;
  events: ArenaEvent[];
  scoreboard: ScoreboardModel;
};

export function ContestArenaPage({ contest, events, scoreboard }: ContestArenaPageProps) {
  const { t } = useI18n();
  const [present, setPresent] = useState(false);
  const [all, setAll] = useState(false);
  const [acceptedOnly, setAcceptedOnly] = useState(false);
  const { rows, columns } = useMemo(() => readStandings(scoreboard, contest), [scoreboard, contest]);
  const frozen = scoreboard.view ? scoreboard.view === "frozen" : contest.status === "frozen";
  const final = scoreboard.view === "final";
  const stage = (
    <div className={styles.stage}>
      <div className="grid min-w-0 grid-cols-1 content-start gap-4 sm:gap-5">
        <ArenaClock contest={contest} frozen={frozen} final={final} teams={rows.length} count={columns.length} />
        <Panel className={styles.standings} variant="flush" aria-label={t("arena.standings")}>
          <header>
            <h2>
              <Trophy size={19} />
              {t("arena.standings")}
            </h2>
            {rows.length > 5 && (
              <Button type="button" variant="outline" size="sm" onClick={() => setAll(!all)}>
                {t(all ? "arena.topFive" : "arena.all")}
              </Button>
            )}
          </header>
          {!rows.length && <p className="p-8 text-center text-sm text-soj-muted">{t("arena.noRank")}</p>}
          <ol>
            {(all ? rows : rows.slice(0, 5)).map((row) => (
              <li key={row.id}>
                <LocalizedLink
                  className={styles.row}
                  href={`/contests/${contest.id}/scoreboard?player=${encodeURIComponent(row.id)}`}
                  data-leader={row.rank === 1}
                  aria-label={t("contests.standings.compareWith", { name: row.handle })}
                  title={t("contests.standings.compareWith", { name: row.handle })}
                >
                  <strong>#{row.rank}</strong>
                  <div className="min-w-0">
                    <div className={styles.name}>
                      <b>{row.handle}</b>
                      {row.movement != null && <RankMovement delta={row.movement} />}
                    </div>
                    <div className={styles.problems}>
                      {columns.map(({ problemId, label }) => {
                        const cell = row.cells.get(problemId);
                        return (
                          <span key={problemId} title={resultLabel(cell, t)} data-state={cell?.status}>
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <div className={styles.score}>
                    <span>
                      <b>{row.solved}</b> {t("arena.solved")}
                    </span>
                    <span>
                      {t("scoreboard.penalty")} {row.penalty}
                    </span>
                  </div>
                  <ArrowUpRight size={17} />
                </LocalizedLink>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
      <ArenaEvents events={events} acceptedOnly={acceptedOnly} onFilter={setAcceptedOnly} />
    </div>
  );
  return (
    <Dialog open={present} onOpenChange={setPresent}>
      <div className="grid min-w-0 grid-cols-1 gap-6">
        <BoardHeader contest={contest} arena frozen={frozen} final={final}>
          <DialogTrigger asChild>
            <Button type="button">
              <Maximize size={16} />
              {t("arena.present")}
            </Button>
          </DialogTrigger>
        </BoardHeader>
        {!present && stage}
      </div>
      {present && (
        <DialogContent dismissible={false} aria-describedby={undefined} className={styles.present}>
          <div className={styles.screen}>
            <header>
              <DialogTitle>{contest.title}</DialogTitle>
              <ContestState status={final ? "ended" : frozen ? "frozen" : contest.status} t={t} />
              <Button type="button" variant="outline" className="ml-auto" onClick={() => setPresent(false)}>
                <Minimize size={16} />
                {t("arena.exit")}
              </Button>
            </header>
            {stage}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

function ArenaClock({
  contest,
  frozen,
  final,
  teams,
  count,
}: {
  contest: ContestSummary;
  frozen: boolean;
  final: boolean;
  teams: number;
  count: number;
}) {
  const { t } = useI18n();
  const finished = final || contest.status === "ended";
  const before = contest.status === "scheduled" || contest.status === "draft";
  const hasFreeze =
    !frozen &&
    Date.parse(contest.freezeAt) >= Date.parse(contest.startsAt) &&
    Date.parse(contest.freezeAt) < Date.parse(contest.endsAt);
  const until = before ? contest.startsAt : hasFreeze ? contest.freezeAt : contest.endsAt;
  const caption = finished
    ? "contests.scoreboard.title"
    : before
      ? "arena.startsIn"
      : hasFreeze
        ? "arena.freezeCountdown"
        : "contests.endsIn";
  return (
    <section className={styles.clock}>
      <svg viewBox="0 0 370 180" aria-hidden fill="none">
        {Array.from({ length: 80 }, (_, i) => (
          <path
            d={i % 4 ? "M185 10v12" : "M185 10v30"}
            stroke="currentColor"
            strokeWidth={i % 4 ? 1.5 : 3}
            strokeLinecap="round"
            key={i}
            transform={`rotate(${i * 4.5} 185 153)`}
          />
        ))}
        <circle cx="185" cy="153" r="100" stroke="currentColor" />
        <circle cx="185" cy="153" r="88" stroke="currentColor" strokeDasharray="2 6" />
      </svg>
      <div>
        <p>
          <Timer size={17} />
          {t(caption)}
        </p>
        {finished ? (
          <strong>
            {t(final ? "contests.scoreboard.final" : frozen ? "status.frozen" : "contests.scoreboard.publicRanks")}
          </strong>
        ) : (
          <ContestCountdown key={until} until={until} className={styles.time} />
        )}
      </div>
      <div>
        <p>
          <Users size={16} />
          {t("arena.teams")}
        </p>
        <strong>{teams}</strong>
      </div>
      <div>
        <p>
          <Layers size={16} />
          {t("contests.metric.problems")}
        </p>
        <strong>{count}</strong>
      </div>
    </section>
  );
}

function ArenaEvents({
  events,
  acceptedOnly,
  onFilter,
}: {
  events: ArenaEvent[];
  acceptedOnly: boolean;
  onFilter: (acceptedOnly: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const accepted = events.filter((event) => event.tone === "success");
  const visible = acceptedOnly ? accepted : events;
  const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  return (
    <Panel variant="flush" className={styles.feed} aria-label={t("arena.feed")}>
      <header>
        {[false, true].map((on) => (
          <h2 key={String(on)}>
            <button type="button" aria-pressed={acceptedOnly === on} onClick={() => onFilter(on)}>
              {t(on ? "arena.acceptedEvents" : "arena.keySubmissions")}
              <span aria-hidden>{on ? accepted.length : events.length}</span>
            </button>
          </h2>
        ))}
      </header>
      {!visible.length && <p className="p-8 text-center text-sm text-soj-muted">{t("arena.noSubmissions")}</p>}
      <ol>
        {visible.map((event) => (
          <li key={event.id}>
            <time dateTime={event.timestamp}>
              {Number.isFinite(Date.parse(event.timestamp)) ? clock.format(Date.parse(event.timestamp)) : "—"}
            </time>
            <strong title={event.value}>{event.value}</strong>
            <Badge tone={event.tone}>{event.label}</Badge>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
