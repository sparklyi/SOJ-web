"use client";

import { ArrowRight, CircleCheck, CircleDashed, FileText, ListChecks, Send } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/soj/status-pill";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import type { AuthoringStepKey, ProblemAuthoringState } from "@/lib/api/types";
import { canSubmitProblemReview, publicationStatusMessageKey } from "../publication-status";
import { StatementContent } from "./statement-preview";

type ReviewStepProps = {
  state: ProblemAuthoringState;
  busy: boolean;
  onSubmit: () => void;
  onSelect?: (step: AuthoringStepKey) => void;
};

export function ReviewStep({ state, busy, onSubmit, onSelect }: ReviewStepProps) {
  const { t } = useI18n();
  const { user, can } = useAuth();
  const { problem, statement, testcaseSet, blockers } = state;
  const status = problem.publicationStatus;
  const published = status === "published";
  const reviewPending = status === "in_review";
  const permitted = can("problem.manage_all") || (user?.id === problem.ownerUserId && can("problem.submit_review"));
  const canSubmit = permitted && canSubmitProblemReview(status, state.publishable);
  const rows = [
    { step: "statement", label: t("authoring.step.statement"), value: statement?.content.trim() && t("authoring.stepDone") },
    {
      step: "testcase",
      label: t("authoring.step.testcase"),
      value: testcaseSet && `#${testcaseSet.id} · ${testcaseSet.sizeBytes} B`,
    },
    {
      step: "testcase",
      label: t("authoring.cases"),
      value: testcaseSet?.caseCount ? String(testcaseSet.caseCount) : "",
    },
  ] as const;

  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(325px,1fr)]">
      <section className="soj-panel grid min-w-0 gap-5 p-6">
        <h2 className="flex items-center gap-2 border-b border-soj-line pb-4 text-lg font-semibold">
          <FileText size={18} className="text-soj-accent" />
          {t("authoring.studio.reviewCopy")}
        </h2>
        {statement ? (
          <StatementContent value={statement} />
        ) : (
          <p className="text-sm text-soj-muted">{t("authoring.studio.emptyStatement")}</p>
        )}
      </section>
      <section
        className="soj-panel grid content-start gap-5 p-6 lg:sticky! lg:top-24"
        aria-label={t("authoring.review.heading")}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <ListChecks size={19} className="text-soj-accent" />
            {t("authoring.studio.publish")}
          </h2>
          <StatusPill tone={published ? "success" : reviewPending || canSubmit ? "accent" : "warning"}>
            {t(publicationStatusMessageKey(status))}
          </StatusPill>
        </div>
        <dl className="grid border-t border-soj-line" aria-label={t("authoring.review.summary")}>
          {rows.map(({ step, label, value }) => (
            <div
              key={label}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-soj-line py-4 text-sm"
            >
              <dt className="flex items-center gap-2">
                {value ? (
                  <CircleCheck size={16} className="text-soj-success" />
                ) : (
                  <CircleDashed size={16} className="text-soj-warning" />
                )}
                {label}
              </dt>
              <dd>
                {onSelect ? (
                  <button
                    type="button"
                    className="flex items-center gap-2 text-soj-muted hover:text-soj-accent"
                    onClick={() => onSelect(step)}
                  >
                    {value || t("authoring.studio.goFix")}
                    <ArrowRight size={14} />
                  </button>
                ) : (
                  value || "—"
                )}
              </dd>
            </div>
          ))}
        </dl>
        {blockers.length > 0 ? (
          <ul className="grid gap-2" aria-label={t("authoring.publishBlockers")}>
            {blockers.map(({ code, message, step }) => (
              <li
                key={code}
                className="grid gap-2 rounded-soj-md border border-soj-warning/35 bg-soj-warning/8 px-3 py-3 text-sm text-soj-warning"
              >
                {message}
                {onSelect && step && (step === "statement" || step === "testcase") && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 justify-self-start font-medium underline"
                    onClick={() => onSelect(step)}
                  >
                    {t(`authoring.step.${step}`)}
                    <ArrowRight size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          !published &&
          !reviewPending &&
          state.publishable && <p className="text-sm leading-6 text-soj-muted">{t("authoring.ready")}</p>
        )}
        {!permitted && !reviewPending && !published && (
          <p className="text-sm text-soj-warning">{t("authoring.review.permissionRequired")}</p>
        )}
        <Button type="button" loading={busy} onClick={onSubmit} disabled={!canSubmit}>
          {!busy && <Send size={16} />}
          {t(reviewPending ? "authoring.reviewInProgress" : published ? "authoring.published" : "authoring.submitReview")}
        </Button>
      </section>
    </div>
  );
}
