"use client";

import { useRouter } from "next/navigation";
import { lazy, Suspense, useState } from "react";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { ArchiveContestButton } from "@/features/admin/contests/archive-contest-button";
import { Users, RotateCcw, SquarePen } from "@/components/icons";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import type { ContestSummary } from "@/lib/api/types";
import { useContestAccess } from "@/lib/auth/contest-access";

const ContestForm = lazy(() =>
  import("@/features/admin/contests/contest-form").then(({ ContestForm }) => ({ default: ContestForm })),
);
const entryClass =
  "inline-flex min-h-9 items-center gap-2 rounded-soj-md border border-soj-line bg-soj-bg-raised px-3 text-[13px] font-medium transition hover:border-soj-accent/45 hover:text-soj-accent";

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
          <Users size={15} />
          {t("nav.contestRoles")}
        </LocalizedLink>
      ) : null}
      {access.judge === "granted" ? (
        <LocalizedLink href={`/contests/${contestId}/rejudge`} className={entryClass}>
          <RotateCcw size={15} />
          {t("nav.contestRejudge")}
        </LocalizedLink>
      ) : null}
      {access.manage === "granted" && contest && onReload ? <ContestActions contest={contest} onReload={onReload} /> : null}
    </>
  );
}

function ContestActions({ contest, onReload }: { contest: ContestSummary; onReload: () => void }) {
  const { t, localize } = useI18n();
  const router = useRouter();
  const [editing, setEditing] = useState(false);

  return (
    <>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogTrigger asChild>
          <Button size="sm" variant="secondary">
            <SquarePen size={15} />
            {t("manage.contests.edit")}
          </Button>
        </DialogTrigger>
        {editing && (
          <Suspense fallback={<Skeleton className="h-2" />}>
            <ContestForm
              initial={contest}
              onSaved={() => {
                setEditing(false);
                toast.success(t("admin.contests.saved"));
                onReload();
              }}
              onCancel={() => setEditing(false)}
            />
          </Suspense>
        )}
      </Dialog>
      <ArchiveContestButton contest={contest} onArchived={() => router.replace(localize("/contests"))} />
    </>
  );
}
