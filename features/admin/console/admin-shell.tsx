"use client";

import { type ReactNode, useState } from "react";
import { Check, ChevronDown, LayoutDashboard, PanelLeft, RowsCompact } from "@/components/icons";
import { useCompactLayout } from "@/components/layout/use-compact-layout";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { moduleIcons } from "@/components/layout/module-icons";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { visibleAdminModules } from "../modules";
import styles from "./admin-shell.module.css";

const groups = {
  resources: ["problems", "contests", "languages"],
  access: ["users", "roles", "audit"],
} as const;

export function AdminShell({ active, children }: { active: string; children: ReactNode }) {
  const { can } = useAuth();
  const { t } = useI18n();
  const modules = visibleAdminModules(can);
  const narrow = useCompactLayout();
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const collapsed = !narrow && railCollapsed;
  const [compact, setCompact] = useState(false);
  const expanded = narrow ? open : !collapsed;
  const toggleLabel = t(expanded ? "admin.nav.collapse" : "admin.nav.expand");

  return (
    <PageShell className="py-7">
      {!modules.length ? (
        children
      ) : (
        <div className={styles.workspace} data-collapsed={collapsed} data-compact={compact}>
          <aside className={styles.rail} data-open={open}>
            <div className={styles.heading}>
              <h1 data-rail-title className={collapsed ? "sr-only" : undefined}>{t("admin.title")}</h1>
              <button
                type="button"
                aria-label={toggleLabel}
                title={toggleLabel}
                aria-expanded={expanded}
                aria-controls="admin-nav"
                onClick={() => narrow ? setOpen(!open) : setRailCollapsed(!railCollapsed)}
              >
                {narrow ? (
                  <>{t(modules.find((item) => item.key === active)?.labelKey ?? "admin.tab.overview")}
                    <ChevronDown size={16} className={open ? "rotate-180" : undefined} />
                  </>
                ) : <PanelLeft size={18} className={collapsed ? "rotate-180" : undefined} />}
              </button>
            </div>
            <nav id="admin-nav" aria-label={t("admin.title")}>
              <LocalizedLink
                href="/admin"
                onClick={() => setOpen(false)}
                title={t("admin.tab.overview")}
                aria-current={active === "overview" ? "page" : undefined}
              >
                <LayoutDashboard size={18} />
                <span>{t("admin.tab.overview")}</span>
              </LocalizedLink>
              {(["resources", "access"] as const).map((group) => {
                const items = groups[group].flatMap((key) => modules.filter((item) => item.key === key));
                if (!items.length) return null;
                return (
                  <div key={group} className={styles.group}>
                    <p>{t(`admin.nav.${group}`)}</p>
                    {items.map(({ key, path, labelKey }) => {
                      const Icon = moduleIcons[key];
                      return (
                        <LocalizedLink
                          key={key}
                          href={path}
                          onClick={() => setOpen(false)}
                          title={t(labelKey)}
                          aria-current={active === key ? "page" : undefined}
                        >
                          <Icon size={18} />
                          <span>{t(labelKey)}</span>
                        </LocalizedLink>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
            {active !== "overview" &&
              modules.some((item) => item.key === active && item.permission !== "contest.create") && (
                <div className={styles.settings}>
                  <button
                    type="button"
                    aria-pressed={compact}
                    onClick={() => setCompact(!compact)}
                    title={t("admin.nav.compact")}
                  >
                    <RowsCompact size={18} />
                    <span>{t("admin.nav.compact")}</span>
                    {compact && !collapsed && <Check className="ml-auto" size={15} />}
                  </button>
                </div>
              )}
          </aside>
          <div className={styles.content} key={active}>
            {children}
          </div>
        </div>
      )}
    </PageShell>
  );
}
