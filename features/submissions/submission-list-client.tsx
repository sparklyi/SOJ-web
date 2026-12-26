"use client";

import { useState } from "react";
import { Pagination } from "@/components/ui/pagination";
import { SessionGate } from "@/components/auth/session-gate";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { Inbox, Loader } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { useI18n } from "@/components/providers/i18n-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Stat, StatDivider, StatGroup } from "@/components/ui/stat";
import { createBrowserApiClient } from "@/lib/api/client";
import { listSubmissions } from "./api";
import { SubmissionList } from "./submission-list";

export function SubmissionListClient() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  return (
    <PageShell>
      <SessionGate>
        <SubmissionQueue
          key={`${page}-${pageSize}`}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPage(1); setPageSize(size); }}
        />
      </SessionGate>
    </PageShell>
  );
}

function SubmissionQueue(paging: Omit<React.ComponentProps<typeof Pagination>, "total">) {
  const { t } = useI18n();
  const state = useAuthedData(() => listSubmissions(createBrowserApiClient(), { page: paging.page, pageSize: paging.pageSize }));
  const submissions = state.status === "ready" ? state.data : { items: [], total: 0 };
  const acceptedCount = submissions.items.filter((item) => item.status === "accepted").length;
  const inFlightCount = submissions.items.filter((item) => !item.displayState.terminal).length;

  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow={t("submissions.page.badge")}
        title={t("submissions.page.title")}
        description={t("submissions.page.description")}
        meta={
          state.status === "ready" ? (
            <StatGroup>
              <Stat label={t("submissions.metric.totalRuns")} value={submissions.total} />
              <StatDivider />
              <Stat label={t("submissions.metric.accepted")} value={acceptedCount} tone="success" />
              <StatDivider />
              <Stat label={t("submissions.metric.inFlight")} value={inFlightCount} tone="accent" />
            </StatGroup>
          ) : null
        }
      />

      {state.status === "ready" ? (
        <div>
          <SubmissionList submissions={submissions.items} />
          <Pagination {...paging} total={submissions.total} />
        </div>
      ) : (
        <Panel variant="flush">
          <EmptyState
            icon={state.status === "loading" ? Loader : Inbox}
            title={state.status === "loading" ? t("submissions.loading.queue") : t("submissions.loading.unable")}
            description={state.status === "loading" ? t("submissions.loading.reading") : state.status === "error" ? state.message : t("submissions.loading.error")}
          />
        </Panel>
      )}
    </div>
  );
}
