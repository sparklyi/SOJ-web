import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/components/providers/i18n-provider";
import { ProblemValidation } from "@/features/problems/authoring/steps/problem-validation";
import { ReviewStep } from "@/features/problems/authoring/steps/review-step";
import type { ProblemAuthoringState } from "@/lib/api/types";

const runCheck = vi.fn();
vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => ({ user: { id: 7 }, can: (permission: string) => permission === "problem.submit_review" }),
}));
vi.mock("@/lib/api/client", () => ({ createBrowserApiClient: () => ({ problems: { runCheck } }) }));

describe("problem authoring steps", () => {
  it("shows backend publish blockers and disables review submission", () => {
    render(
      <I18nProvider locale="en">
        <ReviewStep state={authoringState(false)} busy={false} onSubmit={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByText("A current testcase set is required before review.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit for review" })).toBeDisabled();
  });

  it("enables review submission only when the backend state is publishable", () => {
    render(
      <I18nProvider locale="en">
        <ReviewStep state={authoringState(true)} busy={false} onSubmit={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByRole("button", { name: "Submit for review" })).toBeEnabled();
  });

  it("keeps the review action disabled while a problem is in review", () => {
    render(
      <I18nProvider locale="en">
        <ReviewStep state={authoringState(true, "in_review")} busy={false} onSubmit={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByRole("button", { name: "Review in progress" })).toBeDisabled();
  });

  it("localizes on-demand findings and invalidates results when the archive changes", async () => {
    runCheck.mockResolvedValue({ summary: { valid: false, caseCount: 2, errorCount: 1, warningCount: 0 }, findings: [{ severity: "error", code: "testcase.output_missing", message: "missing output", file: "input1.txt" }] });
    const panel = (key: number) => <I18nProvider locale="en"><ProblemValidation key={key} problemId={1} busy={false} onBusyChange={vi.fn()} /></I18nProvider>;
    const view = render(panel(9));
    expect(screen.queryByText("Validation failed.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Run validation" }));
    expect(await screen.findByText("input1.txt has no matching output.")).toBeInTheDocument();
    expect(screen.getByText("Validation failed.")).toBeVisible();
    view.rerender(panel(10));
    expect(screen.queryByText("Validation failed.")).not.toBeInTheDocument();
    expect(runCheck).toHaveBeenCalledTimes(1);
  });

  it("discards the previous success when a new validation request fails", async () => {
    runCheck.mockResolvedValueOnce({ summary: { valid: true, caseCount: 2, errorCount: 0, warningCount: 0 }, findings: [] });
    runCheck.mockRejectedValueOnce(new Error("Storage unavailable"));
    render(<I18nProvider locale="en"><ProblemValidation problemId={1} busy={false} onBusyChange={vi.fn()} /></I18nProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Run validation" }));
    expect(await screen.findByText("Validation passed.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Run validation" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Storage unavailable");
    expect(screen.queryByText("Validation passed.")).not.toBeInTheDocument();
  });
});

function authoringState(valid: boolean, publicationStatus: ProblemAuthoringState["problem"]["publicationStatus"] = "draft"): ProblemAuthoringState {
  return {
    problem: {
      id: 1,
      title: "Shortest Path",
      difficulty: "medium",
      visibility: "private",
      publicationStatus,
      tags: [{ id: 1, name: "graphs" }],
      timeLimitMs: 1000,
      memoryLimitKb: 262144,
      ownerUserId: 7,
      createdAt: "2026-07-01T00:00:00Z",
      updatedAt: "2026-07-02T00:00:00Z",
    },
    statement: {
      problemId: 1,
      title: "Shortest Path",
      content: "Find a path.",
      samples: [],
      source: "",
    },
    testcaseSet: {
      id: 9,
      problemId: 1,
      checksumSha256: "abc",
      sizeBytes: 1024,
      caseCount: 2,
      isCurrent: true,
      uploadedByUserId: 7,
      uploadedAt: "2026-07-02T00:00:00Z",
    },
    flow: {
      currentStep: valid ? "review" : "testcase",
      remaining: valid ? 1 : 2,
      steps: [
        { key: "create", status: "done" },
        { key: "statement", status: "done" },
        { key: "testcase", status: valid ? "done" : "todo" },
        { key: "review", status: "todo" },
      ],
    },
    publishable: valid,
    blockers: valid ? [] : [{ code: "problem.testcase_required", message: "A current testcase set is required before review.", step: "testcase" }],
  };
}
