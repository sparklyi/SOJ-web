"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { ArchiveContestButton } from "./archive-contest-button";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { CalendarDays, Plus, SlidersHorizontal, SquarePen } from "@/components/icons";
import { Dialog } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/search-field";
import { ContestForm } from "./contest-form";
import { contestDate } from "@/features/contests/detail/contest-schedule";
import { statuses, contestStatusKey } from "./contest-status";
import { PermissionGate } from "@/components/auth/permission-gate";
import { useI18n } from "@/components/providers/i18n-provider";
import { StatusPill } from "@/components/soj/status-pill";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { FilterStrip } from "@/components/ui/filter-strip";
import { HistoryLink } from "@/features/admin/audit/history-link";
import { AdminTable } from "@/features/admin/console/admin-table";
import { TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { createBrowserApiClient } from "@/lib/api/client";
import type { AdminContest, AdminContestStatus } from "@/lib/api/types";
import { listAdminContests } from "./api";

type ListState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; contests: AdminContest[]; total: number };

const DEFAULT_PAGE_SIZE = 20;

export function ContestAdmin() {
  const { t, localize } = useI18n();
  const { can } = useAuth();
  const router = useRouter();
  const manageAll = can("contest.manage_all");
  const title = t(manageAll ? "admin.contests.title" : "admin.contests.create");

  return (
    <PermissionGate anyOf={["contest.manage_all", "contest.create"]}>
      <Panel variant="flush" aria-label={title}>
        <PanelHeader
          title={title}
          description={t(manageAll ? "admin.contests.description" : "manage.contests.createDescription")}
        />
        <PanelBody className="p-0">
          {manageAll ? (
            <ContestBoard />
          ) : (
            <ContestForm
              inline
              initial={null}
              onSaved={(contest) => router.push(localize(`/contests/${contest.id}`))}
              onCancel={() => router.push(localize("/contests"))}
            />
          )}
        </PanelBody>
      </Panel>
    </PermissionGate>
  );
}

function ContestBoard() {
  const { t, locale } = useI18n();
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [keyword, setKeyword] = useState("");
  const [applied, setApplied] = useState<{ keyword: string; status: AdminContestStatus | "all" }>({
    keyword,
    status: "all",
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [editing, setEditing] = useState<AdminContest | "new" | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;

    async function start() {
      try {
        const result = await listAdminContests(
          {
            keyword: applied.keyword.trim() || undefined,
            status: applied.status === "all" ? undefined : applied.status,
            page,
            pageSize,
          },
          createBrowserApiClient(),
        );
        if (!active) return;
        if (result.items.length === 0 && result.total > 0 && page > 1) {
          setPage((current) => current - 1);
          return;
        }
        setState({ status: "ready", contests: result.items, total: result.total });
      } catch (cause) {
        if (active) setState({ status: "error", message: cause instanceof Error ? cause.message : t("admin.failed") });
      }
    }

    void start();
    return () => {
      active = false;
    };
  }, [applied, page, pageSize, reloadToken, t]);

  function saved() {
    setEditing(null);
    toast.success(t("admin.contests.saved"));
    setReloadToken((token) => token + 1);
  }

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setApplied({ ...applied, keyword });
        }}
        className="flex flex-wrap items-center gap-3 border-b border-soj-line px-5 py-4"
      >
        <FilterStrip
          label={t("admin.status")}
          value={applied.status}
          options={["all", ...statuses] as const}
          onChange={(status) => {
            setPage(1);
            setApplied({ keyword, status });
          }}
        >
          {(value) => t(value === "all" ? "admin.filters.all" : contestStatusKey(value))}
        </FilterStrip>
        <SearchField
          wrapperClassName="ml-auto min-w-44 max-w-[325px] flex-1"
          name="admin-contest-keyword"
          label={t("admin.problems.keyword")}
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
        <div className="flex items-center gap-2">
          <Button type="submit" variant="secondary">
            <SlidersHorizontal size={15} />
            {t("admin.filter")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditing("new");
            }}
          >
            <Plus size={16} />
            {t("admin.contests.create")}
          </Button>
        </div>
      </form>

      {editing && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        >
          <ContestForm
            key={editing === "new" ? "new" : editing.id}
            initial={editing === "new" ? null : editing}
            onSaved={saved}
            onCancel={() => setEditing(null)}
          />
        </Dialog>
      )}

      {state.status === "loading" ? <p className="p-4 text-sm text-soj-muted">{t("admin.loading")}</p> : null}
      {state.status === "error" ? <p className="p-4 text-sm text-soj-danger">{state.message}</p> : null}
      {state.status === "ready" && state.contests.length === 0 ? (
        <EmptyState title={t("admin.contests.empty")} compact />
      ) : null}
      {state.status === "ready" && state.contests.length > 0 ? (
        <AdminTable>
          <TableHead sticky>
            <TableRow>
              <TableHeaderCell>{t("admin.contests.titleField")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.status")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.contests.visibility")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.contests.startAt")}</TableHeaderCell>
              <TableHeaderCell className="text-right">{t("admin.actions")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <tbody>
            {state.contests.map((contest) => (
              <TableRow key={contest.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="rounded-soj-md bg-soj-accent/8 p-2.5 text-soj-accent">
                      <CalendarDays size={19} />
                    </span>
                    <div>
                      <p className="text-[15px] font-semibold wrap-anywhere text-soj-text">{contest.title}</p>
                      <span className="mt-0.5 block font-mono text-xs text-soj-faint">#{contest.id}</span>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusPill
                    tone={contest.status === "running" ? "success" : contest.status === "published" ? "accent" : "neutral"}
                    withDot={contest.status === "running"}
                  >
                    {t(contestStatusKey(contest.status))}
                  </StatusPill>
                </TableCell>
                <TableCell className="text-xs text-soj-muted">
                  {contest.visibility === "private" ? t("authoring.visibility.private") : t("authoring.visibility.public")}
                </TableCell>
                <TableCell className="text-[13px] text-soj-muted">
                  <time dateTime={contest.startsAt}>{contestDate(contest.startsAt, locale)}</time>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <HistoryLink type="contest" id={contest.id} />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditing(contest);
                      }}
                    >
                      <SquarePen size={14} />
                      {t("admin.contests.edit")}
                    </Button>
                    <ArchiveContestButton contest={contest} onArchived={() => setReloadToken((token) => token + 1)} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </tbody>
        </AdminTable>
      ) : null}
      {state.status === "ready" ? (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={state.total}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPage(1);
            setPageSize(size);
          }}
        />
      ) : null}
    </div>
  );
}
