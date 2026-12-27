"use client";

import { useSearchParams } from "next/navigation";
import { FilterStrip } from "@/components/ui/filter-strip";
import { SlidersHorizontal } from "@/components/icons";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { PermissionGate } from "@/components/auth/permission-gate";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminTable } from "@/features/admin/console/admin-table";
import { TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { createBrowserApiClient } from "@/lib/api/client";
import type { AuditAction, AuditEvent, AuditObjectType } from "@/lib/api/types";
import { actionKey, objectLabel, objectTypeKey, PermissionDiff, formatTime } from "./event";
import { listAuditEvents } from "./api";

type ListState =
  { status: "loading" } | { status: "error"; message: string } | { status: "ready"; events: AuditEvent[]; total: number };

const DEFAULT_PAGE_SIZE = 20;

type FilterState = {
  objectType: AuditObjectType | "all";
  objectId: string;
  actorId: string;
  action: AuditAction | "all";
};

const emptyFilter: FilterState = { objectType: "all", objectId: "", actorId: "", action: "all" };

const objectTypes: AuditObjectType[] = ["user", "language", "problem", "contest", "role"];
const actions: AuditAction[] = [
  "user.role.granted",
  "user.role.revoked",
  "user.disabled",
  "user.enabled",
  "user.deleted",
  "user.updated",
  "user.restored",
  "contest.role.granted",
  "contest.role.revoked",
  "language.enabled",
  "language.disabled",
  "problem.archived",
  "problem.restored",
  "contest.archived",
  "role.permissions.updated",
];

export function AuditLog() {
  const { t } = useI18n();

  return (
    <PermissionGate anyOf={["audit.read"]}>
      <Panel variant="flush" aria-label={t("admin.audit.title")}>
        <PanelHeader title={t("admin.audit.title")} />
        <PanelBody className="p-0">
          <Suspense fallback={<p className="p-5 text-sm text-soj-muted">{t("admin.loading")}</p>}>
            <AuditView />
          </Suspense>
        </PanelBody>
      </Panel>
    </PermissionGate>
  );
}

function AuditView() {
  const query = useSearchParams();
  const applied: FilterState = {
    objectType: objectTypes.find((type) => type === query.get("objectType")) ?? "all",
    objectId: query.get("objectId") ?? "",
    actorId: query.get("actorId") ?? "",
    action: actions.find((action) => action === query.get("action")) ?? "all",
  };
  return <AuditBoard key={query.toString()} initial={applied} />;
}

function validId(id: string) {
  return !id || (/^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)));
}

function AuditBoard({ initial }: { initial: FilterState }) {
  const { locale, t } = useI18n();
  const [draft, setDraft] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const filterCount = Number(Boolean(draft.objectId)) + Number(Boolean(draft.actorId)) + Number(draft.action !== "all");
  const [advanced, setAdvanced] = useState(filterCount > 0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [state, setState] = useState<ListState>({ status: "loading" });

  useEffect(() => {
    if (!validId(applied.objectId) || !validId(applied.actorId)) return;
    let active = true;

    async function start() {
      try {
        const result = await listAuditEvents(
          {
            objectType: applied.objectType === "all" ? undefined : applied.objectType,
            objectId: applied.objectId.trim() ? Number(applied.objectId) : undefined,
            actorId: applied.actorId.trim() ? Number(applied.actorId) : undefined,
            action: applied.action === "all" ? undefined : applied.action,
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
        setState({ status: "ready", events: result.items, total: result.total });
      } catch (cause) {
        if (active) setState({ status: "error", message: cause instanceof Error ? cause.message : t("admin.failed") });
      }
    }

    void start();
    return () => {
      active = false;
    };
  }, [applied, page, pageSize, t]);

  function apply(next: FilterState) {
    if (!validId(next.objectId) || !validId(next.actorId)) {
      setAdvanced(true);
      return;
    }
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(next)) {
      if (value && value !== "all") url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
    else {
      setPage(1);
      setDraft(next);
      setApplied({ ...next });
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply(draft);
  }

  return (
    <div>
      <form onSubmit={submit} className="grid gap-4 border-b border-soj-line px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterStrip
            label={t("admin.audit.objectType")}
            value={draft.objectType}
            options={["all", ...objectTypes] as const}
            onChange={(objectType) => apply({ ...emptyFilter, objectType, actorId: draft.actorId })}
          >
            {(value) => t(value === "all" ? "admin.filters.all" : objectTypeKey(value))}
          </FilterStrip>
          <div className="flex items-center gap-2">
            {(filterCount > 0 || draft.objectType !== "all") && (
              <Button type="button" variant="ghost" onClick={() => apply(emptyFilter)}>
                {t("admin.reset")}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              aria-expanded={advanced}
              aria-controls="audit-details"
              onClick={() => setAdvanced(!advanced)}
            >
              <SlidersHorizontal size={15} />
              {t("admin.filters.advanced")}
              {filterCount > 0 && <span className="text-soj-accent">{filterCount}</span>}
            </Button>
          </div>
        </div>
        <div id="audit-details" hidden={!advanced}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.55fr_auto] items-start gap-4 [&_input]:h-10">
            <Input
              name="admin-audit-object-id"
              label={t("admin.audit.objectId")}
              inputMode="numeric"
              error={!validId(draft.objectId) ? t("admin.filters.id") : undefined}
              value={draft.objectId}
              onChange={(event) => setDraft((current) => ({ ...current, objectId: event.target.value }))}
            />
            <Input
              name="admin-audit-actor-id"
              label={t("admin.audit.actorId")}
              inputMode="numeric"
              error={!validId(draft.actorId) ? t("admin.filters.id") : undefined}
              value={draft.actorId}
              onChange={(event) => setDraft((current) => ({ ...current, actorId: event.target.value }))}
            />
            <div className="grid content-end gap-2">
              <span className="text-sm text-soj-text">{t("admin.audit.action")}</span>
              <Select
                value={draft.action}
                onValueChange={(value) => setDraft((current) => ({ ...current, action: value as FilterState["action"] }))}
              >
                <SelectTrigger className="w-full" aria-label={t("admin.audit.action")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("admin.audit.allActions")}</SelectItem>
                  {actions.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(actionKey(value))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button className="sm:mt-7" type="submit" variant="secondary">
              {t("admin.filter")}
            </Button>
          </div>
        </div>
      </form>

      {state.status === "loading" && validId(applied.objectId) && validId(applied.actorId) ? (
        <p className="p-4 text-sm text-soj-muted">{t("admin.loading")}</p>
      ) : null}
      {state.status === "error" ? <p className="p-4 text-sm text-soj-danger">{state.message}</p> : null}
      {state.status === "ready" && state.events.length === 0 ? <EmptyState title={t("admin.audit.empty")} compact /> : null}
      {state.status === "ready" && state.events.length > 0 ? (
        <AdminTable layout="audit">
          <TableHead sticky>
            <TableRow>
              <TableHeaderCell>{t("admin.audit.time")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.audit.operator")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.audit.action")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.audit.object")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.audit.reason")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <tbody>
            {state.events.map((event) => (
              <TableRow key={event.id}>
                <TableCell className="whitespace-nowrap font-mono text-xs text-soj-muted">
                  {formatTime(event.createdAt, locale)}
                </TableCell>
                <TableCell className="text-sm font-medium text-soj-text">
                  {event.actorUserId != null ? (
                    <button
                      type="button"
                      className="wrap-anywhere hover:text-soj-accent"
                      title={t("admin.overview.auditActor")}
                      onClick={() => apply({ ...emptyFilter, actorId: String(event.actorUserId) })}
                    >
                      {event.actorUsername ?? `#${event.actorUserId}`}
                    </button>
                  ) : (
                    (event.actorUsername ?? "—")
                  )}
                </TableCell>
                <TableCell className="text-sm font-medium text-soj-text">{t(actionKey(event.action))}</TableCell>
                <TableCell className="font-mono text-xs text-soj-muted">
                  <button
                    type="button"
                    className="text-start hover:text-soj-accent"
                    title={t("admin.overview.auditObject")}
                    onClick={() => apply({ ...emptyFilter, objectType: event.objectType, objectId: String(event.objectId) })}
                  >
                    {objectLabel(event, t)}
                  </button>
                  <PermissionDiff event={event} t={t} />
                </TableCell>
                <TableCell className="max-w-[325px] text-[13px] leading-5 wrap-anywhere text-soj-muted">
                  {event.reason ?? "—"}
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
