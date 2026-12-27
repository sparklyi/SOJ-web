"use client";

import { Download, FileText } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/ui/cn";

/** 模板是仓库静态资源，不能走 LocalizedLink（locale 前缀会指向不存在的路径）。 */
export const TESTCASE_TEMPLATE_HREF = "/examples/testcases.zip";

export function TestcaseFormatGuide() {
  const { t } = useI18n();

  return (
    <section className="soj-panel grid gap-4 p-5" aria-label={t("authoring.testcase.formatTitle")}>
      <h3 className="border-b border-soj-line pb-4 text-lg font-semibold">{t("authoring.testcase.formatTitle")}</h3>
      <div aria-hidden className="flex flex-wrap items-center gap-2 font-mono text-[13px]">
        {["01.in", "01.ans"].map((name) => (
          <span className="inline-flex items-center gap-2 rounded-soj-md bg-soj-surface px-3 py-2" key={name}>
            <FileText size={15} className="text-soj-accent" />
            {name}
          </span>
        ))}
      </div>
      <ul className="grid gap-2 text-sm leading-6 text-soj-muted">
        <li>{t("authoring.format.pairing")}</li>
        <li>{t("authoring.format.structure")}</li>
        <li>{t("authoring.format.limits")}</li>
        <li>{t("authoring.format.noSamples")}</li>
      </ul>
      <a
        className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "w-fit")}
        href={TESTCASE_TEMPLATE_HREF}
        download
      >
        <Download aria-hidden className="h-3.5 w-3.5" />
        {t("authoring.downloadTemplate")}
      </a>
    </section>
  );
}
