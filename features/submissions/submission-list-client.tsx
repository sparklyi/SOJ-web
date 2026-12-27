"use client";

import { CollectionTitle, ViewSwitch } from "@/components/soj/collection";
import NumberFlow from "@number-flow/react";
import { useState, useTransition } from "react";
import { History, Inbox, RefreshCw } from "@/components/icons";
import { toast } from "sonner";
import { SessionGate } from "@/components/auth/session-gate";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { createBrowserApiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { listSubmissions } from "./api";
import { SubmissionList } from "./submission-list";

type Result = Awaited<ReturnType<typeof listSubmissions>>;
const initialPageSize = 20;

export function SubmissionListClient() {
  const { user } = useAuth();
  return (
    <PageShell>
      <SessionGate>
        <SubmissionHistory key={user?.id} />
      </SessionGate>
    </PageShell>
  );
}

function SubmissionHistory() {
  const { t } = useI18n();
  const initial = useAuthedData(() => listSubmissions(createBrowserApiClient(), { page: 1, pageSize: initialPageSize }));
  if (initial.status === "loading") return <Skeleton className="h-96" />;
  if (initial.status !== "ready")
    return (
      <Panel>
        <EmptyState
          icon={Inbox}
          title={t("submissions.loading.error")}
          action={
            initial.status === "error" && (
              <Button variant="outline" onClick={initial.retry}>
                <RefreshCw size={15} />
                {t("common.refresh")}
              </Button>
            )
          }
        />
      </Panel>
    );
  return <HistoryTable initial={initial.data} />;
}

function HistoryTable({ initial }: { initial: Result }) {
  const { t, locale } = useI18n();
  const [{ result, page, pageSize }, setPage] = useState({ result: initial, page: 1, pageSize: initialPageSize });
  const [split, setSplit] = useState(true);
  const [pending, startTransition] = useTransition();

  function load(next: number, size = pageSize) {
    if (pending) return;
    startTransition(async () => {
      try {
        const client = createBrowserApiClient();
        // A refresh can shrink the data set while the operator is on the last page.
        const data = await listSubmissions(client, { page: next, pageSize: size });
        const validPage = Math.min(next, Math.max(1, Math.ceil(data.total / size)));
        const result = validPage === next ? data : await listSubmissions(client, { page: validPage, pageSize: size });
        setPage({ result, page: validPage, pageSize: size });
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) toast.error(t("submissions.loading.error"));
      }
    });
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
        <CollectionTitle icon={History} count={<NumberFlow value={result.total} locales={locale} />}>
          {t("submissions.page.title")}
        </CollectionTitle>
        <div className="ml-auto max-[959px]:hidden">
          <ViewSwitch split={split} onChange={setSplit} />
        </div>
        <Button type="button" variant="outline" onClick={() => load(page)} loading={pending} className="max-sm:size-10 max-sm:p-0">
          {!pending && <RefreshCw size={15} aria-hidden />}
          <span className="max-sm:sr-only">{t("common.refresh")}</span>
        </Button>
      </header>
      <div aria-busy={pending} className={pending ? "pointer-events-none opacity-70" : undefined}>
        <SubmissionList
          key={`${page}:${pageSize}`}
          split={split}
          submissions={result.items}
          paging={{
            total: result.total,
            page,
            pageSize,
            onPageChange: (next) => load(next),
            onPageSizeChange: (size) => load(1, size),
          }}
        />
      </div>
    </div>
  );
}
