"use client";

import { useState } from "react";
import { LocalizedLink } from "@/components/i18n/localized-link";
import {
  ChevronDown,
  CircleCheck,
  CircleDashed,
  Clock3,
  Cpu,
  FileArchive,
  FileText,
  History,
  Kanban,
  Plus,
  RowsCompact,
  SearchX,
  Send,
} from "@/components/icons";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { DifficultyLabel } from "@/components/soj/difficulty-composition";
import { StatusPill } from "@/components/soj/status-pill";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterStrip } from "@/components/ui/filter-strip";
import { Panel } from "@/components/ui/panel";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SearchField } from "@/components/ui/search-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import type { AuthoringProblem, ProblemPublicationStatus } from "@/lib/api/types";
import { ProblemPagination } from "../problem-pagination";
import { publicationStatusMessageKey } from "./publication-status";
import styles from "./board.module.css";

const lanes = [
  { id: "editing", label: "authoring.studio.editing", icon: CircleDashed },
  { id: "in_review", label: "authoring.publicationStatus.inReview", icon: History },
  { id: "published", label: "authoring.publicationStatus.published", icon: CircleCheck },
] as const;

function lane(status: ProblemPublicationStatus) {
  return status === "draft" || status === "changes_requested" ? "editing" : status;
}

type BoardMode = "board" | "table";
type BoardProps = {
  items: AuthoringProblem[];
  total: number;
  page: number;
  pageSize: number;
  mode: BoardMode;
  setMode: (mode: BoardMode) => void;
};

export function AuthoringBoard({ items, total, page, pageSize, mode, setMode }: BoardProps) {
  const { t, locale } = useI18n();
  const { can } = useAuth();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("latest");
  const search = query.trim().toLowerCase();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", hourCycle: "h23" });
  const results = items
    .filter((item) =>
      [item.title, `P${item.id}`, `#${item.id}`, ...item.tags.map((tag) => tag.name)].some((term) =>
        term.toLowerCase().includes(search),
      ),
    )
    .sort((a, b) =>
      sort === "name" ? a.title.localeCompare(b.title, locale) : Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
  const paged = total > items.length;

  return (
    <section aria-label={t("authoring.ownedProblems")} className="grid min-w-0 gap-5">
      <div className={styles.toolbar}>
        <FilterStrip label={t("browse.view")} value={mode} options={["board", "table"] as const} onChange={setMode}>
          {(value) => (
            <>
              {value === "board" ? <Kanban size={16} /> : <RowsCompact size={16} />}
              {t(`authoring.studio.${value}`)}
            </>
          )}
        </FilterStrip>
        {paged && <span className="text-sm text-soj-muted">{t("authoring.studio.page")}</span>}
        <SearchField
          wrapperClassName="ml-auto w-[min(320px,32%)] max-md:order-first max-md:w-full"
          label={t(paged ? "authoring.studio.pageSearch" : "authoring.studio.search")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger aria-label={t("authoring.studio.sort")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="latest">{t("authoring.studio.latest")}</SelectItem>
            <SelectItem value="name">{t("authoring.studio.name")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {!items.length ? (
        <EmptyState icon={FileText} title={t("authoring.noAuthoredProblems")} />
      ) : !results.length ? (
        <EmptyState
          icon={SearchX}
          title={t("authoring.studio.nothing")}
          action={
            <Button type="button" variant="outline" onClick={() => setQuery("")}>
              {t("authoring.studio.clear")}
            </Button>
          }
        />
      ) : mode === "board" ? (
        <div className={styles.board}>
          {lanes.map(({ id, label, icon: Icon }) => {
            const problems = results.filter((problem) => lane(problem.publicationStatus) === id);
            return (
              <section key={id} className={styles.lane} data-lane={id}>
                <h2>
                  <Icon size={18} />
                  {t(label)}
                  <span>{problems.length}</span>
                </h2>
                {problems.map((problem) => (
                  <article key={problem.id} className={styles.card}>
                    <div className={styles.metadata}>
                      <span className="font-mono">P{problem.id}</span>
                      <DifficultyLabel difficulty={problem.difficulty} t={t} />
                      {id === "editing" && (
                        <StatusPill tone={problem.publicationStatus === "changes_requested" ? "warning" : "neutral"}>
                          {t(publicationStatusMessageKey(problem.publicationStatus))}
                        </StatusPill>
                      )}
                      {problem.deletedAt && <StatusPill tone="danger">{t("admin.problems.deleted")}</StatusPill>}
                    </div>
                    <h3>
                      <LocalizedLink href={`/manage/problems/${problem.id}`}>{problem.title}</LocalizedLink>
                    </h3>
                    <div className={styles.metadata}>
                      <span>
                        <Clock3 size={14} />
                        {problem.timeLimitMs} ms
                      </span>
                      <span>
                        <Cpu size={14} />
                        {problem.memoryLimitKb / 1024} MB
                      </span>
                    </div>
                    <div className={styles.metadata}>
                      {problem.tags.map((tag) => (
                        <button key={tag.id} type="button" onClick={() => setQuery(tag.name)}>
                          {tag.name}
                        </button>
                      ))}
                      <Updated date={date} value={problem.updatedAt} />
                    </div>
                    <Shortcuts problem={problem} />
                  </article>
                ))}
                {!problems.length && (
                  <div className={styles.empty}>
                    <svg aria-hidden width="90" height="68" viewBox="0 0 90 68" fill="none" strokeWidth="1.5">
                      <g stroke="currentColor" fill="var(--color-soj-bg-raised)" strokeLinejoin="round">
                        <rect x="26" y="10" width="34" height="46" rx="5" transform="rotate(-20 43 49)" />
                        <rect x="28" y="9" width="34" height="46" rx="5" transform="rotate(16 45 49)" />
                        <rect x="28" y="10" width="34" height="46" rx="5" />
                        <path d="M36 31h18m-18 6h18m-18 6h8" strokeLinecap="round" />
                        <path d="M36 22h11" strokeWidth="3" stroke="var(--color-soj-faint)" strokeLinecap="round" />
                      </g>
                    </svg>
                    {t("authoring.studio.empty")}
                  </div>
                )}
                {id === "editing" && can("problem.create") && (
                  <LocalizedLink className={styles.create} href="/manage/problems/new">
                    <Plus size={16} />
                    {t("authoring.studio.start")}
                  </LocalizedLink>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <Panel variant="flush">
          <div className="soj-table-scroll" data-layout="records">
            <Table>
              <TableHead sticky>
                <TableRow>
                  <TableHeaderCell className="pl-6">{t("authoring.ownedProblems")}</TableHeaderCell>
                  <TableHeaderCell>{t("home.difficulty")}</TableHeaderCell>
                  <TableHeaderCell>{t("home.status")}</TableHeaderCell>
                  <TableHeaderCell>{t("authoring.details.updated")}</TableHeaderCell>
                  <TableHeaderCell className="text-right pr-6">{t("admin.actions")}</TableHeaderCell>
                </TableRow>
              </TableHead>
              <tbody>
                {results.map((problem) => (
                  <TableRow key={problem.id}>
                    <TableCell className="pl-6">
                      <LocalizedLink
                        className="inline-flex items-baseline gap-3 font-semibold wrap-anywhere hover:text-soj-accent"
                        href={`/manage/problems/${problem.id}`}
                      >
                        <span className="font-mono text-xs text-soj-muted">P{problem.id}</span>
                        {problem.title}
                      </LocalizedLink>
                    </TableCell>
                    <TableCell>
                      <DifficultyLabel difficulty={problem.difficulty} t={t} />
                    </TableCell>
                    <TableCell>
                      {t(publicationStatusMessageKey(problem.publicationStatus))}
                      {problem.deletedAt && <StatusPill tone="danger">{t("admin.problems.deleted")}</StatusPill>}
                    </TableCell>
                    <TableCell className="text-[13px] text-soj-muted">
                      <Updated date={date} value={problem.updatedAt} />
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button type="button" variant="outline" size="sm">
                            {t("authoring.edit")}
                            <ChevronDown size={14} />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="end" className="w-fit p-1.5" aria-label={problem.title}>
                          <Shortcuts problem={problem} />
                        </PopoverContent>
                      </Popover>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        </Panel>
      )}
      {paged && <ProblemPagination page={page} pageSize={pageSize} total={total} />}
    </section>
  );
}

function Updated({ date, value }: { date: Intl.DateTimeFormat; value: string }) {
  return <time dateTime={value}>{Number.isFinite(Date.parse(value)) ? date.format(Date.parse(value)) : "—"}</time>;
}

function Shortcuts({ problem }: { problem: AuthoringProblem }) {
  const { t } = useI18n();
  return (
    <div className={styles.shortcuts} role="group" aria-label={problem.title}>
      {(
        [
          ["statement", FileText],
          ["testcase", FileArchive],
          ["review", Send],
        ] as const
      ).map(([step, Icon]) => (
        <LocalizedLink key={step} href={`/manage/problems/${problem.id}?step=${step}`}>
          <Icon size={15} />
          {t(`authoring.step.${step}`)}
        </LocalizedLink>
      ))}
    </div>
  );
}
