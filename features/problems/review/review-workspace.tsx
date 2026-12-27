"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PermissionGate } from "@/components/auth/permission-gate";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { Check, CircleCheck, FileText, History, Inbox, ListChecks, RefreshCw, RotateCcw, UserRound } from "@/components/icons";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { DifficultyLabel } from "@/components/soj/difficulty-composition";
import { StatusPill } from "@/components/soj/status-pill";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { createBrowserApiClient } from "@/lib/api/client";
import type { AuthoringProblem, ProblemReviewEvent, ReviewDecision } from "@/lib/api/types";
import { canDecideReview, gatePermissions } from "@/lib/auth/gates";
import { problemVisibilityLabelKey } from "@/lib/domain/problem";
import type { MessageKey } from "@/lib/i18n/messages";
import { publicationStatusMessageKey } from "../authoring/publication-status";
import { getProblem } from "../api";
import { StatementContent } from "../authoring/steps/statement-preview";
import { decideProblemReview, listProblemReviewEvents, listProblemReviewQueue } from "./api";

export function ReviewWorkspace({ initialId }: { initialId?: number } = {}) {
  const { t } = useI18n();
  const { user } = useAuth();
  return (
    <PageShell icon={CircleCheck} title={t("review.title")} description={t("review.description")}>
      <PermissionGate anyOf={gatePermissions["problem.review.queue"]}>
        <ReviewWorkspaceContent key={user?.id} initialId={initialId} />
      </PermissionGate>
    </PageShell>
  );
}

function ReviewWorkspaceContent({ initialId }: { initialId?: number }) {
  const [revision, setRevision] = useState(0);
  // A comment is private to this reviewer, problem and tab. Do not carry it
  // into the next decision when changing the selection or reloading the queue.
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  return (
    <ReviewQueue
      key={revision}
      initialId={initialId}
      reload={() => setRevision((value) => value + 1)}
      drafts={drafts}
      write={(id, text) => setDrafts((current) => ({ ...current, [id]: text }))}
    />
  );
}

type QueueProps = { initialId?: number; reload: () => void; drafts: Record<number, string>; write: (id: number, text: string) => void };

function ReviewQueue({ initialId, reload, drafts, write }: QueueProps) {
  const { t } = useI18n();
  const state = useAuthedData(() => listProblemReviewQueue(createBrowserApiClient()));
  const [selectedId, setSelectedId] = useState<number | undefined>(initialId);
  if (state.status === "loading") return <Skeleton className="h-80" />;
  const refresh = (
    <Button type="button" variant="ghost" size="sm" iconOnly aria-label={t("common.refresh")} onClick={reload}>
      <RefreshCw size={16} />
    </Button>
  );
  if (state.status !== "ready" || !state.data.items.length) {
    return (
      <Panel>
        <EmptyState
          icon={Inbox}
          title={t(state.status === "ready" ? "review.queueEmpty" : "common.loadError")}
          action={refresh}
        />
      </Panel>
    );
  }
  const problems = state.data.items;
  const selected = problems.find((problem) => problem.id === selectedId) ?? problems[0];
  return (
    <div className="grid grid-cols-[minmax(210px,21%)_minmax(0,1fr)_minmax(280px,26%)] items-start gap-5">
      <Panel variant="flush" className="min-w-0">
        <PanelHeader
          title={
            <span className="flex items-center gap-2">
              <ListChecks size={16} className="text-soj-accent" />
              {t("review.queue")}
            </span>
          }
          className="items-center py-3"
          action={refresh}
        />
        <ul className="grid max-h-[60dvh] grid-cols-1 gap-1 overflow-auto p-2">
          {problems.map((problem) => (
            <li key={problem.id}>
              <Button
                type="button"
                size="bare"
                variant="ghost"
                aria-pressed={problem.id === selected.id}
                onClick={() => setSelectedId(problem.id)}
                className="grid w-full grid-cols-1 justify-items-stretch gap-1 rounded-soj-md px-3 py-3 text-left aria-pressed:border-soj-accent/20 aria-pressed:bg-soj-accent/8 aria-pressed:text-soj-accent"
              >
                <span className="truncate text-[15px] font-semibold">{problem.title}</span>
                <span className="truncate font-mono text-xs font-normal text-soj-muted">#{problem.id}</span>
              </Button>
            </li>
          ))}
        </ul>
      </Panel>
      <ReviewStatement key={selected.id} problem={selected} />
      <aside className="grid min-w-0 grid-cols-1 gap-4">
        <Decision
          problem={selected}
          comment={drafts[selected.id] ?? ""}
          edit={(text) => write(selected.id, text)}
          done={reload}
        />
        <ReviewHistory key={`history-${selected.id}`} id={selected.id} />
      </aside>
    </div>
  );
}

function ReviewStatement({ problem }: { problem: AuthoringProblem }) {
  const { t } = useI18n();
  // Reviewers can read a submitted statement, but the authoring endpoint requires edit rights.
  const state = useAuthedData(() => getProblem(problem.id, createBrowserApiClient()));
  return (
    <Panel variant="flush" className="min-w-0">
      <header className="grid gap-3 border-b border-soj-line p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-xl font-semibold wrap-anywhere">{problem.title}</h2>
          <DifficultyLabel difficulty={problem.difficulty} t={t} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusPill tone="info">{t(publicationStatusMessageKey(problem.publicationStatus))}</StatusPill>
          <StatusPill>{t(problemVisibilityLabelKey[problem.visibility])}</StatusPill>
          {state.status === "ready" && <StatusPill>{t("review.samples", { count: state.data.samples.length })}</StatusPill>}
          <span
            className="ml-auto inline-flex items-center gap-1.5 font-mono text-xs text-soj-muted"
            title={t("roles.userId")}
          >
            <UserRound size={14} />#{problem.ownerUserId}
          </span>
        </div>
      </header>
      <div
        role="region"
        aria-label={t("problem.statement")}
        tabIndex={0}
        className="grid max-h-[max(380px,calc(100dvh-var(--soj-nav-height)-290px))] grid-cols-1 gap-5 overflow-y-auto p-5 focus-visible:-outline-offset-2"
      >
        {state.status === "loading" ? (
          <Skeleton className="h-48" />
        ) : state.status !== "ready" ? (
          <EmptyState icon={Inbox} title={t("common.loadError")} />
        ) : state.data.content.trim() ? (
          <StatementContent value={state.data} />
        ) : (
          <EmptyState icon={FileText} title={t("review.noStatement")} />
        )}
      </div>
    </Panel>
  );
}

type DecisionProps = { problem: AuthoringProblem; comment: string; edit: (value: string) => void; done: () => void };

function Decision({ problem, comment, edit, done }: DecisionProps) {
  const { t } = useI18n();
  const { user, can } = useAuth();
  const [pending, setPending] = useState<ReviewDecision>();
  const [error, setError] = useState<{ problemId: number; message: string }>();

  if (problem.ownerUserId === user?.id && !can("problem.manage_all")) {
    return <Panel className="p-5 text-sm text-soj-warning">{t("review.selfReviewBlocked")}</Panel>;
  }
  if (!canDecideReview(can)) return null;

  async function decide(action: ReviewDecision) {
    if (pending || (action === "request_changes" && !comment.trim())) return;
    setPending(action);
    setError(undefined);
    try {
      await decideProblemReview(problem.id, action, comment.trim(), createBrowserApiClient());
      edit("");
      toast.success(t(action === "approve" ? "review.decisionApproved" : "review.decisionSentBack"));
      done();
    } catch (cause) {
      setError({ problemId: problem.id, message: cause instanceof Error ? cause.message : t("review.decisionFailed") });
    } finally {
      setPending(undefined);
    }
  }

  return (
    <Panel className="grid gap-4 p-5">
      <Textarea
        name="review-comment"
        label={t("review.comment")}
        value={comment}
        onChange={(event) => edit(event.target.value)}
        placeholder={t("review.commentPlaceholder")}
        helperText={t("review.commentHint")}
        rows={5}
        disabled={!!pending}
      />
      {error?.problemId === problem.id && (
        <p role="alert" className="text-sm text-soj-danger">
          {error.message}
        </p>
      )}
      <div className="grid gap-2">
        <Button type="button" loading={pending === "approve"} disabled={!!pending} onClick={() => void decide("approve")}>
          {!pending && <Check size={16} />}
          {t("review.approve")}
        </Button>
        <Button
          type="button"
          variant="outline"
          loading={pending === "request_changes"}
          disabled={!!pending || !comment.trim()}
          onClick={() => void decide("request_changes")}
        >
          {!pending && <RotateCcw size={16} />}
          {t("review.requestChanges")}
        </Button>
      </div>
    </Panel>
  );
}

const decisionKeys: Record<ProblemReviewEvent["decision"], MessageKey> = {
  submit: "review.decisionSubmit",
  approve: "review.decisionApprove",
  request_changes: "review.decisionRequestChanges",
};

function ReviewHistory({ id }: { id: number }) {
  const { t, locale } = useI18n();
  const state = useAuthedData(() => listProblemReviewEvents(id, createBrowserApiClient()));
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", hourCycle: "h23" });
  return (
    <Panel variant="flush">
      <PanelHeader
        title={
          <span className="flex items-center gap-2">
            <History size={16} className="text-soj-accent" />
            {t("review.events")}
          </span>
        }
      />
      {state.status === "loading" ? (
        <Skeleton className="m-5 h-16" />
      ) : state.status !== "ready" || !state.data.length ? (
        <p className="p-5 text-sm text-soj-muted">
          {t(state.status === "ready" ? "review.eventsEmpty" : "common.loadError")}
        </p>
      ) : (
        <ol
          tabIndex={0}
          aria-label={t("review.events")}
          className="grid max-h-[40dvh] divide-y divide-soj-line overflow-auto px-5 focus-visible:-outline-offset-2"
        >
          {state.data.map((event) => (
            <li key={event.id} className="grid justify-items-start gap-2 py-4">
              <StatusPill
                tone={event.decision === "approve" ? "success" : event.decision === "request_changes" ? "warning" : "info"}
              >
                {t(decisionKeys[event.decision])}
              </StatusPill>
              <p className="text-[13px] text-soj-muted">
                {t(publicationStatusMessageKey(event.fromStatus))} → {t(publicationStatusMessageKey(event.toStatus))}
              </p>
              {event.comment && <p className="text-sm leading-6 wrap-anywhere">{event.comment}</p>}
              <time className="text-xs text-soj-faint" dateTime={event.createdAt}>
                {Number.isFinite(Date.parse(event.createdAt))
                  ? formatter.format(Date.parse(event.createdAt))
                  : event.createdAt}
              </time>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
