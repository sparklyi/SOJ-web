"use client";

import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { ArrowUpRight, Clock3, Cpu, LoaderCircle } from "@/components/icons";
import { VerdictBadge } from "@/components/soj/verdict-badge";
import { Button } from "@/components/ui/button";
import type { SubmissionSummary } from "@/lib/api/types";
import type { Translator } from "@/lib/i18n/translate";
import { formatDuration, formatMemory } from "@/lib/ui/number";
import type { SubmissionState } from "./use-submission";

const dash = "—";

function failureLine(submission: SubmissionSummary, t: Translator): string | null {
  if (submission.errorMessage) return submission.errorMessage;
  if (submission.result?.compileOutput) return submission.result.compileOutput;
  if (submission.status !== "wrong_answer") return null;
  const firstFailedCase = submission.result?.firstFailedCaseIndex;
  if (typeof firstFailedCase === "number") return t("submissions.detail.mismatch", { index: firstFailedCase });
  return null;
}

/**
 * 提交后的原地结果卡。
 *
 * 目的只有一个：让用户**不跳页**就拿到顶层答案——过没过、多久、多少内存、
 * 失败在哪。完整的测试点矩阵与源码在详情页，这里只放一句话的出口，
 * 不把详情页的版式搬进侧栏。
 */
export function SubmissionResultCard({
  state,
  onContinuePolling,
}: {
  state: SubmissionState;
  onContinuePolling: () => void;
}) {
  const { t, locale } = useI18n();

  if (state.status === "idle") return null;
  if (state.status === "pending") {
    return (
      <p className="flex items-center gap-2 text-sm text-soj-muted">
        <LoaderCircle size={16} className="animate-spin" />
        {t("problems.submitting")}
      </p>
    );
  }
  if (state.status === "error") {
    return <p className="text-sm text-soj-danger">{state.message}</p>;
  }

  const submission = state.submission;
  const time = typeof submission.timeMs === "number" ? formatDuration(submission.timeMs, locale) : dash;
  const memory = typeof submission.memoryKb === "number" ? formatMemory(submission.memoryKb, locale) : dash;
  const failure = failureLine(submission, t);

  return (
    <div className="grid min-w-0 gap-2" aria-live="polite">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="sr-only">{t("submissions.detail.verdict")}</span>
        <VerdictBadge status={submission.status} />
        <span className="flex items-center gap-1.5 font-mono text-[13px] text-soj-muted">
          <Clock3 size={14} />
          <span className="sr-only">{t("submissions.detail.time")}</span>
          {time}
        </span>
        <span className="flex items-center gap-1.5 font-mono text-[13px] text-soj-muted">
          <Cpu size={14} />
          <span className="sr-only">{t("submissions.detail.memory")}</span>
          {memory}
        </span>
        <LocalizedLink
          href={`/submissions/${submission.id}`}
          className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-soj-accent hover:underline"
        >
          {t("problems.viewDetails")}
          <ArrowUpRight size={15} />
        </LocalizedLink>
      </div>
      {failure && (
        <p className="max-h-40 overflow-auto whitespace-pre-wrap text-sm leading-6 wrap-anywhere text-soj-muted">
          {failure}
        </p>
      )}
      {state.status === "stillRunning" && (
        <Button type="button" variant="link" size="sm" className="justify-self-start" onClick={onContinuePolling}>
          {t("runs.continuePolling")}
        </Button>
      )}
    </div>
  );
}
