"use client";

import { useState } from "react";
import { PermissionGate } from "@/components/auth/permission-gate";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { ArrowRight, ArrowUpRight, ChevronDown, History, Plus, RefreshCw, SquareTerminal } from "@/components/icons";
import { moduleIcons } from "@/components/layout/module-icons";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { createBrowserApiClient } from "@/lib/api/client";
import type { AuditObjectType } from "@/lib/api/types";
import { actionKey, formatTime, historyPath, objectLabel, PermissionDiff } from "../audit/event";
import { type AdminModule, adminModulePermissions, visibleAdminModules } from "../modules";
import shell from "./admin-shell.module.css";
import styles from "./admin-overview.module.css";

export function AdminOverview() {
  const { can, user } = useAuth();
  const { t } = useI18n();
  const [revision, refresh] = useState(0);
  const totals = visibleAdminModules(can).filter(({ key }) => key !== "languages" && key !== "audit");
  const audit = can("audit.read");
  const languages = can("system.manage");

  return (
    <PermissionGate anyOf={adminModulePermissions()}>
      <div className="mb-6 flex items-center justify-between gap-3">
        <h2 className={shell.title}>{t("admin.overview.title")}</h2>
        {(audit || languages || totals.some((item) => item.permission !== "contest.create")) && (
          <Button variant="outline" size="sm" onClick={() => refresh((value) => value + 1)}>
            <RefreshCw size={15} />
            {t("admin.refresh")}
          </Button>
        )}
      </div>
      <div className="grid gap-5" key={`${user?.id}:${revision}`}>
        {totals.length > 0 && (
          <Panel className={styles.stats}>
            {totals.map((item) => (
              <Metric key={item.permission} item={item} />
            ))}
          </Panel>
        )}
        {(audit || languages) && (
          <div className={audit && languages ? styles.split : "min-w-0"}>
            {audit && <ActivityFeed />}
            {languages && <Runtimes />}
          </div>
        )}
      </div>
    </PermissionGate>
  );
}

// Only mounted for a module the viewer can open. Creation alone never permits a list read.
function Metric({ item }: { item: AdminModule }) {
  const { t } = useI18n();
  const Icon = moduleIcons[item.key];
  return (
    <LocalizedLink className={styles.metric} href={item.path}>
      <span>
        <Icon size={17} />
        {t(item.labelKey)}
        <ArrowUpRight size={15} className="ml-auto" />
      </span>
      {item.permission === "contest.create" ? <Plus size={28} /> : <Total item={item} />}
      <p>{t(item.descriptionKey)}</p>
    </LocalizedLink>
  );
}

function Total({ item }: { item: AdminModule }) {
  const { t, locale } = useI18n();
  const data = useAuthedData(async () => {
    const { admin } = createBrowserApiClient();
    const query = { page: 1, pageSize: 1 };
    switch (item.key) {
      case "problems":
        return (await admin.problems.list(query)).total;
      case "contests":
        return (await admin.contests.list(query)).total;
      case "users":
        return (await admin.listUsers(query)).total;
      case "roles":
        return (await admin.rolePermissions()).roles.length;
    }
  });
  if (data.status === "loading") return <div className={styles.placeholder} aria-label={t("admin.loading")} />;
  if (data.status !== "ready" || data.data === undefined) return <p>{t("admin.overview.unavailable")}</p>;
  return <strong>{data.data.toLocaleString(locale)}</strong>;
}

function SectionNotice({ loading }: { loading: boolean }) {
  const { t } = useI18n();
  return (
    <p role="status" className="p-6 text-sm text-soj-muted">
      {t(loading ? "admin.loading" : "admin.overview.unavailable")}
    </p>
  );
}

const auditIcons = {
  user: "users",
  role: "roles",
  problem: "problems",
  contest: "contests",
  language: "languages",
} as const satisfies Record<AuditObjectType, keyof typeof moduleIcons>;

function ActivityFeed() {
  const { t, locale } = useI18n();
  const activity = useAuthedData(() => createBrowserApiClient().admin.audit.list({ page: 1, pageSize: 6 }));
  const [expanded, setExpanded] = useState<number | null>();
  const events = activity.status === "ready" ? activity.data.items : [];
  const selected = expanded === undefined ? events[0]?.id : expanded;

  return (
    <Panel className="min-w-0">
      <header className={styles.heading}>
        <h3>
          <History size={18} />
          {t("admin.overview.activity")}
        </h3>
        <LocalizedLink href="/admin/audit">
          {t("admin.overview.open")}
          <ArrowRight size={15} />
        </LocalizedLink>
      </header>
      {activity.status !== "ready" ? (
        <SectionNotice loading={activity.status === "loading"} />
      ) : !events.length ? (
        <p className="p-6 text-sm text-soj-muted">{t("admin.audit.empty")}</p>
      ) : (
        <ol className={styles.feed}>
          {events.map((event) => {
            const Icon = moduleIcons[auditIcons[event.objectType]];
            const open = selected === event.id;
            return (
              <li key={event.id}>
                <button type="button" aria-expanded={open} onClick={() => setExpanded(open ? null : event.id)}>
                  <span className={styles.emblem}>
                    <Icon size={17} />
                  </span>
                  <span className={styles.event}>
                    <strong>{t(actionKey(event.action))}</strong>
                    <span>
                      {event.actorUsername ?? (event.actorUserId != null ? `#${event.actorUserId}` : "—")} ·{" "}
                      {objectLabel(event, t)}
                    </span>
                  </span>
                  <time dateTime={event.createdAt}>{formatTime(event.createdAt, locale)}</time>
                  <ChevronDown size={15} />
                </button>
                {open && (
                  <div className={styles.detail}>
                    {event.reason && <p>{event.reason}</p>}
                    <PermissionDiff event={event} t={t} />
                    <LocalizedLink href={historyPath(event.objectType, event.objectId)}>
                      {t("admin.overview.auditObject")}
                      <ArrowUpRight size={13} />
                    </LocalizedLink>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

function Runtimes() {
  const { t } = useI18n();
  const state = useAuthedData(async () => {
    const { languages } = createBrowserApiClient().admin;
    const { items, total } = await languages.list({ page: 1, pageSize: 20 });
    const enabled =
      total > items.length
        ? (await languages.list({ enabled: true, page: 1, pageSize: 1 })).total
        : items.filter((item) => item.enabled).length;
    return { items, total, enabled };
  });

  return (
    <Panel className="min-w-0">
      <header className={styles.heading}>
        <h3>
          <SquareTerminal size={18} />
          {t("admin.overview.runtimes")}
        </h3>
        <LocalizedLink href="/admin/languages">
          {t("admin.tab.languages")}
          <ArrowRight size={15} />
        </LocalizedLink>
      </header>
      {state.status !== "ready" ? (
        <SectionNotice loading={state.status === "loading"} />
      ) : (
        <div className={styles.runtime}>
          <div className={styles.meter}>
            <div>
              <p>{t("admin.overview.enabled")}</p>
              <strong>{state.data.enabled}</strong> / {state.data.total}
            </div>
            <svg viewBox="0 0 130 70" aria-hidden>
              {Array.from({ length: 35 }, (_, index) => (
                <path
                  key={index}
                  transform={`rotate(${(index * 180) / 34 - 90} 65 65)`}
                  d="M65 5v13"
                  strokeLinecap="round"
                  strokeWidth="4"
                  stroke={
                    index < Math.round((35 * state.data.enabled) / (state.data.total || 1))
                      ? "var(--color-soj-success)"
                      : "var(--color-soj-line)"
                  }
                />
              ))}
            </svg>
          </div>
          <ul>
            {state.data.items.map((language) => (
              <li key={language.id}>
                <span>{language.name}</span>
                <span data-on={language.enabled}>
                  {t(language.enabled ? "admin.languages.enabled" : "admin.languages.disabled")}
                </span>
              </li>
            ))}
          </ul>
          {state.data.items.length < state.data.total && (
            <p className="text-xs text-soj-muted">{t("admin.overview.partial", { count: state.data.items.length })}</p>
          )}
        </div>
      )}
    </Panel>
  );
}
