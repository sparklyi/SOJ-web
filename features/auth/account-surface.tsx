"use client";

import { type ReactNode } from "react";
import { ArrowRight, History, Settings2, UserRound } from "@/components/icons";
import { roleLabel } from "@/components/auth/permission-gate";
import { SessionGate } from "@/components/auth/session-gate";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { Panel } from "@/components/ui/panel";

type AccountSurfaceProps = {
  page: "me" | "settings";
  children: ReactNode;
};

export function AccountSurface({ page, children }: AccountSurfaceProps) {
  const { t } = useI18n();
  const { user } = useAuth();
  const isSettings = page === "settings";
  const links = [
    { href: "/submissions", icon: History, label: t("nav.account.submissions") },
    isSettings
      ? { href: "/me", icon: UserRound, label: t("auth.me.title") }
      : { href: "/settings", icon: Settings2, label: t("auth.settings.title") },
  ];

  return (
    <PageShell icon={isSettings ? Settings2 : UserRound} title={t(`auth.${page}.title`)}>
      <SessionGate heading="h2">
        {user && (
          <div className="grid grid-cols-[minmax(280px,28%)_minmax(0,1fr)] items-start gap-6">
            <Panel className="px-6 py-7" aria-label={t("auth.settings.profile")}>
              <div className="flex items-center gap-4">
                <span
                  className="grid size-14 shrink-0 place-items-center rounded-full bg-soj-accent/10 font-display text-2xl font-semibold text-soj-accent"
                  aria-hidden
                >
                  {Array.from(user.displayName || user.handle)[0]?.toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xl font-semibold">{user.displayName}</p>
                  <p className="mt-1 text-[13px] text-soj-success">{t("auth.me.signedIn")}</p>
                </div>
              </div>
              <dl className="mt-7 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-4 text-sm">
                <dt className="text-soj-muted">{t("auth.settings.handle")}</dt>
                <dd className="break-words text-right font-mono">{user.handle}</dd>
                <dt className="text-soj-muted">{t("auth.me.role")}</dt>
                <dd className="break-words text-right">{user.roles.map((role) => roleLabel(t, role)).join(" · ") || "—"}</dd>
              </dl>
              <div className="mt-6 grid gap-1 border-t border-soj-line pt-4">
                {links.map(({ href, icon: Icon, label }) => (
                  <LocalizedLink
                    key={href}
                    href={href}
                    className="-mx-2 flex items-center gap-3 rounded-soj-md px-2 py-2.5 text-sm font-medium text-soj-muted hover:bg-soj-surface hover:text-soj-accent"
                  >
                    <Icon size={17} aria-hidden />
                    {label}
                    <ArrowRight size={15} className="ml-auto" aria-hidden />
                  </LocalizedLink>
                ))}
              </div>
            </Panel>
            {children}
          </div>
        )}
      </SessionGate>
    </PageShell>
  );
}
