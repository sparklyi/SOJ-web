import { createApiClient } from "@/lib/api/client";
import type { ApiClient, CurrentUser, PageFilter } from "@/lib/api/types";
import type { ContestRole } from "@/lib/auth/permissions";
import { buildArenaEvents } from "@/lib/domain/arena";
import { canRegister, canSubmit, getContestPhase } from "@/lib/domain/contest";
import { sortSubmissionsByNewest } from "@/lib/domain/submission";

export async function listContests(client: ApiClient = createApiClient(), viewer?: CurrentUser | null, page?: PageFilter) {
  const result = await client.contests.list(page);
  const items = result.items.map((contest) => ({
    ...contest,
    phase: getContestPhase(contest),
    canRegister: canRegister(contest),
    canSubmit: canSubmit(contest, viewer),
  }));

  return { items, total: result.total };
}

export async function getContest(id: number, client: ApiClient = createApiClient(), viewer?: CurrentUser | null) {
  const contest = await client.contests.get(id);
  return {
    ...contest,
    phase: getContestPhase(contest),
    canRegister: canRegister(contest),
    canSubmit: canSubmit(contest, viewer),
  };
}

export async function getContestScoreboard(id: number, client: ApiClient = createApiClient()) {
  return client.contests.scoreboard(id);
}

export async function getContestArenaEvents(id: number, client: ApiClient = createApiClient()) {
  const submissions = await client.submissions.list({ contestId: id, page: 1, pageSize: 8 });
  return buildArenaEvents(sortSubmissionsByNewest(submissions.items));
}

export async function listContestRoles(id: number, client: ApiClient = createApiClient()) {
  return client.contests.listRoles(id);
}

export async function grantContestRole(
  id: number,
  input: { userId: number; role: ContestRole; reason: string },
  client: ApiClient = createApiClient(),
) {
  return client.contests.grantRole(id, input);
}

export async function revokeContestRole(
  id: number,
  input: { userId: number; role: ContestRole; reason: string },
  client: ApiClient = createApiClient(),
) {
  return client.contests.revokeRole(id, input);
}
