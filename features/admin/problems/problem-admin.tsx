"use client";

import { toast } from "sonner";
import { FormEvent, useEffect, useState } from "react";
import { SearchField } from "@/components/ui/search-field";
import { Globe2, LockKeyhole, SlidersHorizontal, UserRound } from "@/components/icons";
import { PermissionGate } from "@/components/auth/permission-gate";
import { useI18n } from "@/components/providers/i18n-provider";
import { StatusPill } from "@/components/soj/status-pill";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FilterStrip } from "@/components/ui/filter-strip";
import { HistoryLink } from "@/features/admin/audit/history-link";
import { AdminTable } from "@/features/admin/console/admin-table";
import { TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { createBrowserApiClient } from "@/lib/api/client";
import type { AuthoringProblem, ProblemPublicationStatus, ProblemVisibility } from "@/lib/api/types";
import type { MessageKey } from "@/lib/i18n/messages";
import { archiveAdminProblem, listAdminProblems, restoreAdminProblem } from "./api";

type ListState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; problems: AuthoringProblem[]; total: number };

const DEFAULT_PAGE_SIZE = 20;

type FilterState = {
  keyword: string;
  status: ProblemPublicationStatus | "all";
  owner: string;
  visibility: ProblemVisibility | "all";
  tag: string;
};

const emptyFilter: FilterState = { keyword: "", status: "all", owner: "", visibility: "all", tag: "" };

const publicationStatuses: ProblemPublicationStatus[] = ["draft", "in_review", "changes_requested", "published"];
const visibilities: ProblemVisibility[] = ["public", "private", "contest_only"];

export function ProblemAdmin() {
  const { t } = useI18n();

  return (
    <PermissionGate anyOf={["problem.manage_all"]}>
      <Panel variant="flush" aria-label={t("admin.problems.title")}>
        <PanelHeader title={t("admin.problems.title")} />
        <PanelBody className="p-0">
          <ProblemBoard />
        </PanelBody>
      </Panel>
    </PermissionGate>
  );
}

function ProblemBoard() {
  const { t } = useI18n();
  const [advanced, setAdvanced] = useState(false);
  const [draft, setDraft] = useState<FilterState>(emptyFilter);
  const [applied, setApplied] = useState<FilterState>(emptyFilter);
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;

    async function start() {
      try {
        const result = await listAdminProblems(
          {
            keyword: applied.keyword.trim() || undefined,
            status: applied.status === "all" ? undefined : applied.status,
            owner: applied.owner.trim() || undefined,
            visibility: applied.visibility === "all" ? undefined : applied.visibility,
            tagId: applied.tag ? Number(applied.tag) : undefined,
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
        setState({ status: "ready", problems: result.items, total: result.total });
      } catch (cause) {
        if (active) setState({ status: "error", message: cause instanceof Error ? cause.message : t("admin.failed") });
      }
    }

    void start();
    return () => {
      active = false;
    };
  }, [applied, page, pageSize, reloadToken, t]);

  function submitFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setApplied(draft);
  }

  async function toggleArchive(problem: AuthoringProblem) {
    setPendingId(problem.id);
    try {
      if (problem.deletedAt) {
        await restoreAdminProblem(problem.id, createBrowserApiClient());
        toast.success(t("admin.problems.restored"));
      } else {
        await archiveAdminProblem(problem.id, createBrowserApiClient());
        toast.success(t("admin.problems.archived"));
      }
      setReloadToken((token) => token + 1);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("admin.problems.failed"));
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div>
      <form onSubmit={submitFilter} className="grid gap-4 border-b border-soj-line px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <FilterStrip
            label={t("admin.status")}
            value={draft.status}
            options={["all", ...publicationStatuses] as const}
            onChange={(status) => {
              const next = { ...draft, status };
              setDraft(next);
              setPage(1);
              setApplied(next);
            }}
          >
            {(status) => t(status === "all" ? "admin.filters.all" : publicationStatusKey(status))}
          </FilterStrip>
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 max-md:basis-full max-[420px]:flex-col max-[420px]:items-stretch">
            <SearchField
              wrapperClassName="min-w-0 flex-1 md:min-w-40 md:max-w-[320px]"
              name="admin-problem-keyword"
              label={t("admin.problems.keyword")}
              value={draft.keyword}
              onChange={(event) => setDraft((current) => ({ ...current, keyword: event.target.value }))}
            />

            <Button
              type="button"
              aria-expanded={advanced}
              aria-controls="more-problem-filters"
              variant="outline"
              onClick={() => setAdvanced(!advanced)}
            >
              <SlidersHorizontal size={15} />
              {t("admin.filters.advanced")}
              {(draft.tag || draft.owner || draft.visibility !== "all") && (
                <span className="size-1.5 rounded-full bg-soj-accent" />
              )}
            </Button>
            <Button type="submit" variant="secondary">
              {t("admin.filter")}
            </Button>
          </div>
        </div>
        <div hidden={!advanced} id="more-problem-filters">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.7fr_auto] items-end gap-4 [&_input]:h-10">
            <Input
              name="admin-problem-owner"
              label={t("admin.problems.owner")}
              placeholder={t("admin.problems.ownerPlaceholder")}
              value={draft.owner}
              onChange={(event) => setDraft((current) => ({ ...current, owner: event.target.value }))}
            />
            <div className="grid content-end gap-2">
              <span className="text-sm text-soj-text">{t("admin.problems.visibility")}</span>
              <Select
                value={draft.visibility}
                onValueChange={(value) =>
                  setDraft((current) => ({ ...current, visibility: value as FilterState["visibility"] }))
                }
              >
                <SelectTrigger className="w-full" aria-label={t("admin.problems.visibility")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("admin.problems.allVisibilities")}</SelectItem>
                  {visibilities.map((visibility) => (
                    <SelectItem key={visibility} value={visibility}>
                      {t(visibilityKey(visibility))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Input
              name="admin-problem-tag"
              type="number"
              min={1}
              step={1}
              label={t("admin.problems.tag")}
              value={draft.tag}
              onChange={(event) => setDraft((current) => ({ ...current, tag: event.target.value }))}
            />

            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setDraft(emptyFilter);
                setPage(1);
                setApplied(emptyFilter);
              }}
            >
              {t("admin.reset")}
            </Button>
          </div>
        </div>
      </form>

      {state.status === "loading" ? <p className="p-4 text-sm text-soj-muted">{t("admin.loading")}</p> : null}
      {state.status === "error" ? <p className="p-4 text-sm text-soj-danger">{state.message}</p> : null}
      {state.status === "ready" && state.problems.length === 0 ? (
        <EmptyState title={t("admin.empty")} compact />
      ) : null}
      {state.status === "ready" && state.problems.length > 0 ? (
        <AdminTable>
          <TableHead sticky>
            <TableRow>
              <TableHeaderCell>{t("admin.problems.problem")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.problems.owner")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.status")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.problems.visibility")}</TableHeaderCell>
              <TableHeaderCell className="text-right">{t("admin.actions")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <tbody>
            {state.problems.map((problem) => (
              <TableRow key={problem.id}>
                <TableCell>
                  <span className="text-[15px] font-semibold wrap-anywhere text-soj-text">{problem.title}</span>
                  <span className="mt-0.5 block font-mono text-xs text-soj-faint">
                    P{problem.id}
                    {problem.tags.map((tag) => (
                      <button
                        type="button"
                        className="ml-2 rounded-soj-sm bg-soj-surface px-1.5 py-0.5 hover:text-soj-accent"
                        key={tag.id}
                        onClick={() => {
                          const next = { ...draft, tag: String(tag.id) };
                          setAdvanced(true);
                          setDraft(next);
                          setPage(1);
                          setApplied(next);
                        }}
                      >
                        {tag.name} #{tag.id}
                      </button>
                    ))}
                  </span>
                </TableCell>
                <TableCell className="font-mono text-[13px] text-soj-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound size={14} />#{problem.ownerUserId}
                  </span>
                </TableCell>
                <TableCell>
                  <StatusPill tone={publicationTone(problem.publicationStatus)}>
                    {t(publicationStatusKey(problem.publicationStatus))}
                  </StatusPill>
                  {problem.deletedAt ? <StatusPill tone="danger">{t("admin.problems.deleted")}</StatusPill> : null}
                </TableCell>
                <TableCell className="text-[13px] text-soj-muted">
                  <span className="inline-flex items-center gap-2">
                    {problem.visibility === "public" ? <Globe2 size={15} /> : <LockKeyhole size={15} />}
                    {t(visibilityKey(problem.visibility))}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <HistoryLink type="problem" id={problem.id} />
                    <Button
                      type="button"
                      variant={problem.deletedAt ? "solid" : "outline"}
                      className={problem.deletedAt ? undefined : "hover:border-soj-danger/30 hover:text-soj-danger"}
                      size="sm"
                      loading={pendingId === problem.id}
                      onClick={() => void toggleArchive(problem)}
                    >
                      {problem.deletedAt ? t("admin.problems.restore") : t("admin.problems.archive")}
                    </Button>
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

function publicationStatusKey(status: ProblemPublicationStatus): MessageKey {
  switch (status) {
    case "draft":
      return "authoring.publicationStatus.draft";
    case "in_review":
      return "authoring.publicationStatus.inReview";
    case "changes_requested":
      return "authoring.publicationStatus.changesRequested";
    case "published":
      return "authoring.publicationStatus.published";
  }
}

function visibilityKey(visibility: ProblemVisibility): MessageKey {
  switch (visibility) {
    case "private":
      return "authoring.visibility.private";
    case "public":
      return "authoring.visibility.public";
    case "contest_only":
      return "authoring.visibility.contestOnly";
  }
}

function publicationTone(status: ProblemPublicationStatus) {
  switch (status) {
    case "published":
      return "success" as const;
    case "in_review":
    case "changes_requested":
      return "warning" as const;
    default:
      return "neutral" as const;
  }
}
