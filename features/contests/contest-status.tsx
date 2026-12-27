import { StatusPill } from "@/components/soj/status-pill";
import type { ContestStatus } from "@/lib/api/types";
import type { Translator } from "@/lib/i18n/translate";

const appearance = {
  scheduled: { label: "contests.status.scheduled", tone: "info" },
  running: { label: "contests.status.running", tone: "success" },
  frozen: { label: "contests.status.frozen", tone: "warning" },
  ended: { label: "contests.status.ended", tone: "neutral" },
  draft: { label: "contests.status.draft", tone: "neutral" },
} as const;

export function ContestState({ status, t }: { status: ContestStatus; t: Translator }) {
  const { label, tone } = appearance[status];
  return <StatusPill tone={tone} withDot={status === "running" || status === "frozen"}>{t(label)}</StatusPill>;
}
