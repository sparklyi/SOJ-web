"use client";

import { LocalizedLink } from "@/components/i18n/localized-link";
import { ArrowLeft, RefreshCw } from "@/components/icons";
import { PageShell } from "@/components/layout/page-shell";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button, buttonVariants } from "@/components/ui/button";

export default function PageError({ retry }: { retry: () => void }) {
  const { t } = useI18n();
  return (
    <PageShell>
      <section className="m-auto grid max-w-lg justify-items-center gap-5 text-center">
        <RefreshCw size={84} className="text-soj-accent" />
        <h1 className="text-3xl font-semibold">{t("page.unavailable")}</h1>
        <div className="mt-3 flex gap-3">
          <LocalizedLink href="/" className={buttonVariants({ variant: "ghost" })}>
            <ArrowLeft size={16} />{t("page.home")}
          </LocalizedLink>
          <Button type="button" onClick={() => retry()}>
            <RefreshCw size={16} />{t("page.retry")}
          </Button>
        </div>
      </section>
    </PageShell>
  );
}
