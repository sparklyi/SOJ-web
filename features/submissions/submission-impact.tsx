import { MetricFeed, type MetricFeedItem } from "@/components/soj/metric-feed";
import { useI18n } from "@/components/providers/i18n-provider";
import type { SubmissionSummary } from "@/lib/api/types";
import type { SubmissionTone } from "@/lib/domain/submission";
import type { Translator } from "@/lib/i18n/translate";

type SubmissionWithState = SubmissionSummary & {
  displayState: {
    tone: SubmissionTone;
    terminal: boolean;
  };
};

function buildImpactItems(submission: SubmissionWithState, t: Translator): MetricFeedItem[] {
  const verdict = submission.result?.status ?? submission.status;
  const pending =
    !submission.displayState.terminal || verdict === "frozen" || verdict === "system_error" || verdict === "canceled";
  const solved = verdict === "accepted";
  const state = solved
    ? t("submissions.impact.solved")
    : !submission.result && pending
      ? t("submissions.impact.notFinal")
      : t("submissions.impact.notSolved");
  return [
    {
      id: "contest",
      label: t("submissions.page.contest"),
      value: submission.contestTitle ?? `${t("submissions.page.contest")} #${submission.contestId}`,
      tone: "accent",
    },
    { id: "state", label: t("submissions.impact.acceptedState"), value: state, tone: solved ? "success" : "neutral" },
  ];
}

export function SubmissionImpact({ submission }: { submission: SubmissionWithState }) {
  const { t } = useI18n();

  return (
    <section aria-label={t("submissions.impact.ariaLabel")} className="soj-panel grid grid-cols-1 gap-3 p-6">
      <div>
        <h2 className="text-lg font-semibold">{t("submissions.impact.title")}</h2>
      </div>
      <MetricFeed className="border-0 shadow-none" items={buildImpactItems(submission, t)} />
    </section>
  );
}
