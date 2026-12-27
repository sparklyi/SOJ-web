"use client";

import { type ReactNode, useState } from "react";
import { Check, LayoutDashboard, PanelLeft, RowsCompact } from "@/components/icons";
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
  const [collapsed, setCollapsed] = useState(false);
  const [compact, setCompact] = useState(false);
  const toggleLabel = t(collapsed ? "admin.nav.expand" : "admin.nav.collapse");

  return (
    <PageShell className="py-7">
      {!modules.length ? (
        children
      ) : (
        <div className={styles.workspace} data-collapsed={collapsed} data-compact={compact}>
          <aside className={styles.rail}>
            <div className={styles.heading}>
              <h1 data-rail-title className={collapsed ? "sr-only" : undefined}>{t("admin.title")}</h1>
              <button
                type="button"
                aria-label={toggleLabel}
                title={toggleLabel}
                aria-expanded={!collapsed}
                aria-controls="admin-nav"
                onClick={() => setCollapsed(!collapsed)}
              >
                <PanelLeft size={18} className={collapsed ? "rotate-180" : undefined} />
              </button>
            </div>
            <nav id="admin-nav" aria-label={t("admin.title")}>
              <LocalizedLink
                href="/admin"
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
