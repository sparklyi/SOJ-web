"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { archiveAdminContest } from "@/features/admin/contests/api";
import { ContestForm } from "@/features/admin/contests/contest-form";
import { createBrowserApiClient } from "@/lib/api/client";
import type { ContestSummary } from "@/lib/api/types";
import { useContestAccess } from "@/lib/auth/contest-access";

const entryClass =
  "inline-flex min-h-10 items-center justify-center rounded-soj-md border border-soj-line/55 bg-soj-bg/28 px-3 py-2 text-sm font-medium text-soj-muted transition hover:border-soj-accent/45 hover:text-soj-text active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soj-accent";

type ContestManageEntriesProps = {
  contestId: number;
  contest?: ContestSummary;
  onReload?: () => void;
};

export function ContestManageEntries({ contestId, contest, onReload }: ContestManageEntriesProps) {
  const { t } = useI18n();
  const access = useContestAccess(contestId, contest);

  return (
    <>
      {access.manage === "granted" ? (
        <LocalizedLink href={`/contests/${contestId}/roles`} className={entryClass}>
          {t("nav.contestRoles")}
        </LocalizedLink>
      ) : null}
      {access.judge === "granted" ? (
        <LocalizedLink href={`/contests/${contestId}/rejudge`} className={entryClass}>
          {t("nav.contestRejudge")}
        </LocalizedLink>
      ) : null}
      {access.manage === "granted" && contest && onReload ? (
        <ContestActions contest={contest} onReload={onReload} />
      ) : null}
    </>
  );
}

function ContestActions({ contest, onReload }: { contest: ContestSummary; onReload: () => void }) {
  const { t, localize } = useI18n();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [error, setError] = useState("");

  async function archive() {
    setArchiving(true);
    setError("");
    try {
      await archiveAdminContest(contest.id, createBrowserApiClient());
      router.replace(localize("/contests"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.contests.failed"));
      setArchiving(false);
    }
  }

  return (
    <>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogTrigger asChild>
          <Button variant="secondary">{t("manage.contests.edit")}</Button>
        </DialogTrigger>
        <DialogContent className="w-[min(94vw,840px)]">
          <div className="px-4 py-3">
            <DialogTitle>{t("manage.contests.edit")}</DialogTitle>
            <DialogDescription>{contest.title}</DialogDescription>
          </div>
          <ContestForm initial={contest} onSaved={onReload} onCancel={() => setEditing(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={confirming} onOpenChange={(open) => {
        if (archiving) return;
        setConfirming(open);
        setError("");
      }}>
        <DialogTrigger asChild>
          <Button variant="danger">{t("admin.contests.archive")}</Button>
        </DialogTrigger>
        <DialogContent className="p-5" dismissible={!archiving}>
          <DialogTitle>{t("admin.contests.confirmArchive")}</DialogTitle>
          <DialogDescription>{contest.title}</DialogDescription>
          {error ? <p role="alert" className="mt-2 text-sm text-soj-danger">{error}</p> : null}
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" disabled={archiving} onClick={() => setConfirming(false)}>{t("admin.contests.cancel")}</Button>
            <Button variant="danger" loading={archiving} onClick={archive}>{t("admin.contests.archive")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
