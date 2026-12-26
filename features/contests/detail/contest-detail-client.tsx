"use client";

import { useState } from "react";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/providers/auth-provider";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { createBrowserApiClient } from "@/lib/api/client";
import { ApiError, notFound } from "@/lib/api/errors";
import { useI18n } from "@/components/providers/i18n-provider";
import { getContest } from "@/features/contests/api";
import { ContestDetail } from "@/features/contests/detail/contest-detail";
import { RegistrationForm } from "./contest-registration";

/**
 * 比赛详情（客户端取数）。
 *
 * 比赛内容已全部要求登录：会话与登录墙由上游 `SessionGate` 负责，
 * 换场次、换账号或写入后重新读取详情，不沿用之前的场次权限。
 */
export function ContestDetailClient({ contestId }: { contestId: number }) {
  const { user } = useAuth();
  const [revision, setRevision] = useState(0);
  return (
    <ContestView
      key={`${user?.id}:${contestId}:${revision}`}
      contestId={contestId}
      onReload={() => setRevision((current) => current + 1)}
    />
  );
}

function ContestView({ contestId, onReload }: { contestId: number; onReload: () => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const state = useAuthedData(async () => {
    try {
      return await getContest(contestId, createBrowserApiClient(), user);
    } catch (error) {
      // Do not distinguish an inaccessible private round from an unknown ID.
      if (error instanceof ApiError && error.status === 403) throw notFound("Contest", contestId);
      throw error;
    }
  });

  if (state.status === "loading") {
    return (
      <div className="grid gap-4" aria-hidden>
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (state.status === "notFound") {
    return (
      <Panel className="mx-auto grid max-w-md gap-4 p-5">
        <h1 className="text-xl font-semibold">{t("contests.registration.byInvite")} · #{contestId}</h1>
        <p className="text-sm text-soj-muted">{t("contests.registration.unavailable")}</p>
        <RegistrationForm contestId={contestId} requireInvite onRegistered={onReload} />
        <LocalizedLink href="/contests" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          {t("contests.backToList")}
        </LocalizedLink>
      </Panel>
    );
  }

  if (state.status === "error") {
    return (
      <Panel className="grid justify-items-center gap-3 px-6 py-12">
        <p role="alert" className="text-center text-sm text-soj-muted">{t("common.loadError")}</p>
        <Button variant="secondary" onClick={state.retry}>{t("contests.retry")}</Button>
      </Panel>
    );
  }

  return <ContestDetail contest={state.data} onReload={onReload} />;
}
