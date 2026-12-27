import { Badge } from "@/components/ui/badge";
import type { AuditAction, AuditEvent, AuditObjectType } from "@/lib/api/types";
import type { MessageKey } from "@/lib/i18n/messages";
import type { Translator } from "@/lib/i18n/translate";

export function historyPath(type: AuditObjectType, id: number) {
  return `/admin/audit?objectType=${type}&objectId=${id}`;
}

export function objectTypeKey(objectType: AuditObjectType): MessageKey {
  return `admin.objectType.${objectType}` as MessageKey;
}

export function actionKey(action: AuditAction): MessageKey {
  return `admin.action.${action}` as MessageKey;
}

export function objectLabel(event: AuditEvent, t: Translator): string {
  const type = t(objectTypeKey(event.objectType));
  const role = typeof event.metadata?.role === "string" ? event.metadata.role : undefined;
  const id = `#${event.objectId}`;
  return role ? `${type} ${id} · ${role}` : `${type} ${id}`;
}

export function PermissionDiff({ event, t }: { event: AuditEvent; t: Translator }) {
  if (event.action !== "role.permissions.updated") return null;
  const { added, removed } = permissionDiff(event);
  if (added.length === 0 && removed.length === 0) return null;

  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {added.map((permission) => (
        <Badge key={`added-${permission}`} tone="success" size="sm" title={t("admin.audit.added")}>
          +{permission}
        </Badge>
      ))}
      {removed.map((permission) => (
        <Badge key={`removed-${permission}`} tone="danger" size="sm" title={t("admin.audit.removed")}>
          −{permission}
        </Badge>
      ))}
    </span>
  );
}

function parseStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function permissionDiff(event: AuditEvent): { added: string[]; removed: string[] } {
  return {
    added: parseStringArray(event.metadata?.added),
    removed: parseStringArray(event.metadata?.removed),
  };
}

export function formatTime(iso: string, locale: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "medium", hourCycle: "h23" });
}
