import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/components/providers/i18n-provider";
import { ReviewStep } from "@/features/problems/authoring/steps/review-step";
import { ReviewWorkspace } from "@/features/problems/review/review-workspace";
import type { AuthoringProblem, ProblemAuthoringState } from "@/lib/api/types";
import type { Permission } from "@/lib/auth/permissions";

const problems = vi.hoisted(() => ({ reviewQueue: vi.fn(), get: vi.fn(), reviewEvents: vi.fn(), decideReview: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ createBrowserApiClient: () => ({ problems }) }));
vi.mock("@/components/layout/top-nav", () => ({ TopNav: () => null }));
vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => ({ status: "authenticated", user: { id: 7 }, can: (permission: Permission) => grants.includes(permission) }),
}));

let grants: Permission[];
const problem: AuthoringProblem = {
  id: 42, ownerUserId: 7, title: "Shortest Path", publicationStatus: "in_review",
  difficulty: "medium", visibility: "private", tags: [], timeLimitMs: 1000, memoryLimitKb: 262144,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
};

function renderStep(ownerUserId: number) {
  const state: ProblemAuthoringState = {
    problem: { ...problem, ownerUserId, publicationStatus: "draft" },
    flow: { currentStep: "review", remaining: 1, steps: [{ key: "review", status: "todo" }] },
    blockers: [], publishable: true,
  };
  const onSubmit = vi.fn();
  render(<I18nProvider locale="en"><ReviewStep state={state} busy={false} onSubmit={onSubmit} /></I18nProvider>);
  return { button: screen.getByRole("button", { name: "Submit for review" }), onSubmit };
}

function renderQueue(...items: AuthoringProblem[]) {
  problems.reviewQueue.mockResolvedValueOnce({ items, total: items.length }).mockResolvedValue({ items: [], total: 0 });
  problems.reviewEvents.mockResolvedValue([]);
  problems.get.mockResolvedValue({ content: "Review this statement", samples: [] });
  render(<I18nProvider locale="en"><ReviewWorkspace /></I18nProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  grants = [];
});

describe("submission for review", () => {
  it("blocks an owner who can edit but cannot submit an otherwise ready problem", () => {
    grants = ["problem.edit_own"];
    const { button, onSubmit } = renderStep(7);
    expect(button).toBeDisabled();
    expect(screen.getByText("You do not have permission to submit this problem for review.")).toBeVisible();
    fireEvent.click(button);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("limits submit_review to the owner", () => {
    grants = ["problem.submit_review"];
    expect(renderStep(9).button).toBeDisabled();
  });

  it("allows a manager to submit another author's ready problem", () => {
    grants = ["problem.manage_all"];
    const { button, onSubmit } = renderStep(9);
    fireEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("review decisions", () => {
  it("allows a manager to approve their own problem without a comment", async () => {
    grants = ["problem.manage_all"];
    renderQueue(problem);
    fireEvent.click(await screen.findByRole("button", { name: "Approve and publish" }));
    expect(await screen.findByText("No problems are waiting for review.")).toBeVisible();
    expect(problems.decideReview).toHaveBeenCalledWith(42, { decision: "approve" });
  });

  it("keeps the self-review restriction for an ordinary reviewer with publish rights", async () => {
    grants = ["problem.review", "problem.publish"];
    renderQueue(problem);
    expect(await screen.findByText("You cannot review a problem you own.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Approve and publish" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Request changes" })).not.toBeInTheDocument();
  });

  it("allows a read-only reviewer to inspect the queue without deciding", async () => {
    grants = ["problem.review"];
    renderQueue({ ...problem, ownerUserId: 9 });
    expect(await screen.findByRole("heading", { name: problem.title })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Approve and publish" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Request changes" })).not.toBeInTheDocument();
  });

  it("requires a nonblank comment for the selected problem when requesting changes", async () => {
    grants = ["problem.review", "problem.publish"];
    renderQueue({ ...problem, ownerUserId: 9 }, { ...problem, id: 43, title: "Bipartite Graph", ownerUserId: 10 });
    const comment = await screen.findByLabelText("Comment");
    const sendBack = screen.getByRole("button", { name: "Request changes" });
    expect(sendBack).toBeDisabled();
    fireEvent.change(comment, { target: { value: " \n\t " } });
    fireEvent.click(sendBack);
    expect(problems.decideReview).not.toHaveBeenCalled();
    fireEvent.change(comment, { target: { value: "Fix the sample" } });
    expect(sendBack).toBeEnabled();
    fireEvent.click(screen.getByText("Bipartite Graph"));
    expect(comment).toHaveValue("");
    expect(sendBack).toBeDisabled();
    fireEvent.change(comment, { target: { value: "  Add constraints  " } });
    fireEvent.click(sendBack);
    expect(await screen.findByText("No problems are waiting for review.")).toBeVisible();
    expect(problems.decideReview).toHaveBeenCalledWith(43, { decision: "request_changes", comment: "Add constraints" });
  });
});
