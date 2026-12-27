import { LocalizedLink } from "@/components/i18n/localized-link";
import { History } from "@/components/icons";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import type { AuditObjectType } from "@/lib/api/types";
import { historyPath } from "./event";

export function HistoryLink({ type, id }: { type: AuditObjectType; id: number }) {
  const { can } = useAuth();
  const { t } = useI18n();
  if (!can("audit.read")) return null;
  const label = t("admin.overview.auditObject");
  return (
    <LocalizedLink
      href={historyPath(type, id)}
      aria-label={label}
      title={label}
      className="inline-grid size-8 shrink-0 place-items-center rounded-soj-md text-soj-muted transition hover:bg-soj-surface hover:text-soj-accent"
    >
      <History size={16} />
    </LocalizedLink>
  );
}
