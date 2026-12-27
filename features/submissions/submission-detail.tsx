"use client";

import { useAuthedData } from "@/components/auth/use-authed-data";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { ArrowLeft, ArrowUpRight, Clock3, CodeXml, Cpu, Grid2X2 } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { MetricFeed, type MetricFeedItem } from "@/components/soj/metric-feed";
import { statusCode } from "@/components/soj/test-point-matrix";
import { VerdictBadge, VerdictHeadline, verdictSurfaceClass } from "@/components/soj/verdict-badge";
import { Panel } from "@/components/ui/panel";
import { CopyButton } from "@/components/ui/copy-button";
import { createBrowserApiClient } from "@/lib/api/client";
import { verdictLabel } from "@/lib/domain/submission";
import type { JudgeStatus, SubmissionSummary } from "@/lib/api/types";
import type { MessageKey } from "@/lib/i18n/messages";
import type { Translator } from "@/lib/i18n/translate";
import { cn } from "@/lib/ui/cn";
import { formatDuration, formatMemory } from "@/lib/ui/number";
import type { getSubmission } from "./api";
import { SubmissionImpact } from "./submission-impact";

type SubmissionDetailProps = {
  submission: Awaited<ReturnType<typeof getSubmission>>;
};

function formatSubmittedAt(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    year: "numeric",
    hourCycle: "h23",
    timeZoneName: "short",
  }).format(new Date(value));
}

/**
 * 还没有跑过的提交（排队 / 编译中 / 编译失败 / 系统错误），耗时与内存是
 * **不存在**，不是「等待中」。空值就是破折号。换算走 `lib/ui/number` 的唯一实现。
 */
const dash = "—";

function timeValue(value: number | undefined, locale: string) {
  return typeof value === "number" ? formatDuration(value, locale) : dash;
}

function memoryValue(value: number | undefined, locale: string) {
  return typeof value === "number" ? formatMemory(value, locale) : dash;
}

function failureDetail(submission: SubmissionSummary, t: Translator): string | null {
  if (submission.errorMessage) return submission.errorMessage;
  if (submission.status === "wrong_answer" && submission.result?.firstFailedCaseIndex !== undefined) {
    return t("submissions.detail.mismatch", { index: submission.result.firstFailedCaseIndex });
  }
  const lines: Record<JudgeStatus, MessageKey | undefined> = {
    queued: "submissions.feedback.queued",
    frozen: "submissions.feedback.frozen",
    running: "submissions.feedback.running",
    accepted: "submissions.feedback.accepted",
    wrong_answer: "submissions.feedback.wrongAnswer",
    runtime_error: "submissions.feedback.runtimeError",
    compile_error: "submissions.feedback.compileError",
    time_limit: "submissions.feedback.timeLimit",
    memory_limit: "submissions.feedback.memoryLimit",
    output_limit: "submissions.feedback.outputLimit",
    canceled: "submissions.feedback.canceled",
    system_error: "submissions.feedback.systemError",
  };
  const key = lines[submission.status];
  return key ? t(key) : null;
}

function diagnosticItems(submission: SubmissionSummary, t: Translator, locale: string): MetricFeedItem[] {
  const attempt = submission.adminDiagnostics;
  if (!attempt) return [];
  const items: MetricFeedItem[] = [
    { id: "attempt", label: t("rejudge.attempt"), value: `#${attempt.attemptId}` },
    { id: "status", label: t("home.status"), value: verdictLabel(attempt.status) },
  ];
  if (attempt.languageRuntime)
    items.push({ id: "runtime", label: t("submissions.detail.runtime"), value: attempt.languageRuntime });
  if (attempt.traceId) items.push({ id: "trace", label: t("submissions.detail.trace"), value: attempt.traceId });
  if (attempt.dispatchedAt)
    items.push({
      id: "dispatched",
      label: t("submissions.detail.dispatched"),
      value: formatSubmittedAt(attempt.dispatchedAt, locale),
    });
  if (attempt.finishedAt)
    items.push({
      id: "finished",
      label: t("submissions.detail.finished"),
      value: formatSubmittedAt(attempt.finishedAt, locale),
    });
  if (attempt.errorMessage)
    items.push({ id: "system", label: t("submissions.detail.system"), value: attempt.errorMessage, tone: "danger" });
  return items;
}

function Evidence({ submission, compact = false }: SubmissionDetailProps & { compact?: boolean }) {
  const { locale, t } = useI18n();
  const [selected, setSelected] = useState<number>();
  const points = submission.cases ?? [];
  const current =
    points.find((item) => item.caseIndex === selected) ??
    points.find((item) => item.caseIndex === submission.result?.firstFailedCaseIndex) ??
    points.find((item) => item.status !== "accepted") ??
    points[0];
  const longest = points.reduce((max, point) => Math.max(max, point.timeMs), 1);
  const passed = points.filter((item) => item.status === "accepted").length;
  return (
    <section aria-label={t("submissions.detail.testPointMatrix")} className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <Grid2X2 size={16} />
          {t("submissions.detail.testPointMatrix")}
        </h2>
        {points.length > 0 && (
          <span className="text-xs text-soj-muted">{t("submissions.pointsPassed", { passed, total: points.length })}</span>
        )}
      </div>
      {current ? (
        <>
          <div
            className={cn(
              "grid overflow-auto p-1",
              compact
                ? "max-h-32 grid-cols-[repeat(auto-fit,minmax(64px,1fr))] gap-2"
                : "max-h-72 grid-cols-[repeat(auto-fit,minmax(112px,1fr))] gap-2.5",
            )}
          >
            {points.map((item) => (
              <button
                key={item.caseIndex}
                type="button"
                title={verdictLabel(item.status)}
                aria-label={`#${item.caseIndex} · ${verdictLabel(item.status)}`}
                aria-pressed={current.caseIndex === item.caseIndex}
                onClick={() => setSelected(item.caseIndex)}
                className={cn(
                  "grid cursor-pointer rounded-soj-md border font-mono text-[13px] transition hover:brightness-95 aria-pressed:ring-2 aria-pressed:ring-soj-text aria-pressed:ring-offset-1 aria-pressed:ring-offset-soj-bg-raised",
                  compact ? "gap-1 px-2 py-2" : "gap-3 p-3",
                  verdictSurfaceClass(item.status),
                )}
              >
                <span className="flex flex-wrap items-center justify-between gap-1">
                  <span>#{item.caseIndex}</span>
                  <span className="font-bold">{statusCode[item.status]}</span>
                </span>
                <span className="grid gap-1.5 text-left text-xs text-soj-muted">
                  {!compact && timeValue(item.timeMs, locale)}
                  <span className="h-1 overflow-hidden rounded-full bg-soj-line">
                    <span
                      style={{ width: (100 * item.timeMs) / longest + "%" }}
                      className={cn(
                        "block h-full rounded-full",
                        item.status === "accepted" ? "bg-soj-success" : "bg-soj-muted",
                      )}
                    />
                  </span>
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[13px]" aria-live="polite">
            <VerdictBadge status={current.status} />
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Clock3 size={14} />
              {timeValue(current.timeMs, locale)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Cpu size={14} />
              {memoryValue(current.memoryKb, locale)}
            </span>
            {current.checkerMessage && (
              <pre className="w-full whitespace-pre-wrap wrap-anywhere">{current.checkerMessage}</pre>
            )}
          </div>
        </>
      ) : (
        <p className="text-sm text-soj-muted">{t("submissions.detail.noCaseData")}</p>
      )}
    </section>
  );
}

export function SubmissionInspector({ submission }: SubmissionDetailProps) {
  const { t, locale } = useI18n();
  return (
    <>
      <header>
        <h2 aria-live="polite">{submission.problemTitle}</h2>
        <time className="mt-2 block text-[13px] text-soj-muted" dateTime={submission.submittedAt}>
          {formatSubmittedAt(submission.submittedAt, locale)}
        </time>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <Outcome submission={submission} compact />
        {submission.cases?.length ? (
          <div className="mt-5 border-t border-soj-line pt-5">
            <Evidence submission={submission} compact />
          </div>
        ) : null}
        <div className="mt-5 border-t border-soj-line pt-4 text-sm">
          <div className="mb-2 text-[13px] text-soj-muted">
            {submission.contestId ? t("submissions.page.contest") : t("submissions.page.practice")}
          </div>
          <LocalizedLink
            className="inline-flex items-center gap-2 font-medium hover:text-soj-accent"
            href={submission.contestId ? `/contests/${submission.contestId}` : `/problems/${submission.problemId}`}
          >
            {submission.contestId ? submission.contestTitle || "#" + submission.contestId : submission.problemTitle}
            <ArrowUpRight size={15} />
          </LocalizedLink>
        </div>
      </div>
      <footer>
        <LocalizedLink className={buttonVariants({ className: "w-full" })} href={`/submissions/${submission.id}`}>
          {t("browse.open")}
          <ArrowUpRight size={16} />
        </LocalizedLink>
      </footer>
    </>
  );
}

function Outcome({ submission, compact = false }: SubmissionDetailProps & { compact?: boolean }) {
  const { t, locale } = useI18n();
  const failure = failureDetail(submission, t);
  return (
    <section aria-label={t("submissions.detail.verdict")} className={compact ? "grid gap-3" : "grid gap-5"}>
      <div className="min-w-0">
        <VerdictHeadline status={submission.status} className="block font-display text-[24px] tracking-tight" />
        {!compact && submission.result && (
          <p className="mt-2 text-[13px] text-soj-muted">
            {t("submissions.detail.effective")} · #{submission.result.attemptId} · {verdictLabel(submission.result.status)}
          </p>
        )}
        {failure && <p className="mt-1.5 text-sm leading-6 wrap-anywhere whitespace-pre-wrap text-soj-muted">{failure}</p>}
      </div>
      <dl className="grid grid-cols-2 gap-2 rounded-soj-md bg-soj-surface p-4">
        <div>
          <dt className="flex items-center gap-2 text-[13px] text-soj-muted">
            <Clock3 size={15} aria-hidden />
            {t("submissions.detail.time")}
          </dt>
          <dd className="mt-1 font-mono text-xl font-medium">{timeValue(submission.timeMs, locale)}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-2 text-[13px] text-soj-muted">
            <Cpu size={15} aria-hidden />
            {t("submissions.detail.memory")}
          </dt>
          <dd className="mt-1 font-mono text-xl font-medium">{memoryValue(submission.memoryKb, locale)}</dd>
        </div>
      </dl>
    </section>
  );
}

export function SubmissionDetail({ submission }: SubmissionDetailProps) {
  const { locale, t } = useI18n();
  const problemPath = submission.contestId ? `/contests/${submission.contestId}` : `/problems/${submission.problemId}`;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <header className="grid grid-cols-1 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-soj-muted sm:gap-4">
          <LocalizedLink href="/submissions" className="inline-flex items-center gap-2 hover:text-soj-accent">
            <ArrowLeft size={16} aria-hidden />
            {t("submissions.action.backToList")}
          </LocalizedLink>
          <time dateTime={submission.submittedAt}>{formatSubmittedAt(submission.submittedAt, locale)}</time>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight wrap-anywhere">
            {t("submissions.detail.title", { id: submission.id })}
          </h1>
          <LocalizedLink
            href={problemPath}
            className="inline-flex min-w-0 items-center gap-2 border-soj-line-strong wrap-anywhere sm:border-l sm:pl-5 text-sm font-medium text-soj-accent hover:underline"
          >
            P{submission.problemId} · {submission.problemTitle}
            <ArrowUpRight size={15} aria-hidden />
          </LocalizedLink>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(310px,31%)_minmax(0,1fr)] lg:gap-5">
        <aside className="grid min-w-0 grid-cols-1 gap-5">
          <Panel className="p-4 sm:p-6">
            <Outcome submission={submission} />
          </Panel>
          {submission.contestId && <SubmissionImpact submission={submission} />}
          {submission.adminDiagnostics && (
            <Panel aria-label={t("submissions.detail.diagnostics")} className="grid min-w-0 gap-4 p-4 sm:p-6">
              <h2 className="text-lg font-semibold">{t("submissions.detail.diagnostics")}</h2>
              <MetricFeed items={diagnosticItems(submission, t, locale)} className="border-0 shadow-none wrap-anywhere" />
              {submission.adminDiagnostics.compileOutput &&
                submission.adminDiagnostics.attemptId !== submission.result?.attemptId && (
                  <pre className="max-h-72 overflow-auto text-sm">{submission.adminDiagnostics.compileOutput}</pre>
                )}
            </Panel>
          )}
        </aside>
        <div className="grid min-w-0 grid-cols-1 gap-5">
          {submission.result?.compileOutput && (
            <Panel className="grid min-w-0 grid-cols-1 gap-4 p-4 sm:p-6">
              <h2 className="text-lg font-semibold">{t("submissions.detail.compile")}</h2>
              <pre className="max-h-72 overflow-auto rounded-soj-md bg-soj-surface p-4 text-sm leading-6">
                {submission.result.compileOutput}
              </pre>
            </Panel>
          )}

          <Panel className="p-4 sm:p-6">
            <Evidence submission={submission} />
          </Panel>
          <SubmissionSourcePanel key={submission.id} submissionId={submission.id} />
        </div>
      </div>
    </div>
  );
}

export function SubmissionSourcePanel({ submissionId }: { submissionId: number }) {
  const { t } = useI18n();
  const state = useAuthedData(() => createBrowserApiClient().submissions.source(submissionId));

  return (
    <Panel aria-label={t("submissions.detail.source")} className="grid min-w-0 grid-cols-1 gap-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold">
          <CodeXml size={19} className="text-soj-accent" aria-hidden />
          {t("submissions.detail.source")}
        </h2>
        {state.status === "ready" && <CopyButton value={state.data.sourceCode} label={t("problems.copyCode")} />}
      </div>
      {state.status === "loading" && (
        <p className="text-sm leading-6 text-soj-muted">{t("submissions.detail.sourceLoading")}</p>
      )}
      {(state.status === "notFound" || state.status === "error") && (
        <p className="text-sm leading-6 text-soj-muted">
          {state.status === "error" ? state.message : t("submissions.detail.sourceUnavailable")}
        </p>
      )}
      {state.status === "ready" ? (
        <pre className="max-h-[56dvh] overflow-auto rounded-soj-md bg-soj-surface/70 p-4 font-mono text-[14px] leading-6 text-soj-text">
          <code>{state.data.sourceCode}</code>
        </pre>
      ) : null}
    </Panel>
  );
}
