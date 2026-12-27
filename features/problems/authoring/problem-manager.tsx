"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Plus } from "@/components/icons";
import { AuthWall } from "@/components/auth/auth-wall";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { AuthoringBoard } from "./authoring-board";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { createBrowserApiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { AuthoringProblem } from "@/lib/api/types";
import { parseProblemFilter } from "@/lib/domain/problem";

type ManagerState =
  | { status: "loading" }
  | { status: "auth" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; problems: AuthoringProblem[]; total: number };

/** 出题列表：只负责「我拥有哪些题」与入口，建题流程全部在向导里。 */
export function ProblemManager() {
  return (
    <Suspense>
      <ProblemManagerContent />
    </Suspense>
  );
}

function ProblemManagerContent() {
  const { status: authStatus, can } = useAuth();
  const { t, localize } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { page, pageSize } = parseProblemFilter(Object.fromEntries(params.entries()));
  const [display, setDisplay] = useState<"board" | "table">();
  const [state, setState] = useState<ManagerState>({ status: "loading" });
  const viewState: ManagerState =
    authStatus === "loading" ? { status: "loading" } : authStatus === "anonymous" ? { status: "auth" } : state;

  useEffect(() => {
    if (authStatus !== "authenticated") return;
    let active = true;

    async function start() {
      try {
        setState({ status: "loading" });
        const result = await createBrowserApiClient().problems.listMine({ page, pageSize });
        const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
        if (active && page > lastPage) {
          const next = new URLSearchParams(params.toString());
          next.set("page", String(lastPage));
          router.replace(localize(`${pathname}?${next.toString()}`));
          return;
        }
        if (active) setState({ status: "ready", problems: result.items, total: result.total });
      } catch (cause) {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 403) {
          setState({ status: "forbidden" });
          return;
        }
        setState({ status: "error", message: cause instanceof Error ? cause.message : t("authoring.unableLoadProblems") });
      }
    }
    void start();

    return () => {
      active = false;
    };
  }, [authStatus, page, pageSize, params, router, pathname, localize, t]);

  return (
    <PageShell>
      <div className="grid min-w-0 grid-cols-1 gap-6">
        <PageHeader
          eyebrow={
            <LocalizedLink href="/manage" className="inline-flex items-center gap-1.5 text-soj-muted hover:text-soj-accent">
              <ArrowLeft size={14} />
              {t("manage.title")}
            </LocalizedLink>
          }
          title={t("authoring.title")}
          actions={
            viewState.status === "auth" || viewState.status === "forbidden" ? null : (
              <div className="flex flex-wrap items-center gap-2">
                {viewState.status === "ready" && can("problem.create") ? (
                  <LocalizedLink href="/manage/problems/new" className={buttonVariants()}>
                    <Plus aria-hidden className="h-3.5 w-3.5" />
                    {t("authoring.newProblem")}
                  </LocalizedLink>
                ) : null}
              </div>
            )
          }
        />

        {viewState.status === "auth" ? (
          <AuthWall
            title={t("gate.signInRequired")}
            body={t("gate.signInBody")}
            actionHref="/auth/login"
            actionLabel={t("gate.signIn")}
          />
        ) : null}
        {viewState.status === "forbidden" ? (
          <AuthWall title={t("authoring.accessRequired")} body={t("authoring.accessRequiredBody")} />
        ) : null}
        {viewState.status === "error" ? <p className="text-sm text-soj-danger">{viewState.message}</p> : null}
        {viewState.status === "loading" ? (
          <p className="text-sm text-soj-muted">{t("authoring.loadingAuthorWorkspace")}</p>
        ) : null}

        {viewState.status === "ready" ? (
          <AuthoringBoard
            items={viewState.problems}
            total={viewState.total}
            page={page}
            pageSize={pageSize}
            mode={display ?? (viewState.total > pageSize ? "table" : "board")}
            setMode={setDisplay}
          />
        ) : null}
      </div>
    </PageShell>
  );
}
