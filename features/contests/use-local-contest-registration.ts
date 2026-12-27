"use client";

import { useSyncExternalStore } from "react";
import { restoreBrowserSession } from "@/lib/auth/session";
import { contestRegistrationUserKey, isContestRegistered, subscribeToContestRegistrationChanges } from "@/lib/domain/contest-registration-session";

// 只在本地演示时读取当前用户的报名记录。线上报名权限完全来自接口。
export function useLocalContestRegistration(contestId: number, enabled: boolean) {
  return useSyncExternalStore(
    subscribeToContestRegistrationChanges,
    () => {
      if (!enabled) return false;
      const user = restoreBrowserSession()?.user;
      if (!user) return false;
      return isContestRegistered(window.localStorage, contestRegistrationUserKey(user), contestId);
    },
    () => false,
  );
}
