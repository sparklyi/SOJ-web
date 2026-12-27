"use client";

import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { buttonVariants } from "@/components/ui/button";
import { SessionGate } from "@/components/auth/session-gate";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { createBrowserApiClient } from "@/lib/api/client";
import { getSubmission } from "./api";
import { ApiError } from "@/lib/api/errors";
import { SubmissionDetail, SubmissionSourcePanel } from "./submission-detail";

export function SubmissionDetailClient({ submissionId }: { submissionId: number }) {
  return (
    <SessionGate>
      <ProtectedDetail key={submissionId} submissionId={submissionId} />
    </SessionGate>
  );
}

function ProtectedDetail({ submissionId }: { submissionId: number }) {
  const { t } = useI18n();
  const state = useAuthedData(
    async () => {
      try {
        return await getSubmission(submissionId, createBrowserApiClient());
      } catch (error) {
        // A scoped judge can read source even when they cannot inspect the verdict.
        if (error instanceof ApiError && error.status === 403) return null;
        throw error;
      }
    },
    { intervalMs: 4_000, while: (submission) => Boolean(submission && !submission.displayState.terminal) },
  );

  if (state.status === "ready") {
    if (state.data)
      return (
        <>
          {state.stale && (
            <p role="status" className="mb-4 rounded-soj-md bg-soj-warning/10 px-4 py-3 text-sm text-soj-warning">
              {t("common.refreshFailed")}
            </p>
          )}
          <SubmissionDetail submission={state.data} />
        </>
      );
    return (
      <section className="grid min-w-0 gap-4">
        <h1 className="text-2xl font-semibold">{t("submissions.detail.title", { id: submissionId })}</h1>
        <p className="text-sm text-soj-muted">{t("submissions.detail.sourceOnly")}</p>
        <SubmissionSourcePanel submissionId={submissionId} />
      </section>
    );
  }

  if (state.status === "notFound") {
    return (
      <SubmissionShell title={t("submissions.loading.notFound")} message={t("submissions.loading.notFoundDescription")} />
    );
  }

  if (state.status === "error") {
    return <SubmissionShell title={t("submissions.loading.unable")} message={state.message} />;
  }

  return <SubmissionShell title={t("submissions.loading.submission")} message={t("submissions.loading.detailReading")} />;
}

function SubmissionShell({ title, message }: { title: string; message: string }) {
  const { t } = useI18n();

  return (
    <section className="soj-panel grid min-h-72 content-center gap-4 p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold text-soj-text">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-soj-muted">{message}</p>
      </div>
      <div className="flex justify-center gap-3">
        <LocalizedLink className={buttonVariants({ variant: "secondary" })} href="/submissions">
          {t("submissions.action.backToList")}
        </LocalizedLink>
      </div>
    </section>
  );
}
