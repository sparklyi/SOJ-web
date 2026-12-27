"use client";

import { ArrowLeft, Clock3, Cpu, Send } from "@/components/icons";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { AcceptanceMeter } from "@/components/soj/acceptance-meter";
import { DifficultyLabel } from "@/components/soj/difficulty-composition";
import { ProblemStatement } from "@/components/soj/problem-statement";
import { ProblemStatus } from "@/components/soj/problem-status";
import { WorkspaceFrame } from "@/components/soj/workspace-frame";
import { WorkspaceSplit } from "@/components/soj/workspace-split";
import { buttonVariants } from "@/components/ui/button";
import type { JudgeLanguage, ProblemDetail } from "@/lib/api/types";
import { getAcceptanceRate, problemStatusLabelKey } from "@/lib/domain/problem";
import { cn } from "@/lib/ui/cn";
import { formatDuration, formatMemory, formatNumber } from "@/lib/ui/number";
import { ProblemSubmitPanelLoader } from "./problem-submit-panel-loader";
import type { ProblemSubmitHandle } from "./problem-submit-panel";

type ProblemDetailViewProps = {
  problem: ProblemDetail;
  languages?: JudgeLanguage[];
  returnHref?: string;
};

export function ProblemDetailView({ problem, languages = [], returnHref = "/problems" }: ProblemDetailViewProps) {
  const { t, locale } = useI18n();
  const { status } = useAuth();
  const submitRef = useRef<ProblemSubmitHandle>(null);
  const [showEditor, setShowEditor] = useState(false);
  const metrics = [
    { icon: Clock3, label: t("problems.time"), value: formatDuration(problem.timeLimitMs, locale) },
    { icon: Cpu, label: t("problems.memory"), value: formatMemory(problem.memoryLimitKb, locale) },
    { icon: Send, label: t("problems.submissions"), value: formatNumber(problem.submissionCount, { locale }) },
  ];

  function loadExample(text: string) {
    if (!submitRef.current) {
      toast.error(t("problems.editorNotReady"));
      return;
    }
    submitRef.current.fillStdin(text);
    setShowEditor(true);
    toast.success(t("problems.inputFilled"), { id: "example-input" });
  }

  return (
    <WorkspaceFrame>
      <header className="flex min-h-11 flex-wrap items-center justify-between gap-2 lg:gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2 lg:gap-4">
          <LocalizedLink
            href={returnHref}
            aria-label={t("problems.backToSet")}
            title={t("problems.backToSet")}
            className={cn(buttonVariants({ variant: "outline", iconOnly: true, size: "md" }))}
          >
            <ArrowLeft size={18} aria-hidden />
          </LocalizedLink>
          <span className="font-mono text-sm text-soj-muted">#{problem.id}</span>
          <h1 className="max-w-[45ch] text-[26px] font-semibold tracking-tight wrap-anywhere">{problem.title}</h1>
          <div className="flex flex-wrap items-center gap-3">
            <DifficultyLabel difficulty={problem.difficulty} t={t} />
            {status === "authenticated" && problem.status !== "todo" && (
              <ProblemStatus status={problem.status} label={t(problemStatusLabelKey[problem.status])} />
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-soj-muted lg:gap-5">
          {metrics.map(({ icon: Icon, label, value }) => (
            <span key={label} className="inline-flex items-center gap-2 font-mono" title={label}>
              <Icon size={15} aria-hidden /><span className="sr-only">{label} </span>{value}
            </span>
          ))}
          <span className="sr-only">{t("problems.acceptance")}</span>
          <AcceptanceMeter value={getAcceptanceRate(problem)} locale={locale} className="max-sm:[&>span:first-child]:hidden" />
        </div>
      </header>
      <WorkspaceSplit
        showRight={showEditor}
        onSwitch={setShowEditor}
        left={<ProblemStatement problem={problem} t={t} onUseExampleInput={loadExample} />}
        right={<ProblemSubmitPanelLoader ref={submitRef} initialLanguages={languages} problem={problem} />}
      />
    </WorkspaceFrame>
  );
}
