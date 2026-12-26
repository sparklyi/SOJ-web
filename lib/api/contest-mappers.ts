import type {
  ContestRegistrationResponse,
  ContestResponse,
  ContestRoleAssignmentResponse,
  ScoreboardCell,
  ScoreboardResponse,
} from "./backend-types";
import type { AdminContest, ContestRegistration, ContestRoleAssignment, ContestStatus, ContestSummary } from "./types";
import type { ScoreboardModel, ScoreboardProblemCell } from "@/lib/domain/scoreboard";

function mapContestProblems(input: ContestResponse["problems"]) {
  return [...(input ?? [])]
    .sort((a, b) => a.display_order - b.display_order)
    .map((problem) => ({
      problemId: problem.problem_id,
      label: problem.label,
      displayOrder: problem.display_order,
      title: problem.title ?? `Problem ${problem.label}`,
    }));
}

export function mapAdminContest(input: ContestResponse): AdminContest {
  return {
    id: input.id,
    ownerUserId: input.owner_user_id,
    title: input.title,
    status: input.status,
    visibility: input.visibility,
    startsAt: input.start_at,
    endsAt: input.end_at,
    freezeAt: input.freeze_at,
    problems: mapContestProblems(input.problems),
    createdAt: input.created_at,
    updatedAt: input.updated_at,
  };
}

export function mapContestResponse(input: ContestResponse, now: Date = new Date()): ContestSummary {
  return {
    id: input.id,
    ownerUserId: input.owner_user_id,
    title: input.title,
    status: mapContestStatus(input, now),
    startsAt: input.start_at,
    endsAt: input.end_at,
    freezeAt: input.freeze_at,
    registered: input.registered,
    currentUserRoles: input.current_user_roles,
    currentUserPermissions: input.current_user_permissions,
    visibility: input.visibility,
    problems: mapContestProblems(input.problems),
  };
}

export function mapContestRoleAssignment(input: ContestRoleAssignmentResponse): ContestRoleAssignment {
  const assignment: ContestRoleAssignment = {
    id: input.id,
    contestId: input.contest_id,
    userId: input.user_id,
    role: input.role,
    grantedAt: input.granted_at,
  };
  if (input.username) assignment.username = input.username;
  if (input.granted_by_user_id != null) assignment.grantedBy = input.granted_by_user_id;
  return assignment;
}

export function mapContestRegistration(input: ContestRegistrationResponse): ContestRegistration {
  return {
    contestId: input.contest_id,
    userId: input.user_id,
    displayName: input.display_name,
    registeredAt: input.registered_at,
  };
}

export function mapContestScoreboard(input: ScoreboardResponse): ScoreboardModel {
  const problems = mapContestProblems(input.problems);
  const columns = new Map(problems.map((problem) => [problem.problemId, problem]));
  const scoreboard: ScoreboardModel = {
    view: input.view,
    generatedAt: input.generated_at,
    problems,
    rows: input.rows.map((row) => ({
      rank: row.rank,
      id: String(row.user_id),
      handle: row.display_name,
      solved: row.solved_count,
      penalty: row.penalty_minutes,
      problems: [...row.cells]
        .sort((a, b) => (columns.get(a.problem_id)?.displayOrder ?? 0) - (columns.get(b.problem_id)?.displayOrder ?? 0))
        .map((cell) => mapScoreboardCell(cell, columns.get(cell.problem_id)?.label)),
    })),
  };

  if (input.next_cursor) scoreboard.nextCursor = input.next_cursor;
  return scoreboard;
}

function mapContestStatus(input: ContestResponse, now: Date): ContestStatus {
  switch (input.status) {
    case "draft":
      return "draft";
    case "published":
      return "scheduled";
    case "running":
      return isFrozen(input, now) ? "frozen" : "running";
    case "ended":
      return "ended";
  }
}

function isFrozen(input: ContestResponse, now: Date) {
  const current = now.getTime();
  const freezeAt = Date.parse(input.freeze_at);
  const endAt = Date.parse(input.end_at);

  return Number.isFinite(freezeAt) && Number.isFinite(endAt) && freezeAt <= current && current < endAt;
}

function mapScoreboardCell(input: ScoreboardCell, label?: string): ScoreboardProblemCell {
  return {
    problemId: input.problem_id,
    label: label ?? input.alias ?? `#${input.problem_id}`,
    status: input.status,
    attempts: input.attempts,
    frozenAttempts: input.frozen_attempts ?? undefined,
    penalty: input.penalty_minutes,
  };
}
