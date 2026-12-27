"use client";

import { ArrowDownToLine, ChevronDown, Play, Send, Terminal } from "@/components/icons";
import { runShortcut } from "@/features/runs/run-shortcut";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from "react";
import type { JudgeLanguage, ProblemDetail } from "@/lib/api/types";
import { SignInLink } from "@/features/auth/auth-dialog";
import { useI18n } from "@/components/providers/i18n-provider";
import { usePageCommand } from "@/components/providers/page-commands";
import { useBrowserSessionAvailable } from "@/components/auth/use-browser-session";
import { CodeWorkspace, StdinField, type WorkspaceValue } from "@/components/soj/code-workspace";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ShortcutModifier } from "@/components/ui/shortcut-modifier";
import { Button } from "@/components/ui/button";
import { restoreBrowserSession } from "@/lib/auth/session";
import { browserStorage } from "@/lib/browser-storage";
import { RunResultView } from "@/features/runs/run-result-view";
import { useRun } from "@/features/runs/use-run";
import { SubmissionResultCard } from "@/features/submissions/submission-result-card";
import { useSubmission } from "@/features/submissions/use-submission";
import { readProblemDraft, writeProblemDraft } from "./problem-draft";

type ProblemSubmitPanelProps = {
  problem: ProblemDetail;
  languages: JudgeLanguage[];
};

/** 供父层（题面示例）命令式地往「自定义输入」里填一段文本。 */
export type ProblemSubmitHandle = {
  fillStdin: (text: string) => void;
};

/** 草稿随敲随存，但不必每个按键都写一次 localStorage。 */
const DRAFT_SAVE_DEBOUNCE_MS = 400;

function browserUserId(): number | null {
  return restoreBrowserSession()?.user.id ?? null;
}

// 首次挂载时用第一个可用语言的草稿初始化编辑器。面板只在语言目录就绪后才挂载，
// 所以这里能拿到确定的第一个语言。
function initialWorkspace(problemId: number, languages: JudgeLanguage[]): WorkspaceValue {
  const languageId = languages[0]?.id;
  const draft = languageId === undefined ? undefined : loadDraft(problemId, languageId);
  return { languageId, sourceCode: draft?.sourceCode ?? "", stdin: draft?.stdin ?? "" };
}

function loadDraft(problemId: number, languageId: number) {
  const userId = browserUserId();
  if (userId === null) return undefined;
  return readProblemDraft(browserStorage(), userId, problemId, languageId);
}

/**
 * 提交侧栏。
 *
 * 形态对齐成熟 OJ 的提交页：侧栏里只有编辑器一个面板，
 * 「运行测试」与「提交」是面板底部的两个并排动作——运行是次操作（ghost），
 * 提交是主操作（solid）。不再用 Tab 把两个动作藏起来，也没有
 * 「先选模式、再点一次按钮」的双重确认；tag 之类的元信息不进侧栏，
 * 它们属于题目本身，已经在页头与题面里了。
 *
 * 运行与结果渲染已抽到 `features/runs`：练习场要用的是**同一套**东西，
 * 只差请求里带不带 `problemId`。留在这里的只有题目特有的部分——
 * 提交、以及提交结果的提示。
 */
export const ProblemSubmitPanel = forwardRef<ProblemSubmitHandle, ProblemSubmitPanelProps>(function ProblemSubmitPanel(
  { problem, languages },
  ref,
) {
  const { t } = useI18n();
  const [activeResult, setActiveResult] = useState("input");
  const [collapsed, setCollapsed] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceValue>(() => initialWorkspace(problem.id, languages));
  // 语言目录可能异步到达：workspace.languageId 为空时派生到第一个可用语言，
  // 用户在下拉里显式切换后（CodeWorkspace 会写回 languageId）以用户选择为准。
  const languageId = workspace.languageId ?? languages[0]?.id;
  const { state: submissionState, submit, continuePolling } = useSubmission();
  const hasSession = useBrowserSessionAvailable();
  const needsSession = !hasSession;
  const hasCode = Boolean(languageId && workspace.sourceCode.trim());
  const canSubmit = !needsSession && hasCode && submissionState.status !== "pending";
  const { state: runState, run, continuePolling: continueRunPolling } = useRun();
  const canRun = !needsSession && hasCode && runState.status !== "pending";

  // 切换语言是用户事件：新语言有草稿就恢复它，没有就把 next 原样交回，
  // 让 CodeWorkspace 按「源码是不是模板」决定换模板还是保留源码。
  // 注意**不能**把源码重置成空串：那会让「空且未种过」的判定失效，
  // 于是切到新语言时模板永远种不上。
  const handleWorkspaceChange = useCallback(
    (next: WorkspaceValue) => {
      if (next.languageId === undefined || next.languageId === workspace.languageId) {
        setWorkspace(next);
        return;
      }
      const userId = browserUserId();
      if (userId !== null && workspace.languageId !== undefined && workspace.sourceCode.trim()) {
        writeProblemDraft(browserStorage(), userId, problem.id, workspace.languageId, {
          sourceCode: workspace.sourceCode, stdin: workspace.stdin,
        });
      }
      const draft = loadDraft(problem.id, next.languageId);
      if (draft) {
        setWorkspace({ languageId: next.languageId, sourceCode: draft.sourceCode, stdin: draft.stdin });
        return;
      }
      setWorkspace(next);
    },
    [problem.id, workspace],
  );

  useImperativeHandle(
    ref,
    () => ({
      fillStdin: (text: string) => {
        setActiveResult("input");
        setCollapsed(false);
        setWorkspace((current) => ({ ...current, stdin: text }));
      },
    }),
    [],
  );

  // 随敲随存（防抖）。提交不清空：草稿与提交内容天然一致。
  useEffect(() => {
    const userId = browserUserId();
    if (userId === null || languageId === undefined || workspace.sourceCode.trim() === "") return;
    const handle = setTimeout(() => {
      writeProblemDraft(browserStorage(), userId, problem.id, languageId, {
        sourceCode: workspace.sourceCode,
        stdin: workspace.stdin,
      });
    }, DRAFT_SAVE_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [hasSession, languageId, problem.id, workspace.sourceCode, workspace.stdin]);

  const handleSubmit = useCallback(() => {
    if (!canSubmit || !languageId) return;
    setActiveResult("submission");
    setCollapsed(false);
    void submit({ problemId: problem.id, languageId, sourceCode: workspace.sourceCode });
  }, [canSubmit, languageId, problem.id, submit, workspace.sourceCode]);

  const handleRun = useCallback(() => {
    if (!canRun || !languageId) return;
    setActiveResult("run");
    setCollapsed(false);
    void run({
      problemId: problem.id,
      languageId,
      sourceCode: workspace.sourceCode,
      stdin: workspace.stdin,
    });
  }, [canRun, languageId, problem.id, run, workspace.sourceCode, workspace.stdin]);

  usePageCommand("problems.runTest", canRun ? handleRun : null);

  const results = (
    <Tabs
      className="flex max-h-[38%] min-h-0 flex-col overflow-hidden border-t border-soj-line"
      value={activeResult}
      onValueChange={(value) => { setActiveResult(value); setCollapsed(false); }}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-1.5">
        <TabsList className="gap-1 border-0 bg-transparent p-0" aria-label={t("playground.output")}>
          <TabsTrigger value="input" className="inline-flex items-center gap-1.5 px-2 text-[13px]" onClick={() => setCollapsed(false)}>
            <ArrowDownToLine size={15} />{t("problem.input")}
          </TabsTrigger>
          {runState.status !== "idle" && (
            <TabsTrigger value="run" onClick={() => setCollapsed(false)} className="inline-flex items-center gap-1.5 px-2 text-[13px]">
              <Terminal size={15} />{t("problems.runResults")}
            </TabsTrigger>
          )}
          {submissionState.status !== "idle" && (
            <TabsTrigger value="submission" onClick={() => setCollapsed(false)} className="inline-flex items-center gap-1.5 px-2 text-[13px]">
              <Send size={15} />{t("problems.submitResults")}
            </TabsTrigger>
          )}
        </TabsList>
        <Button
          type="button"
          variant="ghost"
          iconOnly
          size="sm"
          aria-expanded={!collapsed}
          aria-label={t(collapsed ? "problems.expandOutput" : "problems.collapseOutput")}
          onClick={() => setCollapsed(!collapsed)}
        >
          <ChevronDown size={16} className={collapsed ? "rotate-180" : ""} />
        </Button>
      </div>
      {!collapsed && (
        <div aria-live="polite" className="min-w-0 overflow-auto px-4 pt-0.5 pb-3">
          <TabsContent className="mt-0" value="input">
            <StdinField
              showHint={false}
              showLabel={false}
              value={workspace.stdin}
              onChange={(stdin) => setWorkspace((current) => ({ ...current, stdin }))}
              className="h-20 max-h-[18dvh] min-h-16 bg-soj-surface/60"
            />
          </TabsContent>
          <TabsContent className="mt-0" value="run">
            <RunResultView state={runState} onContinuePolling={() => void continueRunPolling()} />
          </TabsContent>
          <TabsContent className="mt-0" value="submission">
            <SubmissionResultCard state={submissionState} onContinuePolling={() => void continuePolling()} />
          </TabsContent>
        </div>
      )}
    </Tabs>
  );

  return (
    <aside className="flex h-full min-h-0 flex-col gap-3" onKeyDownCapture={runShortcut(handleRun)}>
      <CodeWorkspace
        fill
        languages={languages}
        value={workspace}
        onChange={handleWorkspaceChange}
        showStdin={false}
        bottomPanel={results}
        actions={
          <>
            {!needsSession && (
              <kbd className="soj-run-hint mr-auto font-mono text-xs text-soj-muted">
                <ShortcutModifier /> + Enter
              </kbd>
            )}
            {needsSession && (
              <p className="mr-auto text-[13px] text-soj-muted">
                <SignInLink className="font-medium text-soj-accent hover:underline">
                  {t("problems.signIn")}
                </SignInLink>{" "}
                {t("problems.signInHint")}
              </p>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={!canRun}
              onClick={handleRun}
              title={t("problems.runShortcutHint")}
              aria-keyshortcuts="Control+Enter Meta+Enter"
              loading={runState.status === "pending"}
            >
              {runState.status !== "pending" && <Play size={15} aria-hidden />}
              {needsSession ? t("problems.signInToRun") : runState.status === "pending" ? t("problems.runningTest") : t("problems.runTest")}
            </Button>
            <Button
              type="button"
              disabled={!canSubmit}
              onClick={handleSubmit}
              loading={submissionState.status === "pending"}
            >
              {submissionState.status !== "pending" && <Send size={15} aria-hidden />}
              {needsSession ? t("problems.signInToSubmit") : submissionState.status === "pending" ? t("problems.submitting") : t("problems.submitAction")}
            </Button>
          </>
        }
      />
    </aside>
  );
});
