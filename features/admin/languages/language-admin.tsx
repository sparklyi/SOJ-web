"use client";

import { toast } from "sonner";
import { useEffect, useState } from "react";
import { PermissionGate } from "@/components/auth/permission-gate";
import { useI18n } from "@/components/providers/i18n-provider";
import { Clock3, Cpu, CodeXml } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { FilterStrip } from "@/components/ui/filter-strip";
import { HistoryLink } from "@/features/admin/audit/history-link";
import { AdminTable } from "@/features/admin/console/admin-table";
import { TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { createBrowserApiClient } from "@/lib/api/client";
import type { JudgeLanguage } from "@/lib/api/types";
import { listAdminLanguages, updateAdminLanguage } from "./api";

type ListState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; languages: JudgeLanguage[]; total: number };

const DEFAULT_PAGE_SIZE = 20;

export function LanguageAdmin() {
  const { t } = useI18n();

  return (
    <PermissionGate anyOf={["system.manage"]}>
      <Panel variant="flush" aria-label={t("admin.languages.title")}>
        <PanelHeader title={t("admin.languages.title")} description={t("admin.languages.description")} />
        <PanelBody className="p-0">
          <LanguageTable />
        </PanelBody>
      </Panel>
    </PermissionGate>
  );
}

function LanguageTable() {
  const { t } = useI18n();
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filter, setFilter] = useState<"all" | "enabled" | "disabled">("all");
  const [revision, reload] = useState(0);
  const [pendingId, setPendingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    async function start() {
      try {
        const result = await listAdminLanguages(
          page,
          pageSize,
          createBrowserApiClient(),
          filter === "all" ? undefined : filter === "enabled",
        );
        if (!active) return;
        if (result.items.length === 0 && result.total > 0 && page > 1) {
          setPage((current) => current - 1);
          return;
        }
        setState({ status: "ready", languages: result.items, total: result.total });
      } catch (cause) {
        if (active) setState({ status: "error", message: cause instanceof Error ? cause.message : t("admin.failed") });
      }
    }

    void start();
    return () => {
      active = false;
    };
  }, [page, pageSize, filter, revision, t]);

  async function toggle(language: JudgeLanguage) {
    setPendingId(language.id);
    try {
      const updated = await updateAdminLanguage(language.id, { enabled: !language.enabled }, createBrowserApiClient());
      setState((current) =>
        current.status === "ready"
          ? {
              status: "ready",
              total: current.total,
              languages: current.languages.map((item) => (item.id === updated.id ? updated : item)),
            }
          : current,
      );
      if (filter !== "all") reload((value) => value + 1);
      toast.success(t("admin.languages.updated"));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("admin.languages.failed"));
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div>
      <div className="border-b border-soj-line px-5 py-3">
        <FilterStrip
          label={t("admin.status")}
          value={filter}
          options={["all", "enabled", "disabled"] as const}
          onChange={(next) => {
            setFilter(next);
            setPage(1);
          }}
        >
          {(value) => t(value === "all" ? "admin.filters.all" : `admin.languages.filter.${value}`)}
        </FilterStrip>
      </div>
      {state.status === "loading" && <p className="p-4 text-sm text-soj-muted">{t("admin.loading")}</p>}
      {state.status === "error" && <p className="p-4 text-sm text-soj-danger">{state.message}</p>}
      {state.status === "ready" && !state.languages.length && <EmptyState title={t("admin.empty")} compact />}
      {state.status === "ready" && state.languages.length > 0 && (
        <AdminTable>
          <TableHead sticky>
            <TableRow>
              <TableHeaderCell>{t("admin.languages.name")}</TableHeaderCell>
              <TableHeaderCell>{t("admin.languages.limits")}</TableHeaderCell>
              <TableHeaderCell className="text-right">{t("admin.status")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <tbody>
            {state.languages.map((language) => (
              <TableRow key={language.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-soj-md bg-soj-accent/8 text-soj-accent">
                      <CodeXml size={18} />
                    </span>
                    <div>
                      <span className="text-[15px] font-semibold">{language.name}</span>
                      <span className="block font-mono text-xs text-soj-faint">{language.slug}</span>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-[13px] text-soj-muted">
                  <span className="inline-flex min-w-[118px] items-center gap-2">
                    <Clock3 size={15} />
                    {language.timeLimitMs} ms
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Cpu size={15} />
                    {Math.round(language.memoryLimitKb / 1024)} MB
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-3">
                    <HistoryLink type="language" id={language.id} />
                    <Button
                      type="button"
                      variant="ghost"
                      aria-label={t(language.enabled ? "admin.languages.disable" : "admin.languages.enable")}
                      aria-pressed={language.enabled}
                      className="gap-3 px-1.5 text-[13px] aria-pressed:text-soj-success"
                      loading={pendingId === language.id}
                      disabled={pendingId !== null}
                      onClick={() => void toggle(language)}
                    >
                      {language.enabled ? t("admin.languages.enabled") : t("admin.languages.disabled")}
                      <span
                        className={
                          language.enabled ? "rounded-full bg-soj-action p-1" : "rounded-full bg-soj-line-strong p-1"
                        }
                        aria-hidden
                      >
                        <span className="block w-8">
                          <span
                            className={`block size-4 rounded-full transition-transform ${language.enabled ? "translate-x-4 bg-[var(--soj-action-label)]" : "bg-soj-bg-raised"}`}
                          />
                        </span>
                      </span>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </tbody>
        </AdminTable>
      )}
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
