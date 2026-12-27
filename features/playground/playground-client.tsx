"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LockKeyhole, Play, SquareTerminal, Terminal } from "@/components/icons";
import { useCompactLayout } from "@/components/layout/use-compact-layout";
import { WorkspaceFrame } from "@/components/soj/workspace-frame";
import { WorkspaceSplit } from "@/components/soj/workspace-split";
import { ShortcutModifier } from "@/components/ui/shortcut-modifier";
import { Skeleton } from "@/components/ui/skeleton";
import { runShortcut } from "@/features/runs/run-shortcut";
import type { JudgeLanguage } from "@/lib/api/types";
import { SignInLink } from "@/features/auth/auth-dialog";
import { useI18n } from "@/components/providers/i18n-provider";
import { browserStorage } from "@/lib/browser-storage";
import { usePageCommand } from "@/components/providers/page-commands";
import { useBrowserSessionAvailable } from "@/components/auth/use-browser-session";
import { CodeWorkspace, StdinField, type WorkspaceValue } from "@/components/soj/code-workspace";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { createBrowserApiClient } from "@/lib/api/client";
import { getApiMode } from "@/lib/api/mode";
import { listEnabledLanguages } from "@/features/languages/api";
import { RunResultView } from "@/features/runs/run-result-view";
import { useRun } from "@/features/runs/use-run";
import { pickDraft, readDrafts, writeDraft, type PlaygroundDraft } from "./draft-store";

/** 编辑器每次按键都写 localStorage 太重，攒一下再写。 */
const DRAFT_SAVE_DEBOUNCE_MS = 400;

type CatalogState = "loading" | "ready" | "error";

/**
 * 练习场。
 *
 * 它和题目页的提交面板共用同一套运行逻辑与结果渲染（`features/runs`），
 * 差别只有一个：**这里不传 `problemId`**，服务端因此不校验任何题目，
 * 只编译执行源码 + stdin。
 *
 * 页面本身不套 `SessionGate`：访客可以打开、可以看语言目录、可以在编辑器里
 * 敲字（草稿就存在本地），只有「运行」需要登录——运行要占用判题资源。
 * 这与站里「入口公开、内容详情要登录」是同一条规矩，只是练习场没有详情页，
 * 所以门禁落在唯一的动作上。
 */
export function PlaygroundClient() {
  const { t } = useI18n();
  const hasSession = useBrowserSessionAvailable();
  const needsSession = !hasSession;
  const compact = useCompactLayout();

  const [languages, setLanguages] = useState<JudgeLanguage[]>([]);
  const [catalogState, setCatalogState] = useState<CatalogState>("loading");
  const [catalogMessage, setCatalogMessage] = useState("");
  const [edited, setEdited] = useState<WorkspaceValue | null>(null);
  const [showIO, setShowIO] = useState(false);
  const { state: runState, run, continuePolling } = useRun();

  useEffect(() => {
    listEnabledLanguages(createBrowserApiClient())
      .then((result) => {
        setLanguages(result.items);
        setCatalogState("ready");
      })
      .catch((error: unknown) => {
        setCatalogMessage(
          error instanceof Error
            ? error.message
            : getApiMode() === "http"
              ? t("problems.languageCatalogUnavailableHttp")
              : t("problems.languageCatalogUnavailable"),
        );
        setCatalogState("error");
      });
  }, [t]);

  /**
   * 初始工作区在**渲染期派生**，不用 effect 写 state。
   *
   * 语言目录是异步到达的，所以「第一门语言 + 该语言的草稿」只能在拿到目录后
   * 才成立。用 effect 去 setState 会触发一轮级联渲染，而且顺序上和
   * `CodeWorkspace` 的模板种入打架——`CodeWorkspace` 会把空源码当作未种入
   * 并写入起始模板，先挂载再恢复草稿的话，用户存的代码会被模板顶掉。
   *
   * 派生写法天然没有这个问题：`workspace` 为空时根本不渲染编辑器。
   */
  const restoredWorkspace = useMemo<WorkspaceValue | null>(() => {
    if (languages.length === 0) return null;

    const languageId = languages[0].id;
    const draft = pickDraft(readDrafts(browserStorage()), languageId);
    return {
      languageId,
      // 没有草稿就给空串，交给 CodeWorkspace 种该语言的模板。
      sourceCode: draft?.sourceCode ?? "",
      stdin: draft?.stdin ?? "",
    };
  }, [languages]);

  const workspace = edited ?? restoredWorkspace;

  // 常驻落盘：编辑器与 stdin 的改动攒 400ms 写一次。
  useEffect(() => {
    if (!workspace || workspace.languageId === undefined) return;

    const languageId = workspace.languageId;
    const draft: PlaygroundDraft = { sourceCode: workspace.sourceCode, stdin: workspace.stdin };
    const handle = setTimeout(() => writeDraft(browserStorage(), languageId, draft), DRAFT_SAVE_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [workspace]);

  /**
   * 换语言时先落盘旧语言的草稿。
   *
   * 上面的防抖 effect 在依赖变化时会取消尚未触发的写入，所以最后一次按键
   * 有可能丢掉——换语言是唯一会「丢掉旧语言上下文」的动作，必须在这里补一次。
   *
   * 新语言有草稿就恢复它；没有则把 `next` 原样交给 CodeWorkspace，
   * 由它决定是换模板（用户没写过）还是保留源码（用户写过）。
   */
  const handleWorkspaceChange = useCallback(
    (next: WorkspaceValue) => {
      const outgoing = workspace?.languageId;
      if (workspace && outgoing !== undefined && next.languageId !== outgoing) {
        writeDraft(browserStorage(), outgoing, { sourceCode: workspace.sourceCode, stdin: workspace.stdin });

        const restored = pickDraft(readDrafts(browserStorage()), next.languageId);
        if (restored) {
          setEdited({ languageId: next.languageId, sourceCode: restored.sourceCode, stdin: restored.stdin });
          return;
        }
      }
      setEdited(next);
    },
    [workspace],
  );

  const languageId = workspace?.languageId ?? languages[0]?.id;
  const hasCode = Boolean(languageId && workspace?.sourceCode.trim());
  const isRunning = runState.status === "pending";
  const canRun = !needsSession && hasCode && !isRunning;

  const handleRun = useCallback(() => {
    if (!canRun || !workspace || !languageId) return;
    setShowIO(true);
    void run({
      languageId,
      sourceCode: workspace.sourceCode,
      stdin: workspace.stdin,
    });
  }, [canRun, languageId, run, workspace]);

  usePageCommand("playground.runAction", canRun ? handleRun : null);

  const catalogNotice = useMemo(() => {
    if (catalogState === "loading") return t("playground.loadingLanguages");
    if (catalogState === "error") return catalogMessage;
    if (languages.length === 0) return t("playground.languageCatalogEmpty");
    return "";
  }, [catalogMessage, catalogState, languages.length, t]);

  return (
    <WorkspaceFrame onKeyDownCapture={runShortcut(handleRun)}>
      <header className="flex min-h-11 flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-3 text-[28px] font-semibold tracking-tight">
          <SquareTerminal size={26} className="text-soj-accent" />{t("playground.title")}
        </h1>
        <div className="flex items-center gap-3">
          {!needsSession && (
            <kbd className="hidden font-mono text-xs text-soj-muted sm:inline">
              <ShortcutModifier /> + Enter
            </kbd>
          )}
          {needsSession && compact ? (
            <SignInLink className={buttonVariants()}>{t("problems.signIn")}</SignInLink>
          ) : (
            <Button
              type="button"
              disabled={!canRun}
              loading={isRunning}
              onClick={handleRun}
              aria-keyshortcuts="Control+Enter Meta+Enter"
            >
              {!isRunning && <Play size={15} aria-hidden />}
              {needsSession ? t("playground.signInToRun") : isRunning ? t("playground.running") : t("playground.runAction")}
            </Button>
          )}
        </div>
      </header>
      {catalogNotice ? (
        catalogState === "loading" ? (
          <div role="status"><span className="sr-only">{catalogNotice}</span><Skeleton className="h-[60vh]" /></div>
        ) : (
          <p role="alert" className="rounded-soj-md border border-soj-warning/35 bg-soj-warning/10 px-4 py-3 text-sm text-soj-text">
            {catalogNotice}
          </p>
        )
      ) : workspace && (
        <WorkspaceSplit
          playground
          showRight={showIO}
          onSwitch={setShowIO}
          leftSize="67%"
          left={
            <CodeWorkspace
              languages={languages}
              initialLanguageId={workspace.languageId}
              value={workspace}
              onChange={handleWorkspaceChange}
              fill
              showStdin={false}
            />
          }
          right={
            <div className="flex h-full min-w-0 flex-col gap-4">
              <Panel className="p-4">
                <StdinField
                  value={workspace.stdin}
                  onChange={(stdin) => handleWorkspaceChange({ ...workspace, stdin })}
                  className="h-[16dvh] max-h-[30dvh] min-h-24 bg-soj-surface/50"
                  showHint={false}
                />
              </Panel>
              <Panel variant="flush" className="flex min-h-0 flex-1 flex-col" aria-label={t("playground.output")}>
                <PanelHeader
                  title={<span className="flex items-center gap-2"><Terminal size={17} className="text-soj-accent" aria-hidden />{t("playground.output")}</span>}
                  className="shrink-0"
                />
                <PanelBody className="flex min-h-0 flex-1 flex-col overflow-auto py-4">
                  {needsSession ? (
                    <EmptyState
                      className="my-auto"
                      compact
                      icon={LockKeyhole}
                      title={t("playground.signInToRun")}
                      action={
                        <SignInLink className={buttonVariants({ variant: "secondary", size: "sm" })}>
                          {t("problems.signIn")}
                        </SignInLink>
                      }
                    />
                  ) : runState.status === "idle" ? (
                    <EmptyState className="my-auto" compact icon={SquareTerminal} title={t("playground.outputIdle")} />
                  ) : (
                    <RunResultView state={runState} onContinuePolling={() => void continuePolling()} />
                  )}
                </PanelBody>
              </Panel>
            </div>
          }
        />
      )}
    </WorkspaceFrame>
  );
}
