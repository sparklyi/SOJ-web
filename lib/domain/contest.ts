import type { ContestStatus, ContestSummary, CurrentUser } from "@/lib/api/types";

export type ContestPhase = "before_start" | "open" | "frozen" | "finished" | "draft";

const statusPhase: Record<ContestStatus, ContestPhase> = {
  scheduled: "before_start",
  running: "open",
  frozen: "frozen",
  ended: "finished",
  draft: "draft",
};

export function getContestPhase(contest: Pick<ContestSummary, "status">): ContestPhase {
  return statusPhase[contest.status];
}

export function canRegister(contest: Pick<ContestSummary, "status" | "registered">): boolean {
  return !contest.registered && contest.status === "scheduled";
}

export function contestCapabilities(contest: ContestSummary, viewer?: CurrentUser | null) {
  const permissions = contest.currentUserPermissions;
  const manage = viewer?.id === contest.ownerUserId || Boolean(viewer?.permissions.includes("contest.manage_all")) || permissions.includes("contest.manage");
  const judge = manage || permissions.includes("contest.judge");
  return { manage, judge, staff: judge || permissions.includes("contest.read") };
}

export function canSubmit(contest: ContestSummary, viewer?: CurrentUser | null): boolean {
  if (contest.status !== "running" && contest.status !== "frozen") return false;
  return contest.registered || contestCapabilities(contest, viewer).staff;
}

export function getContestDurationMinutes(contest: Pick<ContestSummary, "startsAt" | "endsAt">): number {
  const start = Date.parse(contest.startsAt);
  const end = Date.parse(contest.endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.round((end - start) / 60000);
}
