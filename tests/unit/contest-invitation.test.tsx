import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionGate } from "@/components/auth/session-gate";
import { AppProviders } from "@/components/providers/app-providers";
import { ContestDetailClient } from "@/features/contests/detail/contest-detail-client";
import { ContestInviteEntry } from "@/features/contests/detail/contest-registration";
import { ApiError } from "@/lib/api/errors";
import { createMockAdapter } from "@/lib/api/mock-adapter";
import { createMockSession, saveSession } from "@/lib/auth/session";
import { buildContest } from "@/lib/mock/builders";
import { mockUser } from "@/lib/mock/fixtures";

const push = vi.fn();
const contests = { get: vi.fn(), register: vi.fn(), cancelRegistration: vi.fn() };

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/api/client", () => ({
  createBrowserApiClient: () => ({ auth: { me: async () => mockUser }, contests }),
}));

function detail(id: number) {
  return (
    <AppProviders>
      <SessionGate>
        <ContestDetailClient contestId={id} />
      </SessionGate>
    </AppProviders>
  );
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SOJ_API_MODE", "http");
  saveSession(window.localStorage, createMockSession(mockUser));
});

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  window.localStorage.clear();
});

describe("private contest invitations", () => {
  it("keeps anonymous visitors behind the sign-in gate without requesting contest data", async () => {
    window.localStorage.clear();
    render(detail(23));
    expect(await screen.findByText("Sign in to continue")).toBeVisible();
    expect(screen.queryByLabelText("Invite code")).not.toBeInTheDocument();
    expect(contests.get).not.toHaveBeenCalled();
  });

  it("registers from the lobby without looking up a contest or putting the invite in the URL", async () => {
    render(<AppProviders locale="zh-CN"><SessionGate><ContestInviteEntry /></SessionGate></AppProviders>);
    fireEvent.click(await screen.findByText("使用邀请码报名"));
    const id = screen.getByLabelText("比赛 ID");
    const submit = await screen.findByRole("button", { name: "报名" });
    fireEvent.change(screen.getByLabelText("显示名称"), { target: { value: " Team A " } });
    fireEvent.change(screen.getByLabelText("邀请码"), { target: { value: " sample " } });
    for (const value of ["0", "-1", "1.5", "3e2", "0x10", "15a", "9007199254740993"]) {
      fireEvent.change(id, { target: { value } });
      expect(submit).toBeDisabled();
      fireEvent.click(submit);
    }
    expect(contests.register).not.toHaveBeenCalled();

    fireEvent.change(id, { target: { value: "23" } });
    fireEvent.click(submit);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/zh-CN/contests/23"));
    expect(contests.register).toHaveBeenCalledExactlyOnceWith(23, { displayName: "Team A", inviteCode: "sample" });
    expect(contests.get).not.toHaveBeenCalled();
  });

  it.each([403, 404])("keeps a %i and a rejected invitation indistinguishable from other unavailable IDs", async (status) => {
    contests.get.mockRejectedValue(new ApiError("Restricted round", "contest.forbidden", status));
    contests.register.mockRejectedValue(new ApiError("Restricted round", "contest.registration_closed", 409));
    render(detail(23));
    const invite = await screen.findByLabelText("Invite code");
    const submit = await screen.findByRole("button", { name: "Register" });
    expect(screen.getByText(/Contest details are unavailable/)).toBeVisible();
    fireEvent.change(invite, { target: { value: "  " } });
    expect(submit).toBeDisabled();
    fireEvent.change(invite, { target: { value: "invalid" } });
    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("Check the contest ID and invite code");
    expect(screen.queryByText(/Restricted round/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Scoreboard" })).not.toBeInTheDocument();
    expect(contests.get).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  it("loads details only after successful registration and drops private data after cancellation", async () => {
    vi.stubEnv("NEXT_PUBLIC_SOJ_API_MODE", "mock");
    const owner = createMockAdapter({ currentUser: { ...mockUser, id: 61, permissions: ["contest.create"] } });
    const entrant = createMockAdapter({ currentUser: mockUser }).contests;
    contests.get.mockImplementation(entrant.get);
    contests.register.mockImplementation(entrant.register);
    contests.cancelRegistration.mockImplementation(entrant.cancelRegistration);
    const inviteCode = crypto.randomUUID();
    const { id, title } = await owner.admin.contests.create({
      title: "Invitation round", visibility: "private", status: "published", inviteCode,
      startAt: "2099-01-01T10:00:00Z", freezeAt: "2099-01-01T11:00:00Z", endAt: "2099-01-01T12:00:00Z",
    });
    try {
      render(detail(id));
      fireEvent.change(await screen.findByLabelText("Invite code"), { target: { value: inviteCode } });
      expect(screen.queryByText(title)).not.toBeInTheDocument();
      fireEvent.click(await screen.findByRole("button", { name: "Register" }));
      expect(await screen.findByRole("heading", { name: title })).toBeVisible();
      expect(contests.get).toHaveBeenCalledTimes(2);
      const cancel = screen.getByRole("button", { name: "Cancel registration" });
      await waitFor(() => expect(cancel).toBeEnabled());
      fireEvent.click(cancel);
      expect(contests.cancelRegistration).toHaveBeenCalledExactlyOnceWith(id);
      expect(await screen.findByLabelText("Invite code")).toHaveValue("");
      expect(contests.get).toHaveBeenCalledTimes(3);
      expect(screen.queryByText(title)).not.toBeInTheDocument();
    } finally {
      await owner.admin.contests.archive(id);
    }
  });

  it("never reuses a different contest's private details on a route change", async () => {
    const contest = buildContest({ id: 23, visibility: "private" });
    contests.get.mockResolvedValueOnce(contest).mockRejectedValueOnce(new ApiError("Unavailable", "not_found", 404));
    const view = render(detail(23));
    expect(await screen.findByText(contest.title)).toBeVisible();
    view.rerender(detail(24));
    expect(screen.queryByText(contest.title)).not.toBeInTheDocument();
    expect(await screen.findByLabelText("Invite code")).toBeVisible();
    expect(contests.get).toHaveBeenLastCalledWith(24);
  });

  it("allows retrying a failed read without exposing the server error or submitting an invitation", async () => {
    const contest = buildContest({ id: 23 });
    contests.get.mockRejectedValueOnce(new ApiError("Internal contest information", "request.failed", 500))
      .mockResolvedValueOnce(contest);
    render(detail(23));
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(screen.queryByText("Internal contest information")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Invite code")).not.toBeInTheDocument();
    fireEvent.click(retry);
    expect(await screen.findByText(contest.title)).toBeVisible();
    expect(contests.register).not.toHaveBeenCalled();
  });
});

describe("contest workspace links", () => {
  it.each([
    ["scheduled", true, false],
    ["draft", true, false],
    ["ended", true, false],
    ["running", false, false],
    ["frozen", false, false],
    ["running", true, true],
    ["frozen", true, true],
  ] as const)("gates all problem links for %s, registered=%s", async (status, registered, admitted) => {
    const contest = buildContest({ id: 23, status, registered });
    contests.get.mockResolvedValue(contest);
    render(detail(23));
    expect(await screen.findByText(contest.title)).toBeVisible();
    const links = screen.queryAllByRole("link", { name: /Enter contest|First problem|Open problem/ });
    expect(links).toHaveLength(admitted ? contest.problems.length + 2 : 0);
    for (const link of links) expect(link.getAttribute("href")).toMatch(/^\/en\/contests\/23\/problems\/\d+$/);
  });
});
