"use client";

import { toast } from "sonner";
import { FormEvent, useEffect, useState } from "react";
import { Check, Info, KeyRound, LockKeyhole, RotateCcw } from "@/components/icons";
import { PermissionGate, roleLabel } from "@/components/auth/permission-gate";
import { useI18n } from "@/components/providers/i18n-provider";
import { useCompactLayout } from "@/components/layout/use-compact-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/search-field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { AdminTable } from "@/features/admin/console/admin-table";
import { TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { createBrowserApiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { PermissionCatalogEntry, PermissionScope, RolePermissionEntry, RolePermissionMatrix } from "@/lib/api/types";
import type { Permission, Role } from "@/lib/auth/permissions";
import type { MessageKey } from "@/lib/i18n/messages";
import type { Translator } from "@/lib/i18n/translate";
import { getRolePermissionMatrix, updateRolePermissions } from "./api";

type RoleEdits = ReadonlyMap<Role, Permission[]>;

type MatrixState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; matrix: RolePermissionMatrix };

/** The groups the matrix renders, in display order. */
const groupOrder = ["problem", "submission", "contest", "judge", "user", "role", "system", "audit"] as const;
type PermissionGroup = (typeof groupOrder)[number];

const REASON_MAX_LENGTH = 500;

export function RolePermissionMatrix() {
  return (
    <PermissionGate anyOf={["role.permission.manage"]}>
      <RolePermissionBoard />
    </PermissionGate>
  );
}

function RolePermissionBoard() {
  const { t } = useI18n();
  const narrow = useCompactLayout();
  const [picked, setPicked] = useState<string>();
  const [state, setState] = useState<MatrixState>({ status: "loading" });
  /** Working permission sets for roles the operator has toggled, keyed by role code. */
  const [edits, setEdits] = useState<RoleEdits>(() => new Map());
  const [changesOnly, setChangesOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<PermissionScope | "all">("all");
  const [reasonRole, setReasonRole] = useState<Role | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [savingRole, setSavingRole] = useState<Role | null>(null);

  useEffect(() => {
    let active = true;

    getRolePermissionMatrix(createBrowserApiClient())
      .then((matrix) => {
        if (!active) return;
        setState({ status: "ready", matrix });
        setEdits(new Map());
      })
      .catch((cause) => {
        if (active) setState({ status: "error", message: cause instanceof Error ? cause.message : t("admin.failed") });
      });

    return () => {
      active = false;
    };
  }, [t]);

  function closeReason() {
    setReasonRole(null);
    setReason("");
    setReasonError(null);
  }

  function toggle(role: RolePermissionEntry, permission: PermissionCatalogEntry, checked: boolean) {
    if (state.status !== "ready") return;
    if (edits.size === 0) setChangesOnly(false);
    const catalog = state.matrix.permissions;
    setEdits((current) => {
      const next = new Set(current.get(role.code) ?? role.permissions);
      if (checked) next.add(permission.code);
      else next.delete(permission.code);
      const ordered = catalog.filter((entry) => next.has(entry.code)).map((entry) => entry.code);
      const updated = new Map(current);
      if (samePermissions(ordered, role.permissions)) updated.delete(role.code);
      else updated.set(role.code, ordered);
      return updated;
    });
  }

  async function save(role: RolePermissionEntry, reasonText: string) {
    const permissions = edits.get(role.code) ?? role.permissions;
    setSavingRole(role.code);
    try {
      const updated = await updateRolePermissions(role.code, { permissions, reason: reasonText }, createBrowserApiClient());
      setState((current) =>
        current.status === "ready"
          ? { status: "ready", matrix: { ...current.matrix, roles: current.matrix.roles.map((item) => (item.code === role.code ? updated : item)) } }
          : current,
      );
      setEdits((current) => {
        const rest = new Map(current);
        rest.delete(role.code);
        return rest;
      });
      closeReason();
      toast.success(t("admin.roles.saved"));
    } catch (cause) {
      setReasonError(rolePermissionError(cause, t));
    } finally {
      setSavingRole(null);
    }
  }

  function submitReason(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.status !== "ready" || !reasonRole) return;
    const target = state.matrix.roles.find((role) => role.code === reasonRole);
    if (!target) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonError(t("admin.roles.reasonRequired"));
      return;
    }
    if (trimmed.length > REASON_MAX_LENGTH) {
      setReasonError(t("admin.roles.reasonTooLong"));
      return;
    }
    void save(target, trimmed);
  }

  const reviewing = changesOnly && edits.size > 0;
  const text = query.trim().toLowerCase();
  const available = state.status === "ready" ? state.matrix.roles.filter((role) =>
    reviewing ? edits.has(role.code) : scope === "all" || role.scope === scope
  ) : [];
  const current = available.find((role) => role.code === picked) ?? available[0];
  const roles = narrow && current ? [current] : available;
  const filtered = state.status === "ready" ? state.matrix.permissions.filter((permission) => {
    if (reviewing) {
      return roles.some((role) => edits.get(role.code)?.includes(permission.code) !== role.permissions.includes(permission.code));
    }
    return (scope === "all" || permission.scope === scope) &&
      (!text || [permission.code, permission.consumer, t(groupKey(permissionGroup(permission.code)))]
        .some((value) => value.toLowerCase().includes(text)));
  }) : [];
  const selected = available.find((role) => role.code === reasonRole);
  const selectedEdits = selected && edits.get(selected.code);
  const dirtyCount = edits.size;

  return (
    <Panel variant="flush" aria-label={t("admin.roles.title")}>
      <PanelHeader title={t("admin.roles.title")} />
      <PanelBody className="p-0">
        {state.status === "loading" ? <p className="p-4 text-sm text-soj-muted">{t("admin.loading")}</p> : null}
        {state.status === "error" ? <p className="p-4 text-sm text-soj-danger">{state.message}</p> : null}
        {state.status === "ready" && state.matrix.permissions.length === 0 ? (
          <EmptyState icon={KeyRound} title={t("admin.roles.empty")} compact />
        ) : null}
        {state.status === "ready" && state.matrix.permissions.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-soj-line p-3 sm:gap-4 sm:px-6 sm:py-4">
            <SearchField label={t("admin.roles.search")} value={reviewing ? "" : query} disabled={reviewing} onChange={(event) => setQuery(event.target.value)} wrapperClassName="min-w-56 flex-1" />
            <div role="group" aria-label={t("admin.roles.scope")} className="flex flex-wrap gap-1 rounded-soj-md bg-soj-surface p-1">
              {(["all", "global", "contest"] as const).map((key) => (
                <Button
                  key={key}
                  size="sm"
                  type="button"
                  variant="ghost"
                  aria-pressed={!reviewing && scope === key}
                  disabled={reviewing}
                  onClick={() => setScope(key)}
                  className="rounded-soj-sm aria-pressed:bg-soj-bg-raised aria-pressed:text-soj-accent aria-pressed:shadow-xs"
                >{key === "all" ? t("admin.roles.allScopes") : t(scopeKey(key))}</Button>
              ))}
            </div>
            {narrow && current && (
              <Select value={current.code} onValueChange={setPicked}>
                <SelectTrigger aria-label={t("roles.role")} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {available.map((role) => (
                    <SelectItem key={role.code} value={role.code}>
                      {roleLabel(t, role.code, role.displayName)}{edits.has(role.code) && " •"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {dirtyCount > 0 && (
              <Button variant={reviewing ? "solid" : "outline"} size="sm" aria-pressed={reviewing} onClick={() => setChangesOnly(!reviewing)}>
                {t("admin.roles.changesOnly")}<span className="font-mono tabular-nums">{dirtyCount}</span>
                <span role="status" className="sr-only">{t("admin.roles.changes", { count: dirtyCount })}</span>
              </Button>
            )}
          </div>
        )}
        {state.status === "ready" && state.matrix.permissions.length > 0 && !filtered.length && (
          <EmptyState title={t("admin.empty")} compact />
        )}
        {filtered.length > 0 && (
          <AdminTable layout="matrix" className="scroll-pt-28 [--scroll-inset:318px]">
              <TableHead sticky>
                <TableRow>
                  <TableHeaderCell className="sticky left-0 z-30! bg-soj-surface md:min-w-64">{t("admin.roles.permission")}</TableHeaderCell>
                  {roles.map((role) => (
                    <RoleHeader
                      key={role.code}
                      role={role}
                      dirty={edits.has(role.code)}
                      saving={savingRole === role.code}
                      onReset={() => setEdits((current) => {
                        const next = new Map(current);
                        next.delete(role.code);
                        return next;
                      })}
                      onSave={() => {
                        setReason("");
                        setReasonError(null);
                        setReasonRole(role.code);
                      }}
                    />
                  ))}
                </TableRow>
              </TableHead>
              <tbody>
                {groupOrder.map((group) => {
                  const rows = filtered.filter((permission) => permissionGroup(permission.code) === group);
                  if (rows.length === 0) return null;
                  return (
                    <GroupRows
                      key={group}
                      group={group}
                      rows={rows}
                      roles={roles}
                      edits={edits}
                      onToggle={toggle}
                    />
                  );
                })}
              </tbody>
          </AdminTable>
        )}
      </PanelBody>

      {reasonRole ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && savingRole === null) closeReason();
          }}
        >
          <DialogContent className="grid gap-5 p-5">
            <header>
              <DialogTitle>{t("admin.roles.reasonTitle")}</DialogTitle>
              <DialogDescription>{t("admin.roles.reasonDescription")}</DialogDescription>
            </header>
            {selected && selectedEdits && <PermissionChanges role={selected} edited={selectedEdits} />}
            <form onSubmit={submitReason} className="grid gap-4">
              <Input
                name="role-permission-reason"
                label={t("admin.roles.reasonLabel")}
                placeholder={t("admin.roles.reasonPlaceholder")}
                value={reason}
                maxLength={REASON_MAX_LENGTH}
                error={reasonError ?? undefined}
                onChange={(event) => {
                  setReason(event.target.value);
                  setReasonError(null);
                }}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" disabled={savingRole !== null} onClick={closeReason}>
                  {t("admin.roles.cancel")}
                </Button>
                <Button type="submit" variant="solid" loading={savingRole !== null}>
                  {t("admin.roles.confirm")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}
    </Panel>
  );
}

type GroupRowsProps = {
  group: PermissionGroup;
  rows: PermissionCatalogEntry[];
  roles: RolePermissionEntry[];
  edits: RoleEdits;
  onToggle: (role: RolePermissionEntry, permission: PermissionCatalogEntry, checked: boolean) => void;
};

function GroupRows({ group, rows, roles, edits, onToggle }: GroupRowsProps) {
  const { t } = useI18n();

  return (
    <>
      <TableRow className="h-9! bg-soj-surface/70 hover:bg-soj-surface">
        <TableCell colSpan={roles.length + 1} className="py-2 text-xs font-semibold uppercase tracking-[0.09em] text-soj-muted">
          {t(groupKey(group))}
        </TableCell>
      </TableRow>
      {rows.map((permission) => (
        <TableRow key={permission.code}>
          <TableCell className="sticky left-0 z-[5] border-r border-soj-line bg-soj-bg-raised">
            <span className="flex flex-wrap items-center gap-2 md:flex-nowrap md:whitespace-nowrap">
              <span className="font-mono text-xs text-soj-text max-md:w-full max-md:wrap-anywhere">{permission.code}</span>
              <Badge tone={permission.scope === "contest" ? "info" : "neutral"} size="sm">
                {t(scopeKey(permission.scope))}
              </Badge>
              <ConsumerTooltip consumer={permission.consumer} label={t("admin.roles.consumer")} />
            </span>
          </TableCell>
          {roles.map((role) => (
            <PermissionCell key={role.code} role={role} permission={permission} edits={edits} onToggle={onToggle} />
          ))}
        </TableRow>
      ))}
    </>
  );
}

function PermissionCell({
  role,
  permission,
  edits,
  onToggle,
}: {
  role: RolePermissionEntry;
  permission: PermissionCatalogEntry;
  edits: RoleEdits;
  onToggle: GroupRowsProps["onToggle"];
}) {
  const { t } = useI18n();
  const disabledReason = disabledCellReason(role, permission, t);
  const working = edits.get(role.code) ?? role.permissions;
  const checked = working.includes(permission.code);
  const changed = !role.locked && checked !== role.permissions.includes(permission.code);

  return (
    <TableCell className={changed ? "bg-soj-warning/10" : undefined}>
      <span className="relative flex justify-center">
        <input
          type="checkbox"
          className="peer size-5 cursor-pointer appearance-none rounded-[5px] border border-soj-line-strong bg-soj-bg-raised transition-colors checked:border-soj-accent checked:bg-soj-accent hover:border-soj-accent disabled:cursor-not-allowed disabled:border-soj-line disabled:bg-soj-surface disabled:checked:bg-soj-surface-2"
          aria-label={`${role.code} ${permission.code}`}
          title={disabledReason ?? undefined}
          checked={checked}
          disabled={disabledReason !== null}
          onChange={(event) => onToggle(role, permission, event.target.checked)}
        />
        {checked && <Check size={14} className="pointer-events-none absolute top-[3px] text-soj-bg peer-disabled:text-soj-faint" />}
      </span>
    </TableCell>
  );
}

function RoleHeader({ role, dirty, saving, onSave, onReset }: {
  role: RolePermissionEntry;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onReset: () => void;
}) {
  const { t } = useI18n();
  const name = roleLabel(t, role.code, role.displayName);
  return (
    <TableHeaderCell className="min-w-[105px] px-2 align-top">
      <div className="grid justify-items-center gap-1.5">
        <span className="font-semibold text-soj-text max-md:wrap-anywhere md:whitespace-nowrap">{name}</span>
        <span className="text-xs text-soj-muted">{t(scopeKey(role.scope))}</span>
        {role.locked ? (
          <span className="inline-flex h-7 items-center gap-1 text-xs text-soj-faint" title={t("admin.roles.lockedHint")}>
            <LockKeyhole size={12} />{t("admin.roles.locked")}
          </span>
        ) : (
          <div className="flex gap-1">
            <Button type="button" size="xs" variant={dirty ? "solid" : "outline"} disabled={!dirty} loading={saving} aria-label={`${t("admin.roles.save")} ${name}`} onClick={onSave}>
              {t("admin.roles.save")}
            </Button>
            {dirty && (
              <Button type="button" size="xs" variant="ghost" iconOnly aria-label={t("admin.roles.revert", { role: name })} onClick={onReset}>
                <RotateCcw size={14} />
              </Button>
            )}
          </div>
        )}
      </div>
    </TableHeaderCell>
  );
}

function PermissionChanges({ role, edited }: { role: RolePermissionEntry; edited: Permission[] }) {
  const { t } = useI18n();
  const added = edited.filter((permission) => !role.permissions.includes(permission));
  const removed = role.permissions.filter((permission) => !edited.includes(permission));
  return (
    <section className="grid max-h-48 gap-2 overflow-auto rounded-soj-md bg-soj-surface p-4">
      <h3 className="font-semibold">{roleLabel(t, role.code, role.displayName)}</h3>
      {added.map((value) => <p className="font-mono text-[13px] text-soj-success" key={value}>+ {value}</p>)}
      {removed.map((value) => <p className="font-mono text-[13px] text-soj-danger" key={value}>− {value}</p>)}
    </section>
  );
}

function ConsumerTooltip({ consumer, label }: { consumer: string; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="grid h-4 w-4 place-items-center rounded-soj-sm text-soj-faint transition hover:text-soj-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soj-accent"
        >
          <Info aria-hidden className="h-3 w-3" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{consumer}</TooltipContent>
    </Tooltip>
  );
}

function permissionGroup(code: Permission): PermissionGroup {
  const prefix = code.split(".")[0];
  return (groupOrder as readonly string[]).includes(prefix) ? (prefix as PermissionGroup) : "system";
}

function groupKey(group: PermissionGroup): MessageKey {
  return `admin.roles.group.${group}` as MessageKey;
}

function scopeKey(scope: PermissionScope): MessageKey {
  return `admin.roles.scope.${scope}` as MessageKey;
}

/** Why a cell can never be edited, or null when it is editable. */
function disabledCellReason(role: RolePermissionEntry, permission: PermissionCatalogEntry, t: Translator): string | null {
  if (role.locked) return t("admin.roles.lockedHint");
  if (!permission.delegable) return t("admin.roles.nonDelegable");
  if (permission.scope !== role.scope) return t("admin.roles.scopeMismatch");
  return null;
}

function samePermissions(left: readonly Permission[], right: readonly Permission[]): boolean {
  if (left.length !== right.length) return false;
  const set = new Set(left);
  return right.every((permission) => set.has(permission));
}

const errorKeys: Record<string, MessageKey> = {
  "role.not_found": "admin.roles.error.role.not_found",
  not_found: "admin.roles.error.not_found",
  "role.locked": "admin.roles.error.role.locked",
  "role.permissions_required": "admin.roles.error.role.permissions_required",
  "role.permission_invalid": "admin.roles.error.role.permission_invalid",
  "role.permission_not_delegable": "admin.roles.error.role.permission_not_delegable",
  "role.permission_scope_mismatch": "admin.roles.error.role.permission_scope_mismatch",
  "role.permission_reason_required": "admin.roles.error.role.permission_reason_required",
  forbidden: "admin.roles.error.auth.forbidden",
  "auth.forbidden": "admin.roles.error.auth.forbidden",
};

function rolePermissionError(cause: unknown, t: Translator): string {
  if (cause instanceof ApiError && errorKeys[cause.code]) {
    return t(errorKeys[cause.code]);
  }
  return cause instanceof Error ? cause.message : t("admin.roles.failed");
}
