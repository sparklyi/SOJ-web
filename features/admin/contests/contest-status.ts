import type { AdminContestStatus } from "@/lib/api/types";
import type { MessageKey } from "@/lib/i18n/messages";

export const statuses: AdminContestStatus[] = ["draft", "published", "running", "ended"];

export function contestStatusKey(status: AdminContestStatus): MessageKey {
  return `admin.contestStatus.${status}` as MessageKey;
}
