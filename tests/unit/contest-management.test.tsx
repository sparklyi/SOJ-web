import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/components/providers/app-providers";
import { AdminOverview } from "@/features/admin/console/admin-overview";
import { ContestAdmin } from "@/features/admin/contests/contest-admin";
import { canOpenAdmin, visibleAdminModules } from "@/features/admin/modules";
import { ContestDetailClient } from "@/features/contests/detail/contest-detail-client";
import type { Permission } from "@/lib/auth/permissions";
import { createMockSession, saveSession } from "@/lib/auth/session";
import { buildContest } from "@/lib/mock/builders";
import { mockUser } from "@/lib/mock/fixtures";

const router = { push: vi.fn(), replace: vi.fn() };
const me = vi.fn();
const get = vi.fn();
const contests = { list: vi.fn(), create: vi.fn(), update: vi.fn(), archive: vi.fn() };

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/api/client", () => ({
  createBrowserApiClient: () => ({ auth: { me }, contests: { get }, admin: { contests } }),
}));

function renderAs(ui: ReactNode, permissions: Permission[] = []) {
  const user = { ...mockUser, permissions };
  me.mockResolvedValue(user);
  saveSession(window.localStorage, createMockSession(user));
  return render(<AppProviders>{ui}</AppProviders>);
}

afterEach(() => {
  vi.resetAllMocks();
  window.localStorage.clear();
});

describe("contest creation and global administration", () => {
  it("opens only the creation form for contest.create and takes the owner to the new contest", async () => {
    contests.create.mockResolvedValue({ id: 42 });
    expect(canOpenAdmin((permission) => permission === "contest.create")).toBe(true);
    renderAs(<><AdminOverview /><ContestAdmin /></>, ["contest.create"]);
    expect(await screen.findByRole("link", { name: /New contest/ })).toHaveAttribute("href", "/en/admin/contests");
    expect(screen.queryByRole("button", { name: "Filter" })).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: " New round " } });
    fireEvent.change(screen.getByLabelText("Starts at"), { target: { value: "2099-01-01T10:00" } });
    fireEvent.change(screen.getByLabelText("Freeze at"), { target: { value: "2099-01-01T11:00" } });
    fireEvent.change(screen.getByLabelText("Ends at"), { target: { value: "2099-01-01T12:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/en/contests/42"));
    expect(contests.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: "New round", status: "draft" }));
    expect(contests.list).not.toHaveBeenCalled();
  });

  it("keeps the full board for global managers and shows a single contest entry when both permissions are held", async () => {
    const modules = visibleAdminModules((permission) => permission === "contest.manage_all" || permission === "contest.create");
    expect(modules.map((entry) => entry.labelKey)).toEqual(["admin.tab.contests"]);
    contests.list.mockResolvedValue({ items: [buildContest()], total: 1 });
    renderAs(<ContestAdmin />, ["contest.manage_all"]);
    expect(await screen.findByRole("button", { name: "Edit" })).toBeVisible();
    expect(screen.getByRole("button", { name: "New contest" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Archive" })).toBeVisible();
    expect(contests.list).toHaveBeenCalledTimes(1);
  });

  it("rejects ambiguous problem IDs and incomplete labels instead of changing the problem list", async () => {
    renderAs(<ContestAdmin />, ["contest.create"]);
    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Round" } });
    fireEvent.click(screen.getByRole("button", { name: "Add problem" }));
    const id = screen.getByLabelText("Problem ID");
    const label = screen.getByLabelText("Label");
    const save = screen.getByRole("button", { name: "Save" });
    fireEvent.change(label, { target: { value: "A" } });
    for (const value of ["1e2", "7.5", "9007199254740993"]) {
      fireEvent.change(id, { target: { value } });
      expect(save).toBeDisabled();
    }
    fireEvent.change(id, { target: { value: "5" } });
    fireEvent.change(label, { target: { value: "   " } });
    expect(save).toBeDisabled();
    expect(contests.create).not.toHaveBeenCalled();
  });

  it("does not turn a contest-scoped permission into a global administration grant", async () => {
    expect(canOpenAdmin((permission) => permission === "contest.manage")).toBe(false);
    renderAs(<ContestAdmin />, ["contest.manage"]);
    expect(await screen.findByText("403 · Permission required")).toBeVisible();
    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
    expect(contests.list).not.toHaveBeenCalled();
  });
});

describe("single-contest controls", () => {
  it("lets the owner edit the requested round and refreshes the detail without loading the board", async () => {
    const contest = buildContest({ id: 23, ownerUserId: mockUser.id, status: "scheduled", registered: false });
    get.mockResolvedValueOnce(contest).mockResolvedValueOnce({ ...contest, title: "Renamed round" });
    renderAs(<ContestDetailClient contestId={23} />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit contest" }));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Title"), { target: { value: "Renamed round" } });
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("heading", { name: "Renamed round" })).toBeVisible();
    expect(contests.update).toHaveBeenCalledExactlyOnceWith(23, expect.objectContaining({ title: "Renamed round", status: "published" }));
    expect(contests.update.mock.calls[0][1]).not.toHaveProperty("startAt");
    expect(contests.list).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("allows a scoped manager to edit a frozen contest without sending locked fields", async () => {
    const contest = buildContest({ id: 23, status: "frozen", currentUserPermissions: ["contest.manage"] });
    get.mockResolvedValue(contest);
    renderAs(<ContestDetailClient contestId={23} />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit contest" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByLabelText("Starts at")).toBeDisabled();
    expect(dialog.getByLabelText("Freeze at")).toBeDisabled();
    expect(dialog.getByRole("button", { name: "Add problem" })).toBeDisabled();
    fireEvent.change(dialog.getByLabelText("Title"), { target: { value: "Frozen round" } });
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(contests.update).toHaveBeenCalledExactlyOnceWith(23, { title: "Frozen round", visibility: "public" }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it("requires confirmation before archiving this contest and stays on the page after a refusal", async () => {
    get.mockResolvedValue(buildContest({ id: 23, currentUserPermissions: ["contest.manage"] }));
    contests.archive.mockRejectedValueOnce(new Error("Permission revoked")).mockResolvedValueOnce(undefined);
    renderAs(<ContestDetailClient contestId={23} />);
    fireEvent.click(await screen.findByRole("button", { name: "Archive" }));
    const dialog = within(screen.getByRole("dialog", { name: "Archive this contest?" }));
    expect(contests.archive).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Archive" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Permission revoked");
    expect(router.replace).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/en/contests"));
    expect(contests.archive.mock.calls).toEqual([[23], [23]]);
    expect(contests.list).not.toHaveBeenCalled();
  });

  it("does not grant editing or archiving through creation rights, a role name, or judging", async () => {
    get.mockResolvedValue(buildContest({ id: 23, currentUserRoles: ["contest_manager"], currentUserPermissions: ["contest.judge"] }));
    renderAs(<ContestDetailClient contestId={23} />, ["contest.create"]);
    expect(await screen.findByRole("link", { name: "Rejudge contest" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Edit contest" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Contest roles" })).not.toBeInTheDocument();
  });
});
