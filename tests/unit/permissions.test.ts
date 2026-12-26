import { describe, expect, it } from "vitest";
import { isPermission, isRole, permissions } from "@/lib/auth/permissions";
import { contestRoles, globalRoles, permissionsForRoles, roles, roleScope } from "@/lib/mock/role-permissions";

describe("role and permission catalog", () => {
  it("keeps global and contest mock grants separate", () => {
    expect(globalRoles).toEqual(["user", "author", "reviewer", "operator", "admin", "root"]);
    expect(contestRoles).toEqual(["contest_staff", "contest_manager", "contest_judge"]);
    expect(roles).toEqual([...globalRoles, ...contestRoles]);
  });

  it("defines the application permission catalog", () => {
    expect(permissions).toHaveLength(19);
    expect(new Set(permissions).size).toBe(permissions.length);
    expect(permissions).toContain("system.manage");
    expect(permissions).toContain("contest.create");
    expect(permissions).toContain("audit.read");
    expect(permissions).toContain("role.permission.manage");
    // The six removed phase-one permissions must not survive as aliases.
    expect(permissions).not.toContain("problem.read");
    expect(permissions).not.toContain("submission.create");
    expect(permissions).not.toContain("contest.join");
  });

  it("grants only global permissions to seeded administrators", () => {
    for (const role of ["admin", "root"]) {
      expect(permissionsForRoles(role)).toEqual(permissions.filter((p) => !["contest.read", "contest.judge", "contest.manage"].includes(p)));
    }
  });

  it("scopes contest roles to contest permissions", () => {
    expect(permissionsForRoles("contest_staff")).toEqual(["contest.read"]);
    expect(permissionsForRoles("contest_manager")).toEqual(["contest.read", "contest.manage"]);
    expect(permissionsForRoles("contest_judge")).toEqual(["contest.read", "contest.judge"]);
  });

  it("keeps the mock role mappings aligned with the phase-one defaults", () => {
    expect(permissionsForRoles("user")).toEqual([]);
    expect(permissionsForRoles("author")).toEqual(["problem.create", "problem.edit_own", "problem.submit_review"]);
    expect(permissionsForRoles("reviewer")).toEqual(["problem.review", "problem.publish"]);
    expect(permissionsForRoles("operator")).toEqual(["submission.rejudge", "judge.inspect"]);
    expect(permissionsForRoles("user", "author")).toEqual(["problem.create", "problem.edit_own", "problem.submit_review"]);
  });

  it("separates global roles from contest roles", () => {
    expect(roleScope("admin")).toBe("global");
    expect(roleScope("contest_manager")).toBe("contest");
    expect(isRole("contest_judge")).toBe(true);
    expect(isRole("club_judge2")).toBe(true);
    expect(isRole("constructor")).toBe(true);
    expect(permissionsForRoles("constructor")).toEqual([]);
    expect(isRole("Invalid code")).toBe(false);
    expect(isPermission("contest.create")).toBe(true);
    expect(isPermission("problem.solve")).toBe(false);
  });
});
