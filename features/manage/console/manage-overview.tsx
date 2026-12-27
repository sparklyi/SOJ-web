"use client";

import { PermissionGate, rejudgeStatusMessageKey } from "@/components/auth/permission-gate";
import { useAuthedData } from "@/components/auth/use-authed-data";
import { ArrowRight, ArrowUpRight, ChevronRight, Plus } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { moduleIcons } from "@/components/layout/module-icons";
import { PageShell } from "@/components/layout/page-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { DifficultyLabel } from "@/components/soj/difficulty-composition";
import { StatusPill } from "@/components/soj/status-pill";
import { buttonVariants } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { DraftingArt } from "@/features/problems/authoring/drafting-art";
import { publicationStatusMessageKey } from "@/features/problems/authoring/publication-status";
import { createBrowserApiClient } from "@/lib/api/client";
import { type ManageModule, manageModulePermissions, visibleManageModules } from "../modules";
import styles from "./manage-overview.module.css";

export function ManageOverview() {
  const { can, user } = useAuth();
  const { t } = useI18n();
  const modules = visibleManageModules(can);
  const authoring = modules.find((item) => item.key === "authoring");
  const tasks = modules.filter((item) => item.key !== "authoring");
  return (
    <PageShell>
      <PageHeader
        title={t("manage.title")}
        className="mb-7"
        actions={
          can("problem.create") ? (
            <LocalizedLink href="/manage/problems/new" className={buttonVariants()}>
              <Plus size={17} />
              {t("authoring.newProblem")}
            </LocalizedLink>
          ) : undefined
        }
      />
      <PermissionGate anyOf={manageModulePermissions()}>
        <div className={styles.layout} key={user?.id} data-split={Boolean(authoring && tasks.length)}>
          {authoring && <ProblemQueue module={authoring} />}
          {tasks.length > 0 && (
            <div className="grid min-w-0 content-start gap-5">
              {tasks.map((item) =>
                item.key === "rejudge" ? (
                  <Batches key={item.key} module={item} />
                ) : (
                  <ProblemQueue key={item.key} module={item} />
                ),
              )}
            </div>
          )}
        </div>
      </PermissionGate>
    </PageShell>
  );
}

function ModuleHeading({ module, count }: { module: ManageModule; count?: number }) {
  const { t } = useI18n();
  const Icon = moduleIcons[module.key];
  return (
    <LocalizedLink href={module.path} className={styles.heading}>
      {module.key === "authoring" && <DraftingArt className={styles.art} />}
      <div>
        <h2>
          <Icon size={20} />
          {t(module.labelKey)}
          {count !== undefined && <span>{count}</span>}
          <ArrowUpRight size={16} />
        </h2>
        <p>{t(module.descriptionKey)}</p>
      </div>
    </LocalizedLink>
  );
}

function ProblemQueue({ module }: { module: ManageModule }) {
  const { t } = useI18n();
  const own = module.key === "authoring";
  const state = useAuthedData(() => {
    const { problems } = createBrowserApiClient();
    return own ? problems.listMine({ page: 1, pageSize: 6 }) : problems.reviewQueue();
  });
  const data = state.status === "ready" ? state.data : null;

  return (
    <Panel className={styles.module} variant="flush">
      <ModuleHeading module={module} count={data?.total} />
      {state.status === "loading" ? (
        <Skeleton className="mx-5 my-6 h-16" />
      ) : !data || !data.items.length ? (
        <p className={styles.message}>
          {t(!data ? "common.loadError" : own ? "authoring.noAuthoredProblems" : "review.queueEmpty")}
        </p>
      ) : (
        <ul>
          {data.items.slice(0, own ? 6 : 3).map((problem) => (
            <li key={problem.id}>
              <LocalizedLink
                href={own ? `/manage/problems/${problem.id}` : `/manage/reviews?problem=${problem.id}`}
                className={styles.row}
              >
                <span className="font-mono text-[13px] text-soj-faint">P{problem.id}</span>
                <strong>{problem.title}</strong>
                <DifficultyLabel difficulty={problem.difficulty} t={t} />
                {own && (
                  <StatusPill tone={problem.publicationStatus === "published" ? "success" : "accent"}>
                    {t(publicationStatusMessageKey(problem.publicationStatus))}
                  </StatusPill>
                )}
                <ChevronRight size={16} className="text-soj-muted" />
              </LocalizedLink>
            </li>
          ))}
        </ul>
      )}
      {own && (
        <LocalizedLink href={module.path} className={styles.all}>
          {t("authoring.ownedProblems")}
          <ArrowRight size={15} />
        </LocalizedLink>
      )}
    </Panel>
  );
}

function Batches({ module }: { module: ManageModule }) {
  const { t } = useI18n();
  const state = useAuthedData(() => createBrowserApiClient().rejudge.list());
  const data = state.status === "ready" ? state.data : null;
  return (
    <Panel className={styles.module} variant="flush">
      <ModuleHeading module={module} count={data?.total} />
      {state.status === "loading" ? (
        <Skeleton className="mx-5 my-6 h-12" />
      ) : !data || !data.items.length ? (
        <p className={styles.message}>{t(data ? "rejudge.batchesEmpty" : "common.loadError")}</p>
      ) : (
        <ul>
          {data.items.slice(0, 3).map((item) => (
            <li key={item.id} className={styles.row}>
              <span className="font-mono text-[13px] text-soj-faint">#{item.id}</span>
              <strong>{item.requestReason || "—"}</strong>
              <span className="font-mono text-[13px]">
                {item.completedCount}/{item.totalCount}
              </span>
              <StatusPill>{t(rejudgeStatusMessageKey(item.status))}</StatusPill>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
