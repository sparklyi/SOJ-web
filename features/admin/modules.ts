import type { Permission } from "@/lib/auth/permissions";
import type { MessageKey } from "@/lib/i18n/messages";

export type AdminModuleKey = "languages" | "problems" | "contests" | "users" | "roles" | "audit";

export type AdminModule = {
  key: AdminModuleKey;
  path: string;
  permission: Permission;
  labelKey: MessageKey;
  fallback?: Pick<AdminModule, "permission" | "labelKey">;
};

/**
 * 后台页面注册表：顶栏入口、概览和侧栏都从这一份数据派生。
 *
 * 同一路径有受限视图时，优先展示完整入口，避免为持有两种权限的用户重复展示。
 */
export const adminModules: readonly AdminModule[] = [
  {
    key: "languages",
    path: "/admin/languages",
    permission: "system.manage",
    labelKey: "admin.tab.languages",
  },
  {
    key: "problems",
    path: "/admin/problems",
    permission: "problem.manage_all",
    labelKey: "admin.tab.problems",
  },
  {
    key: "contests",
    path: "/admin/contests",
    permission: "contest.manage_all",
    labelKey: "admin.tab.contests",
    fallback: {
      permission: "contest.create",
      labelKey: "admin.contests.create",
    },
  },
  {
    key: "users",
    path: "/admin/users",
    permission: "user.manage",
    labelKey: "admin.tab.users",
  },
  {
    key: "roles",
    path: "/admin/roles",
    permission: "role.permission.manage",
    labelKey: "admin.tab.roles",
  },
  {
    key: "audit",
    path: "/admin/audit",
    permission: "audit.read",
    labelKey: "admin.tab.audit",
  },
];

export function adminModulePermissions(): Permission[] {
  return adminModules.flatMap(({ permission, fallback }) => fallback ? [permission, fallback.permission] : [permission]);
}

export function visibleAdminModules(can: (permission: Permission) => boolean): AdminModule[] {
  return adminModules.flatMap((module) => {
    if (can(module.permission)) return [module];
    if (module.fallback && can(module.fallback.permission)) return [{ ...module, ...module.fallback }];
    return [];
  });
}

/** 顶栏入口：持有任一后台权限即可见。 */
export function canOpenAdmin(can: (permission: Permission) => boolean): boolean {
  return visibleAdminModules(can).length > 0;
}
