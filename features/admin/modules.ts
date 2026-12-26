import type { Permission } from "@/lib/auth/permissions";
import type { MessageKey } from "@/lib/i18n/messages";

export type AdminModuleKey = "languages" | "problems" | "contests" | "users" | "roles" | "audit";

export type AdminModule = {
  key: AdminModuleKey;
  path: string;
  permission: Permission;
  labelKey: MessageKey;
  descriptionKey: MessageKey;
  fallback?: Pick<AdminModule, "permission" | "labelKey" | "descriptionKey">;
};

/**
 * 后台页面注册表：顶栏入口、概览卡片、页内标签都从这一份数据派生。
 *
 * 同一路径有受限视图时，优先展示完整入口，避免为持有两种权限的用户重复展示。
 */
export const adminModules: readonly AdminModule[] = [
  {
    key: "languages",
    path: "/admin/languages",
    permission: "system.manage",
    labelKey: "admin.tab.languages",
    descriptionKey: "admin.overview.languages",
  },
  {
    key: "problems",
    path: "/admin/problems",
    permission: "problem.manage_all",
    labelKey: "admin.tab.problems",
    descriptionKey: "admin.overview.problems",
  },
  {
    key: "contests",
    path: "/admin/contests",
    permission: "contest.manage_all",
    labelKey: "admin.tab.contests",
    descriptionKey: "admin.overview.contests",
    fallback: {
      permission: "contest.create",
      labelKey: "admin.contests.create",
      descriptionKey: "manage.contests.createDescription",
    },
  },
  {
    key: "users",
    path: "/admin/users",
    permission: "user.manage",
    labelKey: "admin.tab.users",
    descriptionKey: "admin.overview.users",
  },
  {
    key: "roles",
    path: "/admin/roles",
    permission: "role.permission.manage",
    labelKey: "admin.tab.roles",
    descriptionKey: "admin.overview.roles",
  },
  {
    key: "audit",
    path: "/admin/audit",
    permission: "audit.read",
    labelKey: "admin.tab.audit",
    descriptionKey: "admin.overview.audit",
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
