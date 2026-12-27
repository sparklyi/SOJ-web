"use client";

import { ThemeOptions } from "@/components/layout/theme-options";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useI18n } from "@/components/providers/i18n-provider";
import { Panel } from "@/components/ui/panel";
import { AccountSurface } from "@/features/auth/account-surface";

export default function SettingsPage() {
  const { t } = useI18n();

  return (
    <AccountSurface page="settings">
      <Panel className="grid gap-6 p-7" aria-label={t("auth.settings.preferences")}>
        <ThemeOptions />
        <div className="flex items-center justify-between gap-4 border-t border-soj-line pt-6">
          <h2 className="text-base font-semibold">{t("auth.settings.language")}</h2>
          <LanguageSwitcher expanded />
        </div>
      </Panel>
    </AccountSurface>
  );
}
