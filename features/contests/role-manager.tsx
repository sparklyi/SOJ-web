"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { PermissionGate, roleLabel } from "@/components/auth/permission-gate";
import { useAuthedData, type AuthedData } from "@/components/auth/use-authed-data";
import { KeyRound, RefreshCw, UserRoundPlus, Users } from "@/components/icons";
import { PageShell } from "@/components/layout/page-shell";
import { useI18n } from "@/components/providers/i18n-provider";
import { StatusPill } from "@/components/soj/status-pill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { createBrowserApiClient } from "@/lib/api/client";
import type { ContestRoleAssignment, ContestRoleList } from "@/lib/api/types";
import { useContestAccess } from "@/lib/auth/contest-access";
import { parsePositiveId } from "@/lib/domain/id";
import { grantContestRole, listContestRoles, revokeContestRole } from "./api";
import { contestDate } from "./detail/contest-schedule";

export function ContestRoleManager({ contestId }: { contestId: number }) {
  const { t } = useI18n();
  const access = useContestAccess(contestId);
  const [revision, setRevision] = useState(0);
  return (
    <PageShell
      icon={KeyRound}
      title={`${t("roles.contestTitle")} · #${contestId}`}
      description={t("roles.contestDescription")}
    >
      <PermissionGate anyOf={["contest.manage_all"]} override={access.manage}>
        <ContestRoleBoard
          key={`${contestId}:${revision}`}
          contestId={contestId}
          refresh={() => setRevision((version) => version + 1)}
        />
      </PermissionGate>
    </PageShell>
  );
}

function ContestRoleBoard({ contestId, refresh }: { contestId: number; refresh: () => void }) {
  const state = useAuthedData(() => listContestRoles(contestId, createBrowserApiClient()));
  const { t } = useI18n();
  const [userId, setUserId] = useState("");
  const [selectedRole, setRole] = useState("");
  const choices = state.status === "ready" ? state.data.availableRoles : [];
  const role = choices.find((item) => item.code === selectedRole)?.code ?? choices[0]?.code ?? "";
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleGrant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!role || pending) return;
    const parsed = parsePositiveId(userId);
    if (parsed === null) {
      setError(t("roles.needUser"));
      return;
    }
    if (!reason.trim()) {
      setError(t("roles.needReason"));
      return;
    }
    setPending(true);
    setError("");
    try {
      await grantContestRole(contestId, { userId: parsed, role, reason: reason.trim() }, createBrowserApiClient());
      setUserId("");
      setReason("");
      toast.success(t("roles.granted"));
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("roles.failed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid grid-cols-[minmax(280px,28%)_minmax(0,1fr)] items-start gap-5">
      <Panel>
        <PanelHeader
          title={
            <span className="inline-flex items-center gap-2">
              <KeyRound size={17} className="text-soj-accent" />
              {t("roles.grant")}
            </span>
          }
        />
        <form onSubmit={handleGrant} className="grid gap-5 p-5">
          <Input
            name="contest-role-user"
            label={t("roles.userId")}
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            inputMode="numeric"
          />
          <div className="grid gap-2 text-sm font-medium">
            <span>{t("roles.role")}</span>
            <Select value={role} onValueChange={setRole} disabled={!role}>
              <SelectTrigger className="h-11 w-full" aria-label={t("roles.role")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {choices.map((item) => (
                  <SelectItem key={item.code} value={item.code}>
                    {roleLabel(t, item.code, item.displayName)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Input
            name="contest-role-reason"
            label={t("roles.reasonPlaceholder")}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          {error && (
            <p role="alert" className="text-sm text-soj-danger">
              {error}
            </p>
          )}
          <Button type="submit" disabled={!role} loading={pending}>
            {!pending && <UserRoundPlus size={16} />}
            {t("roles.grant")}
          </Button>
        </form>
      </Panel>
      <Assignments state={state} contestId={contestId} refresh={refresh} />
    </div>
  );
}

function Assignments({
  contestId,
  refresh,
  state,
}: {
  contestId: number;
  refresh: () => void;
  state: AuthedData<ContestRoleList>;
}) {
  const { t, locale } = useI18n();
  return (
    <Panel variant="flush">
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Users size={17} className="text-soj-accent" />
            {t("roles.assignments")}
          </span>
        }
        className="items-center"
        action={
          <Button type="button" variant="ghost" size="xs" iconOnly onClick={refresh} aria-label={t("common.refresh")}>
            <RefreshCw size={15} />
          </Button>
        }
      />
      {state.status === "loading" ? (
        <Skeleton className="m-5 h-48" />
      ) : state.status !== "ready" || !state.data.assignments.length ? (
        <EmptyState icon={Users} title={t(state.status === "ready" ? "roles.assignmentsEmpty" : "common.loadError")} />
      ) : (
        <div className="soj-table-scroll">
          <Table>
            <TableHead sticky>
              <TableRow>
                <TableHeaderCell>{t("roles.userId")}</TableHeaderCell>
                <TableHeaderCell>{t("roles.role")}</TableHeaderCell>
                <TableHeaderCell>{t("roles.grantedAt")}</TableHeaderCell>
                <TableHeaderCell className="text-right">{t("admin.actions")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <tbody>
              {state.data.assignments.map((assignment) => {
                const label = roleLabel(
                  t,
                  assignment.role,
                  state.data.availableRoles.find((item) => item.code === assignment.role)?.displayName,
                );
                return (
                  <TableRow key={assignment.id}>
                    <TableCell className="wrap-anywhere">
                      <span className="mr-2 font-mono text-[13px] text-soj-muted">#{assignment.userId}</span>
                      <span className="font-medium">{assignment.username}</span>
                    </TableCell>
                    <TableCell>
                      <StatusPill tone="accent">{label}</StatusPill>
                    </TableCell>
                    <TableCell className="text-[13px] text-soj-muted">
                      <time dateTime={assignment.grantedAt}>{contestDate(assignment.grantedAt, locale)}</time>
                    </TableCell>
                    <TableCell className="text-right">
                      <Revoke label={label} contestId={contestId} assignment={assignment} done={refresh} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}
    </Panel>
  );
}

function Revoke({
  contestId,
  assignment,
  done,
  label,
}: {
  label: string;
  contestId: number;
  assignment: ContestRoleAssignment;
  done: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleRevoke(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason.trim()) {
      setError(t("roles.needReason"));
      return;
    }
    setPending(true);
    setError("");
    try {
      await revokeContestRole(
        contestId,
        {
          userId: assignment.userId,
          role: assignment.role,
          reason: reason.trim(),
        },
        createBrowserApiClient(),
      );
      setOpen(false);
      toast.success(t("roles.revoked"));
      done();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("roles.failed"));
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!pending) setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-soj-danger">
          {t("roles.revoke")}
        </Button>
      </DialogTrigger>
      <DialogContent className="p-6">
        <DialogTitle>
          {t("roles.revoke")} · {label}
        </DialogTitle>
        <DialogDescription>
          #{assignment.userId} {assignment.username}
        </DialogDescription>
        <form onSubmit={handleRevoke} className="mt-5 grid gap-5">
          <Input
            name="contest-revoke-reason"
            label={t("roles.reasonPlaceholder")}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            error={error}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="danger" loading={pending}>
              {t("roles.revoke")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
