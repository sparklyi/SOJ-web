"use client";

import type { ReactNode } from "react";
import { Notifications } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { defaultLocale, type Locale } from "@/lib/i18n/config";
import { AuthProvider } from "./auth-provider";
import { PageCommandsProvider } from "./page-commands";
import { ExpiryNotice } from "@/components/auth/expiry-notice";
import { I18nProvider } from "./i18n-provider";

export function AppProviders({ children, locale = defaultLocale }: { children: ReactNode; locale?: Locale }) {
  return (
    <I18nProvider locale={locale}>
      <AuthProvider>
        <ExpiryNotice />
        <TooltipProvider delayDuration={250}>
          <PageCommandsProvider>{children}</PageCommandsProvider>
          <Notifications />
        </TooltipProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
