export type Role = string;
export type GlobalRole = Role;
export type ContestRole = Role;

// Each feature checks permission codes from the API. The role catalog and
// the mapping of roles to permissions are resolved by the server.
export const permissions = [
  "problem.create",
  "problem.edit_own",
  "problem.submit_review",
  "problem.review",
  "problem.publish",
  "problem.manage_all",
  "submission.rejudge",
  "judge.inspect",
  "contest.create",
  "contest.read",
  "contest.manage",
  "contest.judge",
  "contest.manage_all",
  "user.manage",
  "role.grant",
  "role.revoke",
  "role.permission.manage",
  "system.manage",
  "audit.read",
] as const;
export type Permission = (typeof permissions)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(value);
}

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && (permissions as readonly string[]).includes(value);
}
