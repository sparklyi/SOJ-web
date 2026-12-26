import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/components/providers/app-providers";
import { RolePermissionMatrix } from "@/features/admin/roles/role-permission-matrix";
import { UserRoleManager } from "@/features/admin/user-role-manager";
import type { AdminUser, AvailableRole, RolePermissionEntry } from "@/lib/api/types";
import type { Permission } from "@/lib/auth/permissions";
import { createMockSession, saveSession } from "@/lib/auth/session";
import { mockAdminUsers, mockUser } from "@/lib/mock/fixtures";

const api = vi.hoisted(() => ({
  auth: { me: vi.fn() },
  admin: {
    listUsers: vi.fn(), updateUser: vi.fn(), grantRole: vi.fn(), revokeRole: vi.fn(),
    rolePermissions: vi.fn(), updateRolePermissions: vi.fn(),
  },
}));
vi.mock("@/lib/api/client", () => ({ createBrowserApiClient: () => api }));

const target = { ...mockAdminUsers[1], roles: ["user"] };
const custom = { code: "editorial_team", displayName: "Editorial team" };

function page(user: AdminUser, availableRoles: AvailableRole[] = []) {
  return { items: [user], total: 1, availableRoles };
}

function renderAs(ui: React.ReactNode, permissions: Permission[]) {
  const user = { ...mockUser, permissions };
  api.auth.me.mockResolvedValue(user);
  saveSession(window.localStorage, createMockSession(user));
  render(<AppProviders>{ui}</AppProviders>);
}

async function openUser(permissions: Permission[]) {
  renderAs(<UserRoleManager />, ["user.manage", ...permissions]);
  fireEvent.click(await screen.findByRole("button", { name: "Manage user" }));
  return within(await screen.findByRole("dialog"));
}

beforeEach(() => { vi.resetAllMocks(); });
afterEach(() => window.localStorage.clear());

describe("admin user role catalog", () => {
  it("grants a custom role by code without matrix access and refreshes the catalog", async () => {
    api.admin.listUsers.mockResolvedValueOnce(page(target, [custom]))
      .mockResolvedValue(page({ ...target, roles: ["user", custom.code] }, [{ code: "mentor", displayName: "Mentor" }]));
    const dialog = await openUser(["role.grant"]);
    expect(dialog.getByText("Editorial team")).toBeVisible();
    fireEvent.change(dialog.getByLabelText("Reason for this change"), { target: { value: "  New editor  " } });
    fireEvent.click(dialog.getByRole("button", { name: "Grant" }));
    expect(api.admin.grantRole).toHaveBeenCalledWith(target.id, { role: custom.code, reason: "New editor" });
    expect(await dialog.findByText("Mentor")).toBeVisible();
    expect(dialog.getByText(custom.code)).toBeVisible();
    expect(dialog.getAllByRole("button", { name: "Grant" })).toHaveLength(1);
    expect(api.admin.rolePermissions).not.toHaveBeenCalled();
  });

  it("does not offer hard-coded grants when the catalog is empty, even to a matrix manager", async () => {
    api.admin.listUsers.mockResolvedValue(page(target));
    const dialog = await openUser(["role.grant", "role.permission.manage"]);
    expect(dialog.getByText("Fixed")).toBeVisible();
    expect(dialog.queryByRole("button", { name: "Grant" })).not.toBeInTheDocument();
    expect(api.admin.rolePermissions).not.toHaveBeenCalled();
  });

  it("keeps a held custom role revocable without a grant catalog", async () => {
    api.admin.listUsers.mockResolvedValue(page({ ...target, roles: ["user", custom.code] }));
    const dialog = await openUser(["role.revoke"]);
    expect(dialog.getByText(custom.code)).toBeVisible();
    fireEvent.change(dialog.getByLabelText("Reason for this change"), { target: { value: "Rotation" } });
    fireEvent.click(dialog.getByRole("button", { name: "Revoke" }));
    expect(await dialog.findByText("Role revoked.")).toBeVisible();
    expect(api.admin.revokeRole).toHaveBeenCalledWith(target.id, { role: custom.code, reason: "Rotation" });
  });
});

describe("restoring accounts", () => {
  it("reports a restored disabled account and leaves enabling to a separate action", async () => {
    const disabled: AdminUser = { ...target, status: "disabled" };
    api.admin.listUsers.mockResolvedValueOnce(page({ ...target, status: "deleted" }))
      .mockResolvedValueOnce(page(disabled)).mockResolvedValue(page(target));
    api.admin.updateUser.mockResolvedValueOnce(disabled).mockResolvedValue(target);
    renderAs(<UserRoleManager />, ["user.manage"]);
    fireEvent.click(await screen.findByRole("button", { name: "Restore" }));
    expect(await screen.findByText("Account restored. It remains disabled until you enable it separately.")).toBeVisible();
    const enable = await screen.findByRole("button", { name: "Enable" });
    expect(api.admin.updateUser).toHaveBeenCalledTimes(1);
    expect(api.admin.updateUser).toHaveBeenCalledWith(target.id, { status: "active" });
    fireEvent.click(enable);
    expect(await screen.findByText("User enabled.")).toBeVisible();
    expect(api.admin.updateUser).toHaveBeenCalledTimes(2);
  });

  it("identifies a restored active account", async () => {
    api.admin.listUsers.mockResolvedValueOnce(page({ ...target, status: "deleted" })).mockResolvedValue(page(target));
    api.admin.updateUser.mockResolvedValue(target);
    renderAs(<UserRoleManager />, ["user.manage"]);
    fireEvent.click(await screen.findByRole("button", { name: "Restore" }));
    expect(await screen.findByText("Account restored and active.")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Disable" })).toBeEnabled();
  });
});

it("loads, reverts and saves matrix edits for the role code constructor", async () => {
  const role: RolePermissionEntry = {
    id: 42, code: "constructor", displayName: "Builder", scope: "global", isSystem: false, locked: false, permissions: [],
  };
  api.admin.rolePermissions.mockResolvedValue({
    roles: [role],
    permissions: [{ code: "problem.create", scope: "global", delegable: true, consumer: "Problem authoring" }],
  });
  api.admin.updateRolePermissions.mockResolvedValue({ ...role, permissions: ["problem.create"] });
  renderAs(<RolePermissionMatrix />, ["role.permission.manage"]);
  const checkbox = await screen.findByRole("checkbox", { name: "constructor problem.create" });
  const save = screen.getByRole("button", { name: "Save Builder" });
  expect(checkbox).not.toBeChecked();
  expect(save).toBeDisabled();
  fireEvent.click(checkbox);
  expect(save).toBeEnabled();
  fireEvent.click(checkbox);
  expect(save).toBeDisabled();
  fireEvent.click(checkbox);
  fireEvent.click(save);
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Reason"), { target: { value: "Create drafts" } });
  fireEvent.click(dialog.getByRole("button", { name: "Apply" }));
  expect(await screen.findByText("Role permissions updated.")).toBeVisible();
  expect(api.admin.updateRolePermissions).toHaveBeenCalledWith("constructor", { permissions: ["problem.create"], reason: "Create drafts" });
  expect(checkbox).toBeChecked();
  expect(save).toBeDisabled();
});
