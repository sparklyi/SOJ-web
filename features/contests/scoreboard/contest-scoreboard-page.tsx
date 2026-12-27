"use client";

import { useMemo, useState } from "react";
import { ChartNoAxesColumn, Maximize, Minimize, Snowflake, Star, Trophy, X } from "@/components/icons";
import { canSubmit } from "@/lib/domain/contest";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { FilterStrip } from "@/components/ui/filter-strip";
import { Pagination } from "@/components/ui/pagination";
import { Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import type { ContestSummary } from "@/lib/api/types";
import type { ScoreboardModel, ScoreboardProblemStatus } from "@/lib/domain/scoreboard";
import { BoardHeader } from "./board-header";
import { Comparison } from "./comparison";
import { RankingTable } from "./ranking-table";
import { comparisonPair, type Pair, type Participant, type ProblemColumn, readStandings } from "./standings";
import styles from "./standings.module.css";

type ContestScoreboardPageProps = {
  contest: ContestSummary;
  scoreboard: ScoreboardModel;
  initialId?: string;
};

type ResultFilter = { id: number; status: ScoreboardProblemStatus };
const pageSize = 50;

export function ContestScoreboardPage({ contest, scoreboard, initialId }: ContestScoreboardPageProps) {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const data = useMemo(() => readStandings(scoreboard, contest), [scoreboard, contest]);
  const [search, setSearch] = useState("");
  const [watched, setWatched] = useState(new Set<string>());
  const [scope, setScope] = useState<"all" | "watched">("all");
  const [result, setResult] = useState<ResultFilter>();
  const [full, setFull] = useState(false);
  const [page, setPage] = useState(1);
  const [ids, setIds] = useState<Pair>(() => [initialId, undefined]);
  const [left, right] = comparisonPair(data.rows, ids);
  const keyword = search.trim().toLowerCase();
  const watching = data.rows.filter((row) => watched.has(row.id));
  const problem = data.columns.find((column) => column.problemId === result?.id);
  const filtered = (scope === "watched" ? watching : data.rows).filter(
    (row) =>
      row.handle.toLowerCase().includes(keyword) &&
      (!problem || row.cells.get(problem.problemId)?.status === result?.status),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const rows = filtered.slice((current - 1) * pageSize, current * pageSize);
  const frozen = scoreboard.view ? scoreboard.view === "frozen" : contest.status === "frozen";
  const final = scoreboard.view === "final";
  const running = !final && (contest.status === "running" || contest.status === "frozen");
  const updated =
    scoreboard.generatedAt && Number.isFinite(Date.parse(scoreboard.generatedAt))
      ? new Date(scoreboard.generatedAt).toLocaleTimeString(locale, { hourCycle: "h23" })
      : null;
  const expandLabel = t(full ? "contests.standings.restore" : "contests.standings.expanded");

  function compare(side: 0 | 1, participant: Participant) {
    const other = side === 0 ? right : left;
    if (other?.id === participant.id) setIds([right?.id, left?.id]);
    else setIds(side === 0 ? [participant.id, right?.id] : [left?.id, participant.id]);
    setFull(false);
  }

  function toggleFollow(id: string) {
    setWatched((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clear() {
    setPage(1);
    setResult(undefined);
    setSearch("");
    setScope("all");
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <BoardHeader contest={contest} frozen={frozen} final={final}>
        <div className={styles.update}>
          {updated && <time dateTime={scoreboard.generatedAt}>{t("contests.standings.updated", { time: updated })}</time>}
          {running && <span>{t("contests.standings.auto")}</span>}
        </div>
      </BoardHeader>
      {frozen && (
        <div role="status" className={styles.frozen}>
          <Snowflake size={16} />
          {t("contests.standings.public")}
        </div>
      )}
      <div className={styles.layout} data-compare={Boolean(left && !full)}>
        <div className="grid min-w-0 grid-cols-1 content-start gap-5">
          <Panel variant="flush">
            <div className={styles.toolbar}>
              <FilterStrip
                label={t("contests.standings.participants")}
                value={scope}
                options={["all", "watched"] as const}
                onChange={(value) => {
                  setScope(value);
                  setPage(1);
                }}
              >
                {(key) => (
                  <>
                    {key === "watched" ? <Star size={15} /> : <Trophy size={15} />}
                    {t(`contests.standings.${key}`)}
                    <span className="font-mono text-[13px]">{key === "watched" ? watching.length : data.rows.length}</span>
                  </>
                )}
              </FilterStrip>
              <SearchField
                label={t("contests.scoreboard.search")}
                wrapperClassName="ml-auto min-w-40 flex-1 sm:max-w-[268px]"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
              {left && (
                <Button
                  type="button"
                  variant="outline"
                  iconOnly
                  aria-label={expandLabel}
                  title={expandLabel}
                  onClick={() => setFull(!full)}
                >
                  {full ? <Minimize size={17} /> : <Maximize size={17} />}
                </Button>
              )}
            </div>
            {problem && result && (
              <div className={styles.filter}>
                <strong>{problem.label}</strong>
                <FilterStrip
                  label={t("contests.standings.filterStatus")}
                  value={result.status}
                  options={["accepted", "attempted", "frozen", "none"] as const}
                  onChange={(status) => {
                    setResult({ id: problem.problemId, status });
                    setPage(1);
                  }}
                >
                  {(status) => t(`contests.standings.${status}`)}
                </FilterStrip>
                <Button
                  type="button"
                  className="ml-auto"
                  variant="ghost"
                  iconOnly
                  size="sm"
                  aria-label={t("contests.standings.removeProblem")}
                  onClick={() => {
                    setResult(undefined);
                    setPage(1);
                  }}
                >
                  <X size={16} />
                </Button>
              </div>
            )}
            <RankingTable
              key={current}
              rows={rows}
              watched={watched}
              columns={data.columns}
              contestId={contest.id}
              canOpen={canSubmit(contest, user)}
              movement={data.rows.some((row) => row.movement != null)}
              activeId={full ? undefined : left?.id}
              onSelect={(row) => compare(0, row)}
              onFollow={toggleFollow}
            />
            {!rows.length && (
              <div role="status" className="grid justify-items-center gap-4 p-10 text-center text-sm text-soj-muted">
                {t(
                  !data.rows.length
                    ? "contests.scoreboard.noRank"
                    : scope === "watched" && !watching.length
                      ? "contests.standings.noWatched"
                      : "contests.scoreboard.noMatch",
                )}
                {(scope === "watched" || problem || keyword) && (
                  <Button type="button" variant="outline" size="sm" onClick={clear}>
                    {t("contests.standings.clear")}
                  </Button>
                )}
              </div>
            )}
            <Pagination page={current} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
            <footer className={styles.legend}>
              <span>
                {t("contests.scoreboard.freezeStatus")}{" "}
                <b>
                  {t(
                    final
                      ? "contests.scoreboard.final"
                      : frozen
                        ? "contests.scoreboard.frozen"
                        : "contests.scoreboard.publicRanks",
                  )}
                </b>
              </span>
              <span>
                <b className="font-mono text-soj-success">AC</b> {t("contests.scoreboard.accepted")}
              </span>
              <span>{t("contests.rules.acm.accepted")}</span>
            </footer>
          </Panel>
          {data.rows.length > 0 && data.columns.length > 0 && (
            <ProblemOverview
              columns={data.columns}
              total={data.rows.length}
              selected={problem}
              select={(id) => {
                setResult(id === problem?.problemId ? undefined : { id, status: "accepted" });
                setPage(1);
              }}
            />
          )}
        </div>
        {!full && left && (
          <div className={styles.side}>
            <Comparison left={left} right={right} rows={data.rows} columns={data.columns} onChange={compare} />
          </div>
        )}
      </div>
    </div>
  );
}

function ProblemOverview({
  columns,
  total,
  selected,
  select,
}: {
  columns: ProblemColumn[];
  total: number;
  selected?: ProblemColumn;
  select: (id: number) => void;
}) {
  const { t } = useI18n();
  return (
    <Panel className={styles.problems}>
      <h2>
        <ChartNoAxesColumn size={18} />
        {t("contests.standings.byProblem")}
      </h2>
      <div>
        {columns.map((column) => (
          <button
            type="button"
            key={column.problemId}
            onClick={() => select(column.problemId)}
            aria-pressed={selected?.problemId === column.problemId}
            aria-label={t("contests.standings.filterProblem", { label: column.label })}
            title={t("contests.standings.count", { total, solved: column.solved })}
          >
            <strong>{column.label}</strong>
            <span>{column.title}</span>
            <span className={styles.rate}>
              {column.solved} / {total}
            </span>
            <div className={styles.track}>
              <span style={{ width: `${(column.solved / total) * 100}%` }} />
            </div>
          </button>
        ))}
      </div>
    </Panel>
  );
}
