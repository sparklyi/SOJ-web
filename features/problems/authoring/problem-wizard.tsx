"use client";

import { toast } from "sonner";
import { ArrowLeft, ArrowUpRight, FileText, SquarePen } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Activity, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthWall } from "@/components/auth/auth-wall";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { LocalizedLink, NavigationGuard } from "@/components/i18n/localized-link";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { StatusPill } from "@/components/soj/status-pill";
import { PageHeader } from "@/components/ui/page-header";
import { ApiError } from "@/lib/api/errors";
import { createBrowserApiClient } from "@/lib/api/client";
import type {
  AuthoringStepKey,
  ProblemAuthoringFlow,
  ProblemAuthoringState,
  ProblemCreateInput,
  ProblemStatementInput,
  TestcaseFinding,
} from "@/lib/api/types";
import type { MessageKey } from "@/lib/i18n/messages";
import styles from "./authoring-stepper.module.css";
import { AuthoringStepper } from "./authoring-stepper";
import { AUTHORING_STEP_KEYS, resolveAuthoringStep } from "./flow";
import { publicationStatusMessageKey } from "./publication-status";
import { CreateStep } from "./steps/create-step";
import { ReviewStep } from "./steps/review-step";
import { StatementStep } from "./steps/statement-step";
import { TestcaseStep } from "./steps/testcase-step";

type LoadState =
  | { status: "loading" }
  | { status: "auth" }
  | { status: "error"; message: string }
  | { status: "ready"; data: ProblemAuthoringState };

const CREATE_FLOW: ProblemAuthoringFlow = {
  currentStep: "create",
  remaining: AUTHORING_STEP_KEYS.length,
  steps: AUTHORING_STEP_KEYS.map((key) => ({ key, status: "todo" as const })),
};

type ProblemWizardProps = {
  /** 缺省即为「新建」模式（第一步建题）。 */
  problemId?: number;
  initialStep?: string | null;
};

export function ProblemWizard(props: ProblemWizardProps) {
  const { user } = useAuth();
  return <Wizard key={`${user?.id}-${props.problemId}`} {...props} />;
}

function Wizard({ problemId, initialStep }: ProblemWizardProps) {
  const router = useRouter();
  const { status: authStatus, can } = useAuth();
  const { t, localize } = useI18n();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [leave, setLeave] = useState<(() => void) | null>(null);

  function confirmLeave(target: string | (() => void)) {
    setLeave(() => typeof target === "string" ? () => router.push(target) : target);
  }

  useEffect(() => {
    if (!unsaved) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [findings, setFindings] = useState<TestcaseFinding[]>([]);
  const [warnings, setWarnings] = useState<TestcaseFinding[]>([]);

  const load = useCallback(async () => {
    if (!problemId) return;
    const data = await createBrowserApiClient().problems.getAuthoringState(problemId);
    setState({ status: "ready", data });
  }, [problemId]);

  const needsLoad = state.status !== "ready";
  useEffect(() => {
    if (authStatus !== "authenticated" || !problemId || !needsLoad) return;
    let active = true;

    async function start() {
      try {
        await load();
      } catch (cause) {
        if (active)
          setState({ status: "error", message: cause instanceof Error ? cause.message : t("authoring.unableLoadState") });
      }
    }
    void start();

    return () => {
      active = false;
    };
  }, [authStatus, problemId, needsLoad, load, t]);

  const client = useMemo(() => createBrowserApiClient().problems, []);

  async function command(action: () => Promise<unknown>, successKey: MessageKey) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await load();
      toast.success(t(successKey));
    } catch (cause) {
      setMessage({ tone: "danger", text: cause instanceof Error ? cause.message : t("authoring.commandFailed") });
    } finally {
      setBusy(false);
    }
  }

  async function create(input: ProblemCreateInput) {
    setBusy(true);
    setMessage(null);
    try {
      const problem = await client.create(input);
      router.push(localize(`/manage/problems/${problem.id}?step=statement`));
    } catch (cause) {
      const text =
        cause instanceof ApiError && cause.status === 403
          ? t("authoring.accessRequired")
          : cause instanceof Error
            ? cause.message
            : t("authoring.unableCreateProblem");
      setMessage({ tone: "danger", text });
      setBusy(false);
    }
  }

  async function upload(file: File) {
    if (!problemId) return;
    setBusy(true);
    setMessage(null);
    setFindings([]);
    setWarnings([]);
    try {
      const uploaded = await client.uploadTestcases(problemId, { archive: file });
      setWarnings(uploaded.warnings);
      await load();
      toast.success(t("authoring.testcaseArchiveUploaded"));
    } catch (cause) {
      if (cause instanceof ApiError && cause.details?.findings && cause.details.findings.length > 0) {
        setFindings(cause.details.findings);
        setMessage({ tone: "danger", text: cause.message });
      } else {
        setMessage({ tone: "danger", text: cause instanceof Error ? cause.message : t("authoring.commandFailed") });
      }
    } finally {
      setBusy(false);
    }
  }

  function selectStep(step: AuthoringStepKey) {
    if (!problemId) return;
    if (step === "create") return;
    setMessage(null);
    router.replace(localize(`/manage/problems/${problemId}?step=${step}`));
  }

  // 未登录 / 会话加载中：无论建题还是编辑都先过登录门。
  if (authStatus === "loading") {
    return <GateShell title={t("authoring.loadingWorkspace")} />;
  }
  if (authStatus === "anonymous") {
    return (
      <GateShell title={t("authoring.authRequired")}>
        <AuthWall
          title={t("gate.signInRequired")}
          body={t("gate.signInBody")}
          actionHref="/auth/login"
          actionLabel={t("gate.signIn")}
        />
      </GateShell>
    );
  }

  /* ---------- 新建模式：只有第一步建题 ---------- */
  if (!problemId) {
    if (!can("problem.create")) return <GateShell title={t("authoring.accessRequired")} />;
    return (
      <PageShell className="py-6">
        <div className={styles.studio}>
          <header className={styles.banner}>
            <div>
              <LocalizedLink className={styles.back} href="/manage/problems">
                <ArrowLeft size={15} />
                {t("authoring.ownedProblems")}
              </LocalizedLink>
              <h1>{t("authoring.createProblem")}</h1>
            </div>
          </header>
          <div className={styles.layout}>
            <AuthoringStepper flow={CREATE_FLOW} current="create" onSelect={selectStep} />
            <div className={styles.stage}>
              {message ? <Message tone={message.tone}>{message.text}</Message> : null}
              <CreateStep busy={busy} onCreate={create} />
            </div>
          </div>
        </div>
      </PageShell>
    );
  }

  /* ---------- 编辑模式：拉取 authoring state ---------- */
  const viewState: LoadState = state;
  if (viewState.status !== "ready") {
    return (
      <GateShell title={viewState.status === "error" ? t("authoring.unableOpenProblem") : t("authoring.loadingWorkspace")}>
        {viewState.status === "error" ? <p className="text-sm text-soj-danger">{viewState.message}</p> : null}
      </GateShell>
    );
  }

  const data = viewState.data;
  const currentStep = resolveAuthoringStep(data.flow, initialStep);

  return (
    <NavigationGuard value={unsaved ? confirmLeave : null}>
      <Dialog
        open={Boolean(leave)}
        onOpenChange={(open) => {
          if (!open) setLeave(null);
        }}
      >
        <DialogContent className="grid gap-4 p-6">
          <DialogTitle>{t("authoring.studio.discardTitle")}</DialogTitle>
          <DialogDescription className="mt-0">{t("authoring.studio.discardHint")}</DialogDescription>
          <div className="mt-2 flex justify-end gap-3">
            <Button variant="outline" onClick={() => setLeave(null)}>
              {t("authoring.studio.stay")}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setLeave(null);
                leave?.();
              }}
            >
              {t("authoring.studio.discard")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <PageShell className="py-6">
        <div className={styles.studio}>
          <header className={styles.banner}>
            <div>
              <LocalizedLink className={styles.back} href="/manage/problems">
                <ArrowLeft size={15} />
                {t("authoring.ownedProblems")}
              </LocalizedLink>
              <span className="font-mono text-sm text-soj-muted">P{data.problem.id}</span>
              <h1>{data.problem.title}</h1>
            </div>
            <div>
              <StatusPill tone={data.problem.publicationStatus === "published" ? "success" : "warning"}>
                {t(publicationStatusMessageKey(data.problem.publicationStatus))}
              </StatusPill>
              {data.problem.publicationStatus === "published" && data.problem.visibility === "public" && (
                <LocalizedLink
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                  href={`/problems/${data.problem.id}`}
                >
                  {t("authoring.openProblem")}
                  <ArrowUpRight size={15} />
                </LocalizedLink>
              )}
            </div>
          </header>

          <div className={styles.layout}>
            <AuthoringStepper flow={data.flow} current={currentStep} onSelect={selectStep} data={data} />
            <div className={styles.stage}>
              {message ? <Message tone={message.tone}>{message.text}</Message> : null}

              {unsaved && currentStep !== "statement" && (
                <div
                  className="flex items-center gap-3 rounded-soj-md border border-soj-warning/30 bg-soj-warning/5 px-4 py-2 text-sm text-soj-warning"
                  role="status"
                >
                  <FileText size={16} />
                  {t("authoring.unsavedHint")}
                  <Button variant="link" type="button" className="ml-auto" onClick={() => selectStep("statement")}>
                    {t("authoring.backToDraft")}
                  </Button>
                </div>
              )}
              <Activity mode={currentStep === "statement" ? "visible" : "hidden"}>
                <StatementStep
                  statement={data.statement}
                  busy={busy}
                  onDirtyChange={setUnsaved}
                  onSave={(input: ProblemStatementInput) =>
                    command(() => client.saveStatement(data.problem.id, input), "authoring.statementSaved")
                  }
                />
              </Activity>
              <Activity mode={currentStep === "testcase" ? "visible" : "hidden"}>
                <TestcaseStep
                  key={data.testcaseSet?.id}
                  testcaseSet={data.testcaseSet}
                  findings={findings}
                  warnings={warnings}
                  busy={busy}
                  onUpload={upload}
                  problemId={data.problem.id}
                  active={currentStep === "testcase"}
                  onBusyChange={setBusy}
                  onReady={() => selectStep("review")}
                />
              </Activity>
              {currentStep === "review" ? (
                <ReviewStep
                  onSelect={selectStep}
                  state={data}
                  busy={busy}
                  onSubmit={() => command(() => client.submitReview(data.problem.id), "authoring.reviewSubmitted")}
                />
              ) : null}
            </div>
          </div>
        </div>
      </PageShell>
    </NavigationGuard>
  );
}

function GateShell({ title, children }: { title: string; children?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <PageShell>
      <div className="grid min-w-0 grid-cols-1 gap-6">
        <PageHeader icon={SquarePen} eyebrow={t("authoring.console")} title={title} />
        {children}
      </div>
    </PageShell>
  );
}

function Message({ tone, children }: { tone: "success" | "danger"; children: React.ReactNode }) {
  return (
    <p className={tone === "success" ? "text-sm text-soj-success" : "text-sm text-soj-danger"} role="status">
      {children}
    </p>
  );
}
