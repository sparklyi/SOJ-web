"use client";

import { useBrowserSessionAvailable } from "@/components/auth/use-browser-session";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { CodeWorkspace, type WorkspaceValue } from "@/components/soj/code-workspace";
import { ProblemStatement } from "@/components/soj/problem-statement";
import { ContestClock } from "@/components/soj/contest-clock";
import { SubmissionResultCard } from "@/features/submissions/submission-result-card";
import { useSubmission } from "@/features/submissions/use-submission";
import { StatusPill } from "@/components/soj/status-pill";
import { TestPointMatrix } from "@/components/soj/test-point-matrix";
import { TypeExit } from "@/components/soj/type-exit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Stat, StatDivider, StatGroup } from "@/components/ui/stat";
import type { ContestStatus, ContestSummary, JudgeLanguage, ProblemDetail } from "@/lib/api/types";
import { createBrowserApiClient } from "@/lib/api/client";
import { getApiMode } from "@/lib/api/mode";
import { restoreSession } from "@/lib/auth/session";
import { contestRegistrationUserKey, isContestRegistered, subscribeToContestRegistrationChanges } from "@/lib/domain/contest-registration-session";
import { listEnabledLanguages } from "@/features/languages/api";
import type { MessageKey } from "@/lib/i18n/messages";

type ContestWorkspacePageProps = {
  contest: ContestSummary & {
    phase: string;
    canSubmit: boolean;
  };
  problem: ProblemDetail;
  languages?: JudgeLanguage[];
};

const contestStatusLabel: Record<ContestStatus, MessageKey> = {
  scheduled: "contests.status.scheduled",
  running: "contests.status.running",
  frozen: "contests.status.frozen",
  ended: "contests.status.ended",
  draft: "contests.status.draft",
};

function formatMemory(value: number) {
  return `${Math.round(value / 1024)} MB`;
}

export function ContestWorkspacePage({ contest, problem, languages: initialLanguages = [] }: ContestWorkspacePageProps) {
  const { t } = useI18n();
  const [languages, setLanguages] = useState<JudgeLanguage[]>(initialLanguages);
  const [languageError, setLanguageError] = useState<string>();
  const apiMode = getApiMode();
  const contestProblem = contest.problems.find((item) => item.problemId === problem.id);
  const label = contestProblem?.label ?? `#${problem.id}`;
  const freezeLabel = contest.status === "frozen" ? t("contests.workspace.rankUpdatesHidden") : t("contests.workspace.rankUpdatesLive");
  const [workspace, setWorkspace] = useState<WorkspaceValue>({
    languageId: languages[0]?.id,
    sourceCode: "",
    stdin: "",
  });
  // 语言目录可能异步到达：workspace.languageId 为空时派生到第一个可用语言。
  const languageId = workspace.languageId ?? languages[0]?.id;
  const { state: submitState, submit, continuePolling } = useSubmission();
  const hasSession = useBrowserSessionAvailable();
  const locallyRegistered = useLocalContestRegistration(contest.id, apiMode === "mock");
  const needsSession = !hasSession;
  const lifecycleAllowsSubmit = contest.status === "running" || contest.status === "frozen";
  const effectiveCanSubmit = contest.canSubmit || (apiMode === "mock" && locallyRegistered && lifecycleAllowsSubmit);
  const canSubmit = !needsSession && effectiveCanSubmit && Boolean(languageId && workspace.sourceCode.trim()) && submitState.status !== "pending";

  useEffect(() => {
    if (initialLanguages.length > 0) return;

    listEnabledLanguages(createBrowserApiClient())
      .then((result) => {
        setLanguages(result.items);
        setLanguageError(undefined);
      })
      .catch((error: unknown) => {
        setLanguages([]);
        setLanguageError(error instanceof Error ? error.message : t("contests.workspace.languageCatalogError"));
      });
  }, [initialLanguages.length, t]);

  const handleSubmit = useCallback(() => {
    if (!canSubmit || !languageId) return;
    void submit({ problemId: problem.id, contestId: contest.id, languageId, sourceCode: workspace.sourceCode });
  }, [canSubmit, contest.id, languageId, problem.id, submit, workspace.sourceCode]);

  return (
    <div className="grid gap-6">
      <section className="soj-workspace-stage soj-enter p-5 md:p-7">
        <div className="relative z-[1] grid gap-7 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-stretch">
          <div className="grid content-between gap-7">
            <div className="grid gap-4">
              {/* 返回曾经是一枚描边圆角胶囊、题号是另一枚强调色胶囊——两枚并排，
                  与详情页同一种病。现在返回是排字出口，题号是 Badge。 */}
              <div className="flex flex-wrap items-center gap-3">
                <TypeExit href={`/contests/${contest.id}`} direction="back">
                  {t("contests.workspace.back")}
                </TypeExit>
                <Badge tone="accent">{t("contests.workspace.problem", { label })}</Badge>
                <StatusPill tone="info">{t("status.acm")}</StatusPill>
                <StatusPill tone={contest.status === "frozen" ? "warning" : "accent"}>{t(contestStatusLabel[contest.status])}</StatusPill>
              </div>
              <div className="grid gap-3">
                <h1 className="max-w-4xl text-2xl font-semibold tracking-[-0.02em] text-soj-text md:text-[28px]">{problem.title}</h1>
                <p className="max-w-2xl text-sm leading-6 text-soj-muted">
                  {t("contests.workspace.description", { contest: contest.title })}
                </p>
              </div>
            </div>

            {/* 三个指标曾各占一个描边小盒。读数不该套盒子——盒子把一排数字切成了三块。 */}
            <StatGroup>
              <Stat label={t("contests.workspace.time")} value={`${problem.timeLimitMs} ms`} />
              <StatDivider />
              <Stat label={t("contests.workspace.memory")} value={formatMemory(problem.memoryLimitKb)} />
              <StatDivider />
              <Stat label={t("contests.workspace.tags")} value={t("contests.workspace.lanes", { count: problem.tags.length })} />
            </StatGroup>
          </div>

          <aside className="soj-workspace-console grid content-between gap-5 p-5">
            {/* 读数曾经是写死的 `value="00:47:18"`：不管什么时候打开，
                冻结倒计时永远停在同一个数。倒计时必须相对 now 算。 */}
            <ContestClock
              label={contest.status === "frozen" ? t("contest.freezeActive") : t("contest.freezeIn")}
              until={contest.status === "frozen" ? contest.endsAt : contest.freezeAt}
            />
            <div className="grid grid-cols-2 gap-2">
              <div className="soj-submission-chip">
                <span>{t("contests.workspace.submit")}</span>
                <strong>{effectiveCanSubmit ? t("status.open") : t("contests.workspace.blocked")}</strong>
              </div>
              <div className="soj-submission-chip">
                <span>{t("contests.workspace.rank")}</span>
                <strong>{freezeLabel}</strong>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.92fr)_minmax(420px,0.72fr)]">
        <ProblemStatement problem={problem} t={t} onUseExampleInput={(stdin) => setWorkspace((current) => ({ ...current, stdin }))} />

        <aside className="grid min-w-0 gap-6 xl:sticky xl:top-24">
          <section className="soj-workspace-editor grid content-start gap-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-soj-text">{t("contests.workspace.solveLoop")}</h2>
                <p className="mt-1 text-sm text-soj-muted">{t("contests.workspace.solveLoopDescription")}</p>
              </div>
              <StatusPill tone={effectiveCanSubmit ? "accent" : "danger"}>{effectiveCanSubmit ? t("status.live") : t("contests.workspace.review")}</StatusPill>
            </div>
            {languageError ? (
              <p className="rounded-soj-md border border-soj-warning/35 bg-soj-warning/10 px-3 py-2 text-sm text-soj-muted">{languageError}</p>
            ) : null}
            {!languageError && languages.length === 0 ? (
              <p className="rounded-soj-md border border-soj-warning/35 bg-soj-warning/10 px-3 py-2 text-sm text-soj-muted">
                {t("contests.workspace.languageCatalogEmpty")}
              </p>
            ) : null}
            <CodeWorkspace
              languages={languages}
              onChange={setWorkspace}
              value={workspace}
            />
            <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <p className="text-sm leading-6 text-soj-muted">
                {contest.status === "frozen" ? t("contests.workspace.frozenHint") : t("contests.workspace.penaltyHint")}
              </p>
              <Button disabled={!canSubmit} size="lg" className="w-full sm:w-auto" onClick={handleSubmit}>
                {needsSession ? t("contests.workspace.signInToSubmit") : submitState.status === "pending" ? t("contests.workspace.submitting") : t("contests.workspace.submitSolution")}
              </Button>
            </div>
            {needsSession ? (
              <p className="text-sm text-soj-muted">
                <LocalizedLink className="text-soj-accent transition hover:opacity-80" href="/auth/login">
                  {t("contests.registration.signIn")}
                </LocalizedLink>{" "}
                {t("contests.workspace.signInHint")}
              </p>
            ) : null}
          </section>

          <section aria-label={t("contests.workspace.judgeFeedback")} className="soj-workspace-panel grid content-start gap-4 p-5">
            <h2 className="text-xl font-semibold">{t("contests.workspace.judgeFeedback")}</h2>
            {submitState.status === "idle" ? <p className="text-sm text-soj-muted">{t("contests.workspace.judgeFeedbackDescription")}</p> : null}
            <SubmissionResultCard state={submitState} onContinuePolling={() => void continuePolling()} />
            {submitState.status === "success" && submitState.submission.cases?.length ? (
              <TestPointMatrix points={submitState.submission.cases.map((point) => ({ index: point.caseIndex, status: point.status }))} />
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}

function browserUserKey() {
  if (typeof window === "undefined") return null;
  return contestRegistrationUserKey(restoreSession(window.localStorage)?.user);
}

function useLocalContestRegistration(contestId: number, enabled: boolean) {
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    function update() {
      setRegistered(isContestRegistered(window.localStorage, browserUserKey(), contestId));
    }

    update();
    return subscribeToContestRegistrationChanges(update);
  }, [contestId, enabled]);

  return registered;
}
