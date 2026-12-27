"use client";

import { ArrowLeft, Clock3, Cpu, Send } from "@/components/icons";
import { useEffect, useState } from "react";
import { useBrowserSessionAvailable } from "@/components/auth/use-browser-session";
import { SignInLink } from "@/features/auth/auth-dialog";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { CodeWorkspace, type WorkspaceValue } from "@/components/soj/code-workspace";
import { ContestClock } from "@/components/soj/contest-clock";
import { ProblemStatement } from "@/components/soj/problem-statement";
import { WorkspaceFrame } from "@/components/soj/workspace-frame";
import { WorkspaceSplit } from "@/components/soj/workspace-split";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ContestState } from "@/features/contests/contest-status";
import { listEnabledLanguages } from "@/features/languages/api";
import { SubmissionResultCard } from "@/features/submissions/submission-result-card";
import { useSubmission } from "@/features/submissions/use-submission";
import { createBrowserApiClient } from "@/lib/api/client";
import { getApiMode } from "@/lib/api/mode";
import type { ContestSummary, JudgeLanguage, ProblemDetail } from "@/lib/api/types";
import { useLocalContestRegistration } from "@/features/contests/use-local-contest-registration";
import { formatDuration, formatMemory } from "@/lib/ui/number";

type ContestWorkspacePageProps = {
  contest: ContestSummary & {
    phase: string;
    canSubmit: boolean;
  };
  problem: ProblemDetail;
  languages?: JudgeLanguage[];
};

export function ContestWorkspacePage({ contest, problem, languages: initialLanguages = [] }: ContestWorkspacePageProps) {
  const { t, locale } = useI18n();
  const [languages, setLanguages] = useState<JudgeLanguage[]>(initialLanguages);
  const [languageError, setLanguageError] = useState<string>();
  const apiMode = getApiMode();
  const [showEditor, setShowEditor] = useState(false);
  const contestProblem = contest.problems.find((item) => item.problemId === problem.id);
  const label = contestProblem?.label ?? `#${problem.id}`;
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
  const canSubmit =
    !needsSession &&
    effectiveCanSubmit &&
    Boolean(languageId && workspace.sourceCode.trim()) &&
    submitState.status !== "pending";

  useEffect(() => {
    if (initialLanguages.length > 0) return;

    listEnabledLanguages(createBrowserApiClient())
      .then((result) => {
        setLanguages(result.items);
        setLanguageError(result.items.length ? undefined : t("contests.workspace.languageCatalogEmpty"));
      })
      .catch((error: unknown) => {
        setLanguages([]);
        setLanguageError(error instanceof Error ? error.message : t("contests.workspace.languageCatalogError"));
      });
  }, [initialLanguages.length, t]);

  function handleSubmit() {
    if (!canSubmit || !languageId) return;
    void submit({ problemId: problem.id, contestId: contest.id, languageId, sourceCode: workspace.sourceCode });
  }

  return (
    <WorkspaceFrame>
      <header className="flex min-h-11 flex-wrap items-center justify-between gap-2 lg:gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <LocalizedLink
            href={`/contests/${contest.id}`}
            className="inline-flex items-center gap-2 text-sm text-soj-muted hover:text-soj-accent"
          >
            <ArrowLeft size={16} aria-hidden />
            <span className="max-w-[22ch] truncate" title={contest.title}>
              {contest.title}
            </span>
          </LocalizedLink>
          <Badge tone="accent">{t("contests.workspace.problem", { label })}</Badge>
          <h1 className="max-w-[42ch] text-[26px] font-semibold tracking-tight wrap-anywhere">{problem.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-soj-muted lg:gap-4">
          <span className="inline-flex items-center gap-2 font-mono" title={t("problems.time")}>
            <Clock3 aria-hidden size={15} />
            {formatDuration(problem.timeLimitMs, locale)}
          </span>
          <span className="inline-flex items-center gap-2 font-mono" title={t("problems.memory")}>
            <Cpu aria-hidden size={15} />
            {formatMemory(problem.memoryLimitKb, locale)}
          </span>
          <ContestState status={contest.status} t={t} />
          {lifecycleAllowsSubmit && <ContestClock label={t("contests.endsIn")} until={contest.endsAt} />}
        </div>
      </header>
      <WorkspaceSplit
        showRight={showEditor}
        onSwitch={setShowEditor}
        left={<ProblemStatement problem={problem} t={t} />}
        right={
          <aside className="flex h-full min-h-0 flex-col gap-3">
            {languageError && (
              <p role="alert" className="text-sm text-soj-danger">
                {languageError}
              </p>
            )}
            <div className="min-h-0 flex-1">
              <CodeWorkspace
                fill
                showStdin={false}
                languages={languages}
                onChange={setWorkspace}
                value={workspace}
                actions={
                  <>
                    <div className="min-w-36 flex-1 text-[13px] leading-5 text-soj-muted">
                      {needsSession ? (
                        <p>
                          <SignInLink className="text-soj-accent hover:underline">
                            {t("contests.registration.signIn")}
                          </SignInLink>{" "}
                          {t("contests.workspace.signInHint")}
                        </p>
                      ) : !effectiveCanSubmit ? (
                        <LocalizedLink className="text-soj-accent hover:underline" href={`/contests/${contest.id}`}>
                          {t("contests.workspace.checkAccess")}
                        </LocalizedLink>
                      ) : (
                        t(contest.status === "frozen" ? "contests.workspace.frozenHint" : "contests.workspace.penaltyHint")
                      )}
                    </div>
                    <Button disabled={!canSubmit} loading={submitState.status === "pending"} onClick={handleSubmit}>
                      {submitState.status !== "pending" && <Send size={15} aria-hidden />}
                      {needsSession
                        ? t("contests.workspace.signInToSubmit")
                        : submitState.status === "pending"
                          ? t("contests.workspace.submitting")
                          : t("contests.workspace.submitSolution")}
                    </Button>
                  </>
                }
              />
            </div>
            <section
              className="soj-panel max-h-[38%] overflow-auto px-4 py-3"
              aria-live="polite"
              data-idle={submitState.status === "idle"}
            >
              <h2 className="mb-2 text-sm font-semibold">{t("contests.workspace.judgeFeedback")}</h2>
              {submitState.status === "idle" ? (
                <p className="text-sm text-soj-muted">{t("contests.workspace.awaitingSubmission")}</p>
              ) : (
                <SubmissionResultCard state={submitState} onContinuePolling={() => void continuePolling()} />
              )}
            </section>
          </aside>
        }
      />
    </WorkspaceFrame>
  );
}
