"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createBrowserApiClient } from "@/lib/api/client";
import { archiveAdminContest } from "./api";

export function ArchiveContestButton({
  contest,
  onArchived,
}: {
  contest: { id: number; title: string };
  onArchived: () => void;
}) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [error, setError] = useState("");

  async function archive() {
    setArchiving(true);
    setError("");
    try {
      await archiveAdminContest(contest.id, createBrowserApiClient());
      toast.success(t("admin.contests.archived"));
      setConfirming(false);
      setArchiving(false);
      onArchived();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.contests.failed"));
      setArchiving(false);
    }
  }

  return (
    <Dialog
      open={confirming}
      onOpenChange={(open) => {
        if (archiving) return;
        setConfirming(open);
        setError("");
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="danger">
          {t("admin.contests.archive")}
        </Button>
      </DialogTrigger>
      <DialogContent className="p-5" dismissible={!archiving}>
        <DialogTitle>{t("admin.contests.confirmArchive")}</DialogTitle>
        <DialogDescription>{contest.title}</DialogDescription>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-soj-danger">
            {error}
          </p>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" disabled={archiving} onClick={() => setConfirming(false)}>
            {t("admin.contests.cancel")}
          </Button>
          <Button variant="danger" loading={archiving} onClick={archive}>
            {t("admin.contests.archive")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
