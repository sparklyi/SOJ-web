"use client";

import { type FormEvent, useState } from "react";
import NumberFlow from "@number-flow/react";
import { toast } from "sonner";
import { Activity, Ban, Clock3, Inbox, Plus, RefreshCw, UserRound } from "@/components/icons";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableHead, TableHeaderCell, TableRow, TableCell } from "@/components/ui/table";
import { PermissionGate, rejudgeStatusMessageKey } from "@/components/auth/permission-gate";
import { PageShell } from "@/components/layout/page-shell";
import { useI18n } from "@/components/providers/i18n-provider";
import { StatusPill } from "@/components/soj/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createBrowserApiClient } from "@/lib/api/client";
import type { RejudgeBatch, RejudgeBatchStatus } from "@/lib/api/types";
import { useAuth } from "@/components/providers/auth-provider";
import { contestDate } from "@/features/contests/detail/contest-schedule";
import { parsePositiveId } from "@/lib/domain/id";
import { contestCapabilities } from "@/lib/domain/contest";
import { ApiError } from "@/lib/api/errors";
import { useContestAccess } from "@/lib/auth/contest-access";
import { cancelRejudgeBatch, createRejudgeBatch, getRejudgeBatch, listRejudgeBatches, type RejudgeTarget } from "./api";

type TargetKind = RejudgeTarget["kind"];

/** Each entry in the global history still requires its own target-specific access check. */
export function RejudgeConsole() {
  const { t } = useI18n();

  return (
    <PageShell icon={RefreshCw} title={t("rejudge.title")}>
      <PermissionGate anyOf={["submission.rejudge"]}>
        <RejudgeBoard />
      </PermissionGate>
    </PageShell>
  );
}

/**
 * Contest console. The backend authorizes a contest rejudge through
 * `requireContestJudge` — admin/root, the contest owner, `contest.manage`, or
 * `contest.judge` — and the last two are only ever granted per contest with
 * `role.invalid_role` guarding the global endpoint, so the decision has to come
 * from the contest payload rather than the session.
 */
export function ContestRejudgeConsole({ contestId }: { contestId: number }) {
  const { t } = useI18n();
  const access = useContestAccess(contestId);

  return (
    <PageShell
      icon={RefreshCw}
      title={`${t("rejudge.title")} · #${contestId}`}
    >
      <PermissionGate anyOf={["contest.manage_all"]} override={access.judge}>
        <RejudgeBoard key={contestId} contestId={contestId} ended={access.ended} />
      </PermissionGate>
    </PageShell>
  );
}

const intervalMs = 15_000;
const processing = (batch: RejudgeBatch) => batch.status === "queued" || batch.status === "running";

function RejudgeBoard({ contestId, ended }: { contestId?: number; ended?: boolean }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const [targetKind, setTargetKind] = useState<TargetKind>("problem");
  const [targetValue, setTargetValue] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState<number>();
  const [selectedId, setSelectedId] = useState<number>();
  const [revision, setRevision] = useState(0);

  function refresh() {
    setRevision((value) => value + 1);
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || ended === false) return;
    setAccepted(undefined);
    const id = contestId ?? parsePositiveId(targetValue);
    if (id === null) {
      setError(t("rejudge.needTarget"));
      return;
    }
    if (!reason.trim()) {
      setError(t("rejudge.needReason"));
      return;
    }
    setPending(true);
    setError("");
    try {
      const client = createBrowserApiClient();
      const target: RejudgeTarget =
        contestId !== undefined || targetKind === "contest"
          ? { kind: "contest", contestId: id }
          : { kind: "problem", problemId: id };
      if (target.kind === "contest") {
        const contest = await client.contests.get(id);
        if (contest.id !== id || !contestCapabilities(contest, user).judge) {
          setError(t("rejudge.contestDenied"));
          return;
        }
        if (contest.status !== "ended") {
          setError(t("rejudge.waitForEnd"));
          return;
        }
      }
      const batch = await createRejudgeBatch(target, reason.trim(), client);
      setReason("");
      setTargetValue("");
      setSelectedId(batch.id);
      refresh();
      setAccepted(batch.id);
    } catch (cause) {
      const denied =
        (contestId !== undefined || targetKind === "contest") && cause instanceof ApiError && cause.status === 403;
      setError(denied ? t("rejudge.contestDenied") : cause instanceof Error ? cause.message : t("rejudge.failed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <form onSubmit={handleCreate} className="soj-panel grid gap-3 p-5">
        <div className="grid grid-cols-1 gap-4 lg:flex lg:items-end">
          {contestId === undefined ? (
            <>
              <div className="grid gap-2 lg:w-48">
                <span className="text-sm font-medium">{t("rejudge.target")}</span>
                <Select
                  disabled={pending}
                  value={targetKind}
                  onValueChange={(value) => {
                    setTargetKind(value as TargetKind);
                    setTargetValue("");
                    setError("");
                  }}
                >
                  <SelectTrigger className="h-11 w-full" aria-label={t("rejudge.target")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="problem">{t("rejudge.targetProblem")}</SelectItem>
                    <SelectItem value="contest">{t("rejudge.targetContest")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="lg:w-40">
                <Input
                  name="rejudge-target"
                  disabled={pending}
                  label={targetKind === "problem" ? t("rejudge.targetProblem") : t("rejudge.targetContest")}
                  value={targetValue}
                  onChange={(event) => setTargetValue(event.target.value)}
                  inputMode="numeric"
                />
              </div>
            </>
          ) : (
            <div className="grid min-w-44 gap-2">
              <span className="text-sm font-medium">{t("rejudge.target")}</span>
              <span className="soj-well flex h-11 items-center px-3 font-mono text-sm">
                {t("rejudge.targetContest")} #{contestId}
              </span>
            </div>
          )}
          <div className="min-w-0 flex-1">
            <Input
              name="rejudge-reason"
              disabled={pending}
              maxLength={500}
              label={t("rejudge.reason")}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t("rejudge.reasonPlaceholder")}
            />
          </div>
          <Button type="submit" loading={pending} disabled={ended === false} className="h-11">
            {!pending && <Plus size={16} />}
            {t("rejudge.create")}
          </Button>
        </div>
        {accepted && (
          <p role="status" className="inline-flex gap-2 text-sm text-soj-success">
            <span className="font-mono">#{accepted}</span>
            <span>{t("rejudge.created")}</span>
          </p>
        )}
        {ended === false && <p className="text-sm text-soj-muted">{t("rejudge.waitForEnd")}</p>}
        {error && (
          <p role="alert" className="text-sm text-soj-danger">
            {error}
          </p>
        )}
      </form>
      <BatchBrowser key={revision} contestId={contestId} selectedId={selectedId} select={setSelectedId} refresh={refresh} />
    </div>
  );
}

type BatchProps = {
  contestId?: number;
  selectedId?: number;
  select: (id: number) => void;
  refresh: () => void;
};

function BatchBrowser({ contestId, selectedId, select, refresh }: BatchProps) {
  const { t } = useI18n();
  const state = useAuthedData(
    () => listRejudgeBatches(contestId === undefined ? {} : { contestId }, createBrowserApiClient()),
    { intervalMs, while: ({ items }) => items.some(processing) },
  );
  if (state.status === "loading") return <Skeleton className="h-64" />;
  if (state.status !== "ready") return <LoadFailure retry={refresh} />;
  const batches = state.data.items;
  const current = batches.find((batch) => batch.id === selectedId) ?? batches[0];
  return (
    <div className="grid min-w-0 grid-cols-1 md:grid-cols-[minmax(260px,28%)_minmax(0,1fr)] items-start gap-5">
      <Panel variant="flush" className="min-w-0">
        <PanelHeader
          title={
            <span className="flex items-center gap-2">
              <Clock3 size={16} className="text-soj-accent" />
              {t("rejudge.batches")}
            </span>
          }
          action={
            <Button type="button" variant="ghost" size="xs" iconOnly onClick={refresh} aria-label={t("common.refresh")}>
              <RefreshCw size={15} />
            </Button>
          }
          className="items-center"
        />
        {state.stale && (
          <p role="status" className="p-3 text-sm text-soj-warning">
            {t("common.refreshFailed")}
          </p>
        )}
        <ul className="grid max-h-[58dvh] gap-1 overflow-auto p-2">
          {batches.map((batch) => (
            <li className="min-w-0" key={batch.id}>
              <Button
                type="button"
                variant="ghost"
                size="bare"
                aria-pressed={batch.id === current.id}
                onClick={() => select(batch.id)}
                className="grid w-full grid-cols-1 justify-items-stretch gap-1.5 rounded-soj-md px-4 py-3 text-left aria-pressed:border-soj-accent/20 aria-pressed:bg-soj-accent/8"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-soj-muted">#{batch.id}</span>
                  <StatusPill tone={rejudgeTone(batch.status)} withDot={processing(batch)}>
                    {t(rejudgeStatusMessageKey(batch.status))}
                  </StatusPill>
                </span>
                <span className="truncate text-[15px] font-semibold text-soj-text">{batch.requestReason}</span>
                <span className="text-[13px] font-normal text-soj-muted">
                  {batch.problemId
                    ? `${t("rejudge.targetProblem")} ${batch.problemId}`
                    : `${t("rejudge.targetContest")} ${batch.contestId}`}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      </Panel>
      {current ? (
        <BatchDetail key={current.id} id={current.id} refresh={refresh} />
      ) : (
        <Panel>
          <EmptyState icon={Inbox} title={t("rejudge.batchesEmpty")} />
        </Panel>
      )}
    </div>
  );
}

function LoadFailure({ retry }: { retry: () => void }) {
  const { t } = useI18n();
  return (
    <Panel>
      <EmptyState
        icon={Inbox}
        title={t("rejudge.failed")}
        action={
          <Button type="button" variant="outline" onClick={retry}>
            <RefreshCw size={16} />
            {t("common.refresh")}
          </Button>
        }
      />
    </Panel>
  );
}

function BatchDetail({ id, refresh }: { id: number; refresh: () => void }) {
  const { t, locale } = useI18n();
  const [denied, setDenied] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const state = useAuthedData(() => getRejudgeBatch(id, createBrowserApiClient()), {
    intervalMs,
    while: ({ batch }) => !denied && processing(batch),
  });

  async function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || denied || state.status !== "ready" || !processing(state.data.batch) || state.data.batch.canceledAt)
      return;
    if (!cancelReason.trim()) {
      setError(t("rejudge.needReason"));
      return;
    }
    setPending(true);
    setError("");
    try {
      await cancelRejudgeBatch(id, cancelReason.trim(), createBrowserApiClient());
      toast.success(t("rejudge.canceled"), { id: "rejudge-canceled" });
      refresh();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 403) {
        setDenied(true);
        return;
      }
      setError(cause instanceof Error ? cause.message : t("rejudge.failed"));
    } finally {
      setPending(false);
    }
  }

  if (state.status === "loading")
    return (
      <Panel className="grid gap-4 p-6">
        <span className="text-sm text-soj-muted" role="status">
          {t("status.pending")}
        </span>
        <Skeleton className="h-40" />
      </Panel>
    );
  if (denied || state.status !== "ready") {
    const forbidden = denied || (state.status === "error" && state.httpStatus === 403);
    return (
      <Panel className="flex flex-wrap items-center justify-between gap-4 p-6">
        <p role="alert" className="text-sm text-soj-danger">
          {t(forbidden ? "rejudge.detailDenied" : "rejudge.detailFailed")}
        </p>
        {!forbidden && (
          <Button variant="outline" onClick={refresh}>
            <RefreshCw size={16} />
            {t("common.refresh")}
          </Button>
        )}
      </Panel>
    );
  }
  const { batch, items } = state.data;
  const progress = batch.totalCount ? Math.min(1, batch.completedCount / batch.totalCount) : 0;
  return (
    <section className="grid min-w-0 grid-cols-1 gap-5">
      <Panel className="grid min-w-0 grid-cols-1 gap-5 p-4 sm:p-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid min-w-0 gap-1">
            <h2 className="flex items-center gap-2 font-mono text-[13px] text-soj-muted">
              <Activity size={16} className="text-soj-accent" />#{batch.id}
            </h2>
            <p className="text-lg font-semibold wrap-anywhere">{batch.requestReason}</p>
          </div>
          <StatusPill tone={rejudgeTone(batch.status)} withDot={processing(batch)}>
            {t(rejudgeStatusMessageKey(batch.status))}
          </StatusPill>
        </header>
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium">
              {t("rejudge.progress", { completed: batch.completedCount, total: batch.totalCount })}
            </span>
            <NumberFlow
              className="font-mono text-xl font-semibold text-soj-accent"
              locales={locale}
              value={progress}
              format={{ style: "percent" }}
            />
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-soj-surface-2">
            <div
              className="h-full rounded-full bg-soj-accent transition-[width] duration-500"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-2 text-[13px] text-soj-muted">
            <div className="flex items-center gap-2">
              <dt>{t("rejudgeStatus.failed")}</dt>
              <dd className="font-mono font-semibold text-soj-danger">{batch.failedCount}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt>{t("rejudgeStatus.canceled")}</dt>
              <dd className="font-mono font-semibold">{batch.canceledCount}</dd>
            </div>
            <div className="flex items-center gap-2">
              <UserRound size={14} />
              <dt>{t("roles.userId")}</dt>
              <dd className="font-mono">{batch.requestedByUserId}</dd>
            </div>
          </dl>
        </div>
        {state.stale && (
          <p role="status" className="text-sm text-soj-warning">
            {t("common.refreshFailed")}
          </p>
        )}
        <p className="text-[13px] text-soj-muted">
          {t("rejudge.requested")} <time dateTime={batch.requestedAt}>{contestDate(batch.requestedAt, locale)}</time>
        </p>
        {batch.canceledAt && (
          <p className="text-sm text-soj-muted wrap-anywhere">
            {t("rejudge.cancelPrompt")} · #{batch.canceledByUserId} · {contestDate(batch.canceledAt, locale)} ·{" "}
            {batch.cancelReason}
          </p>
        )}
        {processing(batch) && !batch.canceledAt && (
          <form onSubmit={cancel} className="grid gap-2 border-t border-soj-line pt-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <Input
                  name="rejudge-cancel-reason"
                  disabled={pending}
                  maxLength={500}
                  aria-label={t("rejudge.cancelPrompt")}
                  placeholder={t("rejudge.cancelPrompt")}
                  value={cancelReason}
                  className="h-10"
                  onChange={(event) => setCancelReason(event.target.value)}
                />
              </div>
              <Button type="submit" variant="danger" loading={pending}>
                {!pending && <Ban size={15} />}
                {t("rejudge.cancel")}
              </Button>
            </div>
            {error && (
              <p className="text-sm text-soj-danger" role="alert">
                {error}
              </p>
            )}
          </form>
        )}
      </Panel>
      <Panel variant="flush">
        <PanelHeader title={t("rejudge.items")} />
        {items.length === 0 ? (
          <EmptyState title={t("rejudge.itemsEmpty")} compact />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label={t("rejudge.items")}
            className="max-h-[37dvh] overflow-auto focus-visible:-outline-offset-2"
          >
            <Table>
              <TableHead sticky>
                <TableRow>
                  {(["rejudge.submission", "rejudge.attempt", "home.status", "rejudge.updated"] as const).map((key) => (
                    <TableHeaderCell key={key}>{t(key)}</TableHeaderCell>
                  ))}
                </TableRow>
              </TableHead>
              <tbody>
                {items.map((item) => (
                  <TableRow key={item.attemptId}>
                    <TableCell className="font-mono">#{item.submissionId}</TableCell>
                    <TableCell className="font-mono text-soj-muted">#{item.attemptId}</TableCell>
                    <TableCell>
                      <StatusPill tone={rejudgeTone(item.status)}>{t(rejudgeStatusMessageKey(item.status))}</StatusPill>
                    </TableCell>
                    <TableCell className="wrap-anywhere text-soj-muted">
                      <time dateTime={item.updatedAt}>{contestDate(item.updatedAt, locale)}</time>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Panel>
    </section>
  );
}

function rejudgeTone(status: RejudgeBatchStatus) {
  switch (status) {
    case "completed":
      return "success" as const;
    case "failed":
      return "danger" as const;
    case "running":
      return "accent" as const;
    case "canceled":
      return "warning" as const;
    default:
      return "neutral" as const;
  }
}
