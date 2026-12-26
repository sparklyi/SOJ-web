import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/components/providers/app-providers";
import { ContestRoleManager } from "@/features/contests/role-manager";
import { ContestRejudgeConsole, RejudgeConsole } from "@/features/rejudge/rejudge-console";
import { mapContestResponse } from "@/lib/api/contest-mappers";
import { ApiError } from "@/lib/api/errors";
import type { CurrentUser, RejudgeBatchDetail } from "@/lib/api/types";
import { createMockSession, saveSession } from "@/lib/auth/session";
import { buildContest } from "@/lib/mock/builders";
import { mockAdminUser, mockOperatorUser, mockRejudgeBatches, mockUser } from "@/lib/mock/fixtures";

const api = vi.hoisted(() => ({
  auth: { me: vi.fn() },
  contests: { get: vi.fn(), listRoles: vi.fn(), grantRole: vi.fn() },
  rejudge: { list: vi.fn(), get: vi.fn(), create: vi.fn(), cancel: vi.fn() },
}));
vi.mock("@/lib/api/client", () => ({ createBrowserApiClient: () => api }));
vi.mock("@/components/layout/top-nav", () => ({ TopNav: () => null }));

const invalidIds = ["", "0", "-1", "+12", "12.5", "12abc", "1e3", "0x10", " 12", "9007199254740992", "9007199254740993"];
const [contestBatch, problemBatch] = mockRejudgeBatches;
const ended = buildContest({ id: 4, status: "ended", currentUserPermissions: ["contest.judge"] });

function renderAs(ui: React.ReactNode, user: CurrentUser = mockOperatorUser) {
  api.auth.me.mockResolvedValue(user);
  saveSession(window.localStorage, createMockSession(user));
  render(<AppProviders>{ui}</AppProviders>);
}

beforeEach(() => {
  vi.resetAllMocks();
  api.rejudge.list.mockResolvedValue({ items: [], total: 0 });
  api.rejudge.create.mockResolvedValue(contestBatch);
});

afterEach(() => window.localStorage.clear());

async function enterContestTarget(user = mockOperatorUser) {
  renderAs(<RejudgeConsole />, user);
  fireEvent.keyDown(await screen.findByRole("combobox", { name: "Target" }), { key: "c" });
  fireEvent.change(screen.getByLabelText("Contest ID"), { target: { value: "4" } });
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "  Checker fix  " } });
  return screen.getByRole("button", { name: "Create batch" });
}

describe("numeric target inputs", () => {
  it("never truncates a problem ID and accepts the last safe integer", async () => {
    renderAs(<RejudgeConsole />);
    const target = await screen.findByLabelText("Problem ID");
    const submit = screen.getByRole("button", { name: "Create batch" });
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Checker fix" } });
    for (const value of invalidIds) {
      fireEvent.change(target, { target: { value } });
      fireEvent.click(submit);
      expect(api.rejudge.create, value).not.toHaveBeenCalled();
    }
    fireEvent.change(target, { target: { value: String(Number.MAX_SAFE_INTEGER) } });
    fireEvent.click(submit);
    expect(await screen.findByText("Rejudge batch accepted.")).toBeVisible();
    expect(api.rejudge.create).toHaveBeenCalledWith({ problemId: Number.MAX_SAFE_INTEGER, reason: "Checker fix" });
    expect(api.contests.get).not.toHaveBeenCalled();
  });

  it("rejects malformed contest targets before looking up permissions", async () => {
    const submit = await enterContestTarget();
    fireEvent.change(screen.getByLabelText("Contest ID"), { target: { value: "4.2" } });
    fireEvent.click(submit);
    expect(screen.getByText(/valid positive whole number/)).toBeVisible();
    expect(api.contests.get).not.toHaveBeenCalled();
    expect(api.rejudge.create).not.toHaveBeenCalled();
  });

  it("validates the entire user ID before granting a contest role", async () => {
    api.contests.get.mockResolvedValue(buildContest({ id: 4, currentUserPermissions: ["contest.manage"] }));
    api.contests.listRoles.mockResolvedValue({ availableRoles: [{ code: "marshal", displayName: "Marshal" }], assignments: [] });
    renderAs(<ContestRoleManager contestId={4} />, mockUser);
    const submit = await screen.findByRole("button", { name: "Grant" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Reason for this change"), { target: { value: "Staffing" } });
    const target = screen.getByLabelText("User ID");
    for (const value of invalidIds) {
      fireEvent.change(target, { target: { value } });
      fireEvent.click(submit);
      expect(api.contests.grantRole, value).not.toHaveBeenCalled();
    }
    fireEvent.change(target, { target: { value: "12" } });
    fireEvent.click(submit);
    expect(await screen.findByText("Role granted.")).toBeVisible();
    expect(api.contests.grantRole).toHaveBeenCalledWith(4, { userId: 12, role: "marshal", reason: "Staffing" });
  });
});

describe("contest rejudge permissions", () => {
  it("rejects a role name and a global rejudge grant without scoped permission", async () => {
    api.contests.get.mockResolvedValue({ ...ended, currentUserRoles: ["contest_judge"], currentUserPermissions: ["contest.read"] });
    fireEvent.click(await enterContestTarget());
    expect(await screen.findByText("You do not have permission to rejudge this contest.")).toBeVisible();
    expect(api.contests.get).toHaveBeenCalledWith(4);
    expect(api.rejudge.create).not.toHaveBeenCalled();
  });

  it("does not create on a denied contest lookup", async () => {
    api.contests.get.mockRejectedValue(new ApiError("Forbidden", "contest.not_allowed", 403));
    fireEvent.click(await enterContestTarget());
    expect(await screen.findByText("You do not have permission to rejudge this contest.")).toBeVisible();
    expect(api.rejudge.create).not.toHaveBeenCalled();
  });

  it("requires server status ended even for an admin after the scheduled end", async () => {
    const past = "2020-01-01T00:00:00Z";
    api.contests.get.mockResolvedValue(mapContestResponse({
      id: 4, owner_user_id: 90, title: "Round", status: "published", visibility: "public", registered: false,
      current_user_roles: [], current_user_permissions: [], start_at: past, freeze_at: past, end_at: past,
      created_at: past, updated_at: past,
    }));
    fireEvent.click(await enterContestTarget(mockAdminUser));
    expect(await screen.findByText("Contest submissions can be rejudged after the contest ends.")).toBeVisible();
    expect(api.rejudge.create).not.toHaveBeenCalled();
  });

  it.each([
    ["scoped judge", ended],
    ["scoped manager", { ...ended, currentUserPermissions: ["contest.manage"] }],
    ["owner", { ...ended, ownerUserId: mockOperatorUser.id, currentUserPermissions: [] }],
  ])("allows an ended contest for its %s", async (_, contest) => {
    api.contests.get.mockResolvedValue(contest);
    fireEvent.click(await enterContestTarget());
    expect(await screen.findByText("Rejudge batch accepted.")).toBeVisible();
    expect(api.rejudge.create).toHaveBeenCalledWith({ contestId: 4, reason: "Checker fix" });
  });

  it("blocks programmatic submission on a running contest's own console", async () => {
    api.contests.get.mockResolvedValue({ ...ended, status: "running" });
    renderAs(<ContestRejudgeConsole contestId={4} />, mockUser);
    const submit = await screen.findByRole("button", { name: "Create batch" });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Checker fix" } });
    fireEvent.submit(submit.closest("form")!);
    expect(api.rejudge.create).not.toHaveBeenCalled();
    expect(api.contests.get).toHaveBeenCalledTimes(1);
  });

  it("checks the contest again if a judge loses their grant while the page is open", async () => {
    api.contests.get.mockResolvedValueOnce(ended).mockResolvedValueOnce({ ...ended, currentUserPermissions: [] });
    renderAs(<ContestRejudgeConsole contestId={4} />, mockUser);
    fireEvent.change(await screen.findByLabelText("Reason"), { target: { value: "Checker fix" } });
    fireEvent.click(screen.getByRole("button", { name: "Create batch" }));
    expect(await screen.findByText("You do not have permission to rejudge this contest.")).toBeVisible();
    expect(api.rejudge.create).not.toHaveBeenCalled();
  });
});

describe("rejudge batch details", () => {
  it("ignores a late success after selecting a denied batch", async () => {
    const first = Promise.withResolvers<RejudgeBatchDetail>();
    api.rejudge.list.mockResolvedValue({ items: [contestBatch, problemBatch], total: 2 });
    api.rejudge.get.mockReturnValueOnce(first.promise).mockRejectedValueOnce(new ApiError("Forbidden", "auth.forbidden", 403));
    renderAs(<RejudgeConsole />);
    await waitFor(() => expect(api.rejudge.get).toHaveBeenCalledWith(contestBatch.id));
    expect(screen.getByRole("status")).toHaveTextContent("Pending");
    fireEvent.click(screen.getByText(problemBatch.requestReason));
    expect(await screen.findByRole("alert")).toHaveTextContent("You do not have permission to view or cancel this batch.");
    await act(async () => first.resolve({ batch: contestBatch, items: [] }));
    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cancel queued items" })).not.toBeInTheDocument();
  });

  it("refreshes details after canceling even if the list returns the same summary", async () => {
    api.rejudge.list.mockResolvedValue({ items: [contestBatch], total: 1 });
    api.rejudge.get.mockResolvedValueOnce({ batch: contestBatch, items: [] }).mockRejectedValueOnce(new Error("Offline"));
    renderAs(<RejudgeConsole />);
    fireEvent.change(await screen.findByLabelText("Reason for canceling"), { target: { value: "Wrong data" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel queued items" }));
    expect(await screen.findByText("Queued items canceled.")).toBeVisible();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load batch details.");
    expect(screen.queryByRole("button", { name: "Cancel queued items" })).not.toBeInTheDocument();
  });

  it("distinguishes a denied batch from a failed read and an empty list", async () => {
    api.rejudge.list.mockResolvedValue({ items: [contestBatch, problemBatch], total: 2 });
    api.rejudge.get.mockRejectedValueOnce(new ApiError("Forbidden", "contest.not_allowed", 403))
      .mockRejectedValueOnce(new Error("Offline"));
    renderAs(<RejudgeConsole />);
    expect(await screen.findByRole("alert")).toHaveTextContent("You do not have permission to view or cancel this batch.");
    expect(screen.queryByText("No rejudge batches yet.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel queued items" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText(problemBatch.requestReason));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load batch details.");
    expect(api.rejudge.cancel).not.toHaveBeenCalled();
  });

  it("drops the cancel action if authorization is revoked after loading details", async () => {
    api.rejudge.list.mockResolvedValue({ items: [contestBatch], total: 1 });
    api.rejudge.get.mockResolvedValue({ batch: contestBatch, items: [] });
    api.rejudge.cancel.mockRejectedValue(new ApiError("Forbidden", "contest.not_allowed", 403));
    renderAs(<RejudgeConsole />);
    fireEvent.change(await screen.findByLabelText("Reason for canceling"), { target: { value: "Wrong data" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel queued items" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You do not have permission to view or cancel this batch.");
    expect(screen.queryByRole("button", { name: "Cancel queued items" })).not.toBeInTheDocument();
  });
});
