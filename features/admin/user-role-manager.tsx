"use client";

import { toast } from "sonner";
import { FormEvent, useEffect, useState } from "react";
import { SearchField } from "@/components/ui/search-field";
import { KeyRound, SlidersHorizontal, UserRoundSearch } from "@/components/icons";
import { PermissionGate, roleLabel } from "@/components/auth/permission-gate";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { StatusPill } from "@/components/soj/status-pill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminTable } from "@/features/admin/console/admin-table";
import { TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { createBrowserApiClient } from "@/lib/api/client";
import type { AdminUser, AdminUserPage, AdminUserStatus, AvailableRole } from "@/lib/api/types";
import type { GlobalRole } from "@/lib/auth/permissions";
import { grantGlobalRole, listAdminUsers, revokeGlobalRole, updateAdminUser } from "./api";
import { HistoryLink } from "./audit/history-link";
import styles from "./console/admin-shell.module.css";
import { UserProfileForm } from "./user-profile-form";

type ListState = { status: "loading" } | { status: "error"; message: string } | ({ status: "ready" } & AdminUserPage);

type FilterState = { keyword: string; status: AdminUserStatus | "all" };

const DEFAULT_PAGE_SIZE = 20;
const emptyFilter: FilterState = { keyword: "", status: "all" };
const statuses: AdminUserStatus[] = ["active", "disabled", "deleted"];

export function UserRoleManager() {
  return (
    <PermissionGate anyOf={["user.manage"]}>
      <UserBoard />
    </PermissionGate>
  );
}

function UserBoard() {
  const { t } = useI18n();
  const { user: viewer, reloadUser } = useAuth();
  const [draft, setDraft] = useState<FilterState>(emptyFilter);
  const [applied, setApplied] = useState<FilterState>(emptyFilter);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [managingId, setManagingId] = useState<number | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    async function start() {
      try {
        const result = await listAdminUsers(
          {
            keyword: applied.keyword.trim() || undefined,
            status: applied.status === "all" ? undefined : applied.status,
            page,
            pageSize,
          },
          createBrowserApiClient(),
        );
        if (!active) return;
        if (result.items.length === 0 && result.total > 0 && page > 1) {
          setPage((current) => current - 1);
          return;
        }
        setState({ status: "ready", ...result });
        setManagingId((current) => (result.items.some((user) => user.id === current) ? current : null));
      } catch (cause) {
        if (active) setState({ status: "error", message: cause instanceof Error ? cause.message : t("roles.failed") });
      }
    }

    void start();
    return () => {
      active = false;
    };
  }, [applied, page, pageSize, reloadToken, t]);

  const managing = state.status === "ready" ? (state.items.find((item) => item.id === managingId) ?? null) : null;

  function submitFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setApplied(draft);
  }

  async function toggleStatus(user: AdminUser) {
    setPendingId(user.id);
    const next: AdminUserStatus = user.status === "active" ? "disabled" : "active";
    try {
      const updated = await updateAdminUser(user.id, { status: next }, createBrowserApiClient());
      toast.success(t(statusChangeKey(user.status, updated.status)));
      setReloadToken((token) => token + 1);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("roles.statusFailed"));
    } finally {
      setPendingId(null);
    }
  }

  function profileUpdated(updated: AdminUser) {
    setState((current) =>
      current.status === "ready"
        ? {
            ...current,
            items: current.items.map((user) =>
              user.id === updated.id
                ? { ...user, handle: updated.handle, bio: updated.bio, updatedAt: updated.updatedAt }
                : user,
            ),
          }
        : current,
    );
    setReloadToken((token) => token + 1);
    if (updated.id === viewer?.id) void reloadUser();
  }

  return (
    <Panel variant="flush" aria-label={t("roles.title")}>
      <PanelHeader title={t("roles.title")} description={t("roles.description")} />
      <PanelBody className="p-0">
        <form
          onSubmit={submitFilter}
          className="grid grid-cols-[minmax(0,1fr)_190px_auto] items-center gap-3 border-b border-soj-line px-6 py-4"
        >
          <SearchField
            name="admin-user-keyword"
            label={t("roles.search")}
            placeholder={t("roles.searchPlaceholder")}
            value={draft.keyword}
            onChange={(event) => setDraft((current) => ({ ...current, keyword: event.target.value }))}
          />
          <div className="grid gap-2">
            <Select
              value={draft.status}
              onValueChange={(value) => setDraft((current) => ({ ...current, status: value as FilterState["status"] }))}
            >
              <SelectTrigger className="w-full" aria-label={t("admin.status")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("roles.allStatuses")}</SelectItem>
                {statuses.map((status) => (
                  <SelectItem key={status} value={status}>
                    {t(userStatusKey(status))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" variant="secondary">
              <SlidersHorizontal size={15} />
              {t("admin.filter")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setDraft(emptyFilter);
                setPage(1);
                setApplied(emptyFilter);
                setReloadToken((token) => token + 1);
              }}
            >
              {t("admin.reset")}
            </Button>
          </div>
        </form>

        {state.status === "loading" ? <p className="p-4 text-sm text-soj-muted">{t("admin.loading")}</p> : null}
        {state.status === "error" ? <p className="p-4 text-sm text-soj-danger">{state.message}</p> : null}
        {state.status === "ready" && state.items.length === 0 ? (
          <EmptyState icon={UserRoundSearch} title={t("roles.usersEmpty")} compact />
        ) : null}
        {state.status === "ready" && state.items.length > 0 ? (
          <AdminTable>
            <TableHead sticky>
              <TableRow>
                <TableHeaderCell>{t("roles.users")}</TableHeaderCell>
                <TableHeaderCell>{t("admin.status")}</TableHeaderCell>
                <TableHeaderCell>{t("roles.globalRoles")}</TableHeaderCell>
                <TableHeaderCell className="text-right">{t("admin.actions")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <tbody>
              {state.items.map((user) => {
                const isSelf = user.id === viewer?.id;
                return (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden
                          className="grid size-9 shrink-0 place-items-center rounded-full border border-soj-accent/15 bg-soj-accent/8 font-display text-sm font-semibold text-soj-accent"
                        >
                          {Array.from(user.handle)[0]?.toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            className="text-[15px] font-semibold wrap-anywhere text-soj-text hover:text-soj-accent"
                            onClick={() => setManagingId(user.id)}
                          >
                            {user.handle}
                          </button>
                          {isSelf ? <span className="ml-2 text-xs text-soj-faint">{t("roles.you")}</span> : null}
                          <span className="mt-0.5 block text-[13px] wrap-anywhere text-soj-muted">{user.email}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusPill tone={user.status === "active" ? "success" : "warning"}>
                        {t(userStatusKey(user.status))}
                      </StatusPill>
                    </TableCell>
                    <TableCell>
                      <span className="flex flex-wrap gap-1.5">
                        {user.roles.map((role) => (
                          <span key={role} className="rounded-soj-sm bg-soj-surface px-2 py-1 text-[13px] text-soj-muted">
                            {roleLabel(t, role, state.availableRoles.find((item) => item.code === role)?.displayName)}
                          </span>
                        ))}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <HistoryLink type="user" id={user.id} />
                        <Button type="button" variant="secondary" size="sm" onClick={() => setManagingId(user.id)}>
                          <KeyRound size={14} />
                          {t("roles.manage")}
                        </Button>
                        <Button
                          type="button"
                          variant={user.status === "active" ? "outline" : "solid"}
                          className={
                            user.status === "active" ? "hover:border-soj-danger/30 hover:text-soj-danger" : undefined
                          }
                          size="sm"
                          disabled={isSelf}
                          title={isSelf ? t("roles.selfDisableBlocked") : undefined}
                          loading={pendingId === user.id}
                          onClick={() => void toggleStatus(user)}
                        >
                          {user.status === "active"
                            ? t("roles.disable")
                            : user.status === "deleted"
                              ? t("roles.restore")
                              : t("roles.enable")}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </tbody>
          </AdminTable>
        ) : null}

        {state.status === "ready" ? (
          <Pagination
            page={page}
            pageSize={pageSize}
            total={state.total}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
          />
        ) : null}
      </PanelBody>

      {state.status === "ready" && managing ? (
        <UserDialog
          key={managing.id}
          user={managing}
          catalog={state.availableRoles}
          viewerId={viewer?.id ?? null}
          onClose={() => setManagingId(null)}
          onChanged={() => setReloadToken((token) => token + 1)}
          onProfileUpdated={profileUpdated}
        />
      ) : null}
    </Panel>
  );
}

type UserDialogProps = {
  catalog: AvailableRole[];
  user: AdminUser;
  viewerId: number | null;
  onClose: () => void;
  onChanged: () => void;
  onProfileUpdated: (user: AdminUser) => void;
};

/**
 * 用户管理弹窗：编辑资料并管理全局角色。
 * 授予与撤销共用同一个原因输入——后端两者都要求原因，逐次弹出输入框反而更难用。
 */
function UserDialog({ user, catalog, viewerId, onClose, onChanged, onProfileUpdated }: UserDialogProps) {
  const { t } = useI18n();
  const { can } = useAuth();
  const available = catalog.map((item) => item.code);
  const canGrant = can("role.grant");
  const canRevoke = can("role.revoke");
  const isSelf = user.id === viewerId;
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; message: string } | null>(null);

  async function changeRole(role: GlobalRole, action: "grant" | "revoke") {
    if (!reason.trim()) {
      setFeedback({ tone: "danger", message: t("roles.needReason") });
      return;
    }
    setPending(`${action}-${role}`);
    setFeedback(null);
    try {
      if (action === "grant") {
        await grantGlobalRole(user.id, role, reason.trim(), createBrowserApiClient());
        setFeedback({ tone: "success", message: t("roles.granted") });
      } else {
        await revokeGlobalRole(user.id, role, reason.trim(), createBrowserApiClient());
        setFeedback({ tone: "success", message: t("roles.revoked") });
      }
      onChanged();
    } catch (cause) {
      setFeedback({ tone: "danger", message: cause instanceof Error ? cause.message : t("roles.failed") });
    } finally {
      setPending(null);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className={styles.userSheet}>
        <header className="flex min-w-0 items-center gap-4 border-b border-soj-line pr-8 pb-5">
          <span
            aria-hidden
            className="grid size-12 shrink-0 place-items-center rounded-full bg-soj-accent/10 font-display text-xl font-semibold text-soj-accent"
          >
            {Array.from(user.handle)[0]?.toUpperCase()}
          </span>
          <div className="min-w-0">
            <DialogTitle className="break-words">{t("roles.manageTitle", { name: user.handle })}</DialogTitle>
            <DialogDescription className="break-words">
              #{user.id} · {user.email}
            </DialogDescription>
          </div>
        </header>

        <UserProfileForm user={user} onSaved={onProfileUpdated} />

        <section className="grid gap-3 border-t border-soj-line pt-5">
          <h3 className="text-sm font-medium text-soj-text">{t("roles.globalRoles")}</h3>
          <ul className="grid">
            {Array.from(new Set([...available, ...user.roles])).map((role) => {
              const held = user.roles.includes(role);
              const fixed = role === "user";
              return (
                <li key={role} className="flex min-h-10 items-center justify-between gap-3 border-b border-soj-line py-1">
                  <span className="text-sm text-soj-text">
                    {roleLabel(t, role, catalog.find((item) => item.code === role)?.displayName)}
                  </span>
                  {fixed ? (
                    <span className="text-xs text-soj-faint">{t("roles.fixedRole")}</span>
                  ) : held && canRevoke ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-soj-danger"
                      size="xs"
                      disabled={isSelf}
                      loading={pending === `revoke-${role}`}
                      onClick={() => void changeRole(role, "revoke")}
                    >
                      {t("roles.revoke")}
                    </Button>
                  ) : !held && canGrant ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={isSelf}
                      loading={pending === `grant-${role}`}
                      onClick={() => void changeRole(role, "grant")}
                    >
                      {t("roles.grant")}
                    </Button>
                  ) : (
                    <span className="text-xs text-soj-faint">{held ? t("roles.current") : "—"}</span>
                  )}
                </li>
              );
            })}
          </ul>

          {canGrant || canRevoke ? (
            <>
              <Input
                name="role-reason"
                label={t("roles.reasonPlaceholder")}
                value={reason}
                disabled={isSelf}
                onChange={(event) => setReason(event.target.value)}
              />
              {isSelf ? <p className="text-sm text-soj-muted">{t("roles.selfGrantBlocked")}</p> : null}
            </>
          ) : null}
          {feedback ? (
            <p className={feedback.tone === "danger" ? "text-sm text-soj-danger" : "text-sm text-soj-success"}>
              {feedback.message}
            </p>
          ) : null}
        </section>
      </DialogContent>
    </Dialog>
  );
}

function userStatusKey(status: AdminUserStatus) {
  return `userStatus.${status}` as const;
}

function statusChangeKey(previous: AdminUserStatus, current: AdminUserStatus) {
  if (previous === "deleted") return current === "disabled" ? "roles.restoredDisabled" : "roles.restored";
  return current === "active" ? "roles.enabled" : "roles.disabled";
}
