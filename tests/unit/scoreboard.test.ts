import { describe, expect, it } from "vitest";
import { mapContestResponse, mapContestScoreboard } from "@/lib/api/contest-mappers";
import { buildAcmScoreboard } from "@/lib/domain/scoreboard";

describe("scoreboard model", () => {
  it("ranks ACM rows by solved count then penalty", () => {
    const model = buildAcmScoreboard([
      { id: "a", handle: "alpha", solved: 2, penalty: 180, problems: [] },
      { id: "b", handle: "beta", solved: 2, penalty: 120, problems: [] },
    ]);

    expect(model.rows.map((row) => row.handle)).toEqual(["beta", "alpha"]);
  });

  it("keeps tied rows on the same rank", () => {
    const model = buildAcmScoreboard([
      { id: "a", handle: "alpha", solved: 3, penalty: 210, problems: [] },
      { id: "b", handle: "beta", solved: 3, penalty: 210, problems: [] },
      { id: "c", handle: "cyra", solved: 2, penalty: 120, problems: [] },
    ]);

    expect(model.rows.map((row) => row.rank)).toEqual([1, 1, 3]);
  });

  it("maps backend contest lifecycle and timestamps safely", () => {
    const now = new Date("2026-07-08T10:30:00Z");

    expect(mapContestResponse(contestResponse({ status: "published", startAt: "2026-07-08T11:00:00Z" }), now).status).toBe(
      "scheduled",
    );
    expect(
      mapContestResponse(contestResponse({ status: "published", startAt: "2026-07-08T10:00:00Z", freezeAt: "2026-07-08T11:00:00Z" }), now)
        .status,
    ).toBe("scheduled");
    expect(mapContestResponse(contestResponse({ status: "running", freezeAt: "2026-07-08T10:00:00Z" }), now).status).toBe(
      "frozen",
    );
    expect(mapContestResponse(contestResponse({ status: "running", freezeAt: "2026-07-08T11:00:00Z" }), now).status).toBe(
      "running",
    );
    expect(mapContestResponse(contestResponse({ status: "ended" }), now).status).toBe("ended");
    expect(mapContestResponse(contestResponse({ status: "published" }), new Date("2026-07-08T12:00:00Z")).status).toBe("scheduled");
    expect(mapContestResponse(contestResponse({ status: "draft" }), now).status).toBe("draft");
  });

  it("maps contest problems with backend labels and titles", () => {
    const contest = mapContestResponse(
      contestResponse({
        registered: true,
        problems: [
          { contest_id: 1, problem_id: 202, label: "B", display_order: 2, title: "Binary Grid" },
          { contest_id: 1, problem_id: 101, label: "A", display_order: 1 },
        ],
      }),
    );

    expect(contest.registered).toBe(true);
    expect(contest.problems).toEqual([
      { problemId: 101, label: "A", displayOrder: 1, title: "Problem A" },
      { problemId: 202, label: "B", displayOrder: 2, title: "Binary Grid" },
    ]);
  });

  it("orders cells by the published problem columns when aliases are omitted", () => {
    const model = mapContestScoreboard({
      contest_id: 1, view: "live", generated_at: "2026-07-08T10:30:00Z",
      problems: [
        { contest_id: 1, problem_id: 2, label: "P2", display_order: 2 },
        { contest_id: 1, problem_id: 1, label: "P10", display_order: 1 },
      ],
      rows: [{ rank: 1, user_id: 5, display_name: "Test", solved_count: 0, penalty_minutes: 0, cells: [
        { problem_id: 2, status: "none", attempts: 0, penalty_minutes: 0 },
        { problem_id: 1, status: "attempted", attempts: 1, penalty_minutes: 0 },
      ] }],
    });
    expect(model.rows[0].problems.map(({ label, status }) => [label, status])).toEqual([["P10", "attempted"], ["P2", "none"]]);
  });

  it("maps backend scoreboard rows into the ACM model shape", () => {
    const model = mapContestScoreboard({
      contest_id: 1,
      view: "frozen",
      generated_at: "2026-07-08T10:30:00Z",
      problems: [
        { contest_id: 1, problem_id: 101, label: "A", display_order: 1 },
        { contest_id: 1, problem_id: 102, label: "B", display_order: 2 },
      ],
      rows: [
        {
          rank: 2,
          user_id: 7,
          display_name: "lin",
          solved_count: 1,
          penalty_minutes: 42,
          cells: [
            {
              problem_id: 101,
              alias: "A",
              status: "accepted",
              attempts: 2,
              penalty_minutes: 42,
              accepted_at: "2026-07-08T10:12:00Z",
            },
            {
              problem_id: 102,
              alias: "B",
              status: "frozen",
              attempts: 1,
              frozen_attempts: 1,
              penalty_minutes: 0,
            },
          ],
        },
      ],
    });

    expect(model).toEqual({
      view: "frozen",
      generatedAt: "2026-07-08T10:30:00Z",
      problems: [
        { problemId: 101, label: "A", displayOrder: 1, title: "Problem A" },
        { problemId: 102, label: "B", displayOrder: 2, title: "Problem B" },
      ],
      rows: [
        {
          id: "7",
          handle: "lin",
          rank: 2,
          solved: 1,
          penalty: 42,
          problems: [
            { problemId: 101, label: "A", status: "accepted", attempts: 2, penalty: 42 },
            { problemId: 102, label: "B", status: "frozen", attempts: 1, frozenAttempts: 1, penalty: 0 },
          ],
        },
      ],
    });
  });
});

function contestResponse(overrides: {
  status?: "draft" | "published" | "running" | "ended";
  registered?: boolean;
  startAt?: string;
  endAt?: string;
  freezeAt?: string;
  currentUserRoles?: Array<"contest_staff" | "contest_manager" | "contest_judge">;
  problems?: Array<{ contest_id: number; problem_id: number; label: string; display_order: number; title?: string }>;
} = {}) {
  return {
    id: 1,
    owner_user_id: 7,
    title: "SOJ Weekly Contest",
    description: null,
    visibility: "public" as const,
    status: overrides.status ?? "published",
    registered: overrides.registered ?? false,
    current_user_roles: overrides.currentUserRoles ?? [],
    current_user_permissions: [],
    start_at: overrides.startAt ?? "2026-07-08T10:00:00Z",
    end_at: overrides.endAt ?? "2026-07-08T12:00:00Z",
    freeze_at: overrides.freezeAt ?? "2026-07-08T11:30:00Z",
    problems: overrides.problems ?? [{ contest_id: 1, problem_id: 101, label: "A", display_order: 1 }],
    created_at: "2026-07-07T10:00:00Z",
    updated_at: "2026-07-07T10:00:00Z",
  };
}
