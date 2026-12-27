"use client";

import { Collection, InspectRow } from "@/components/soj/collection";
import { SubmissionInspector } from "./submission-detail";
import { useMemo } from "react";
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, CircleCheck, Inbox, SearchX, Timer } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { VerdictBadge } from "@/components/soj/verdict-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { verdictLabel } from "@/lib/domain/submission";
import { cn } from "@/lib/ui/cn";
import { formatDuration, formatMemory } from "@/lib/ui/number";
import type { listSubmissions } from "./api";

type Submission = Awaited<ReturnType<typeof listSubmissions>>["items"][number];
const features = tableFeatures({
  columnFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});
const helper = createColumnHelper<typeof features, Submission>();
const numeric = new Set(["timeMs", "memoryKb", "submittedAt"]);

type SubmissionListProps = {
  split?: boolean;
  submissions: Submission[];
  paging: React.ComponentProps<typeof Pagination>;
};

export function SubmissionList({ submissions, paging, split = false }: SubmissionListProps) {
  const { locale, t } = useI18n();
  const columns = useMemo(() => {
    const date = new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    return helper.columns([
      helper.accessor("id", {
        header: t("submissions.list.run"),
        sortFn: sortFn_basic,
        cell: ({ getValue }) => (
          <LocalizedLink className="font-mono text-soj-muted hover:underline" href={`/submissions/${getValue()}`}>
            #{getValue()}
          </LocalizedLink>
        ),
      }),
      helper.accessor("problemTitle", {
        header: t("submissions.list.problem"),
        sortFn: sortFn_text,
        filterFn: ({ original: item }, _, value: string) => {
          const query = value.trim().toLowerCase();
          if (query.startsWith("#")) return `#${item.id}` === query;
          return `P${item.problemId} ${item.problemTitle} ${item.contestTitle ?? ""}`.toLowerCase().includes(query);
        },
        cell: ({ row: { original: item } }) => (
          <div className="grid gap-1">
            <span className="font-medium group-hover:text-soj-accent">{item.problemTitle}</span>
            <span className="text-[13px] text-soj-muted">
              P{item.problemId} ·{" "}
              {item.contestId
                ? item.contestTitle || `${t("submissions.page.contest")} #${item.contestId}`
                : t("submissions.page.practice")}
            </span>
          </div>
        ),
      }),
      helper.accessor("status", {
        header: t("submissions.list.verdict"),
        enableSorting: false,
        filterFn: ({ original: item }, _, value: string) =>
          value === "pending" ? !item.displayState.terminal : value === item.status,
        cell: ({ getValue }) => <VerdictBadge status={getValue()} />,
      }),
      helper.accessor("timeMs", {
        header: t("submissions.list.time"),
        sortFn: sortFn_basic,
        sortUndefined: "last",
        sortDescFirst: false,
        cell: ({ getValue }) => {
          const value = getValue();
          return typeof value === "number" ? formatDuration(value, locale) : "—";
        },
      }),
      helper.accessor("memoryKb", {
        header: t("submissions.list.memory"),
        sortFn: sortFn_basic,
        sortUndefined: "last",
        sortDescFirst: false,
        cell: ({ getValue }) => {
          const value = getValue();
          return typeof value === "number" ? formatMemory(value, locale) : "—";
        },
      }),
      helper.accessor((item) => Date.parse(item.submittedAt), {
        id: "submittedAt",
        header: t("submissions.list.submitted"),
        sortFn: sortFn_basic,
        cell: ({ getValue, row }) => <time dateTime={row.original.submittedAt}>{date.format(getValue())}</time>,
      }),
    ]);
  }, [t, locale]);

  const table = useTable({
    features,
    data: submissions,
    columns,
    getRowId: (item) => String(item.id),
    enableMultiSort: false,
    enableSortingRemoval: false,
    initialState: { sorting: [{ id: "submittedAt", desc: true }] },
  });

  const problem = table.getColumn("problemTitle");
  const verdict = table.getColumn("status");
  const rows = table.getRowModel().rows;
  const statuses = [...new Set(submissions.map((item) => item.status))];
  const counts = [
    {
      filter: "accepted",
      label: t("submissions.metric.accepted"),
      count: submissions.filter((item) => item.status === "accepted").length,
      icon: CircleCheck,
    },
    {
      filter: "pending",
      label: t("submissions.metric.inFlight"),
      count: submissions.filter((item) => !item.displayState.terminal).length,
      icon: Timer,
    },
  ];
  const activeVerdict = String(verdict?.getFilterValue() ?? "all");

  if (!submissions.length)
    return (
      <Panel>
        <EmptyState icon={Inbox} title={t("submissions.empty")} />
      </Panel>
    );

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField
          wrapperClassName="max-w-xl min-w-60 flex-1"
          label={t("submissions.search")}
          value={String(problem?.getFilterValue() ?? "")}
          onChange={(event) => problem?.setFilterValue(event.target.value || undefined)}
        />
        <Select value={activeVerdict} onValueChange={(next) => verdict?.setFilterValue(next === "all" ? undefined : next)}>
          <SelectTrigger aria-label={t("submissions.list.verdict")} className="w-full sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("submissions.allVerdicts")}</SelectItem>
            <SelectItem value="pending">{t("submissions.metric.inFlight")}</SelectItem>
            {[...new Set(["accepted" as const, ...statuses])].map((status) => (
              <SelectItem value={status} key={status}>
                {verdictLabel(status)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto flex max-w-full flex-wrap items-center gap-2 max-sm:w-full">
          {counts.map(({ filter, label, icon: Icon, count }) => (
            <Button
              key={filter}
              type="button"
              className="max-sm:flex-1 max-sm:px-2 aria-pressed:bg-soj-surface aria-pressed:text-soj-text"
              variant="ghost"
              aria-pressed={activeVerdict === filter}
              onClick={() => verdict?.setFilterValue(activeVerdict === filter ? undefined : filter)}
            >
              <Icon size={16} aria-hidden className={filter === "accepted" ? "text-soj-success" : "text-soj-accent"} />
              {label}
              <span className="font-mono text-soj-text">{count}</span>
            </Button>
          ))}
        </div>
      </div>
      {paging.total > paging.pageSize && (
        <p className="border-b border-soj-line px-6 py-2 text-[13px] text-soj-muted">{t("submissions.pageScope")}</p>
      )}
      <Collection
        items={rows.map((row) => row.original)}
        split={split}
        label={t("browse.panel")}
        footer={<Pagination {...paging} />}
        preview={(item) => <SubmissionInspector submission={item} />}
      >
        {(selected, select) => (
          <>
            <Table data-submissions aria-label={t("submissions.list.ariaLabel")}>
              <TableHead sticky>
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id}>
                    {group.headers.map((header) => {
                      const sorted = header.column.getIsSorted();
                      const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
                      return (
                        <TableHeaderCell
                          key={header.id}
                          data-field={header.column.id}
                          className={cn(
                            "whitespace-nowrap first:pl-6 last:pr-6",
                            numeric.has(header.column.id) && "text-right",
                          )}
                          aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                        >
                          {header.column.getCanSort() ? (
                            <Button
                              type="button"
                              variant="bare"
                              size="bare"
                              className="gap-1.5 hover:text-soj-accent"
                              onClick={header.column.getToggleSortingHandler()}
                            >
                              <table.FlexRender header={header} />
                              <Icon aria-hidden size={14} className={sorted ? "text-soj-accent" : "text-soj-faint"} />
                            </Button>
                          ) : (
                            <table.FlexRender header={header} />
                          )}
                        </TableHeaderCell>
                      );
                    })}
                  </tr>
                ))}
              </TableHead>
              <tbody>
                {rows.map((row) => (
                  <TableRow key={row.id} data-current={selected === row.original.id} className="group relative">
                    {row.getAllCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        data-field={cell.column.id}
                        className={cn(
                          "first:pl-6 last:pr-6",
                          numeric.has(cell.column.id) && "text-right font-mono text-[13px] whitespace-nowrap text-soj-muted",
                        )}
                      >
                        {cell.column.id === "id" && selected !== undefined ? (
                          <div className="flex items-center gap-1">
                            <InspectRow id={row.original.id} selected={selected === row.original.id} onSelect={select} />
                            <table.FlexRender cell={cell} />
                          </div>
                        ) : (
                          <table.FlexRender cell={cell} />
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </tbody>
            </Table>
            {!rows.length && (
              <EmptyState
                icon={SearchX}
                title={t("submissions.noResults")}
                action={
                  <Button type="button" variant="secondary" onClick={() => table.resetColumnFilters()}>
                    {t("submissions.reset")}
                  </Button>
                }
              />
            )}
          </>
        )}
      </Collection>
    </div>
  );
}
