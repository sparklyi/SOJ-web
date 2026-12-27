import { ArrowRight, Layers } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { Panel } from "@/components/ui/panel";
import type { ContestSummary } from "@/lib/api/types";
import type { Translator } from "@/lib/i18n/translate";

export function ContestProblemTable({ contest, t }: { contest: ContestSummary & { canSubmit: boolean }; t: Translator }) {
  return (
    <Panel aria-labelledby="contest-problems-heading" variant="flush">
      <header className="flex flex-wrap items-center gap-2 border-b border-soj-line p-4 sm:gap-3 sm:px-6 sm:py-5">
        <Layers size={20} className="text-soj-accent" aria-hidden />
        <h2 id="contest-problems-heading" className="text-lg font-semibold">
          {t("contests.problem.title")}
        </h2>
        <span className="font-mono text-sm text-soj-muted">{contest.problems.length}</span>
        {contest.canSubmit && contest.problems.length > 0 && (
          <LocalizedLink
            href={`/contests/${contest.id}/problems/${contest.problems[0].problemId}`}
            className="ml-auto inline-flex items-center gap-2 text-sm font-medium text-soj-accent hover:underline"
          >
            {t("contests.action.firstProblem")}
            <ArrowRight size={15} aria-hidden />
          </LocalizedLink>
        )}
      </header>
      {contest.problems.length ? (
        <ul className="divide-y divide-soj-line">
          {contest.problems.map(({ problemId, title, label }) => (
            <li
              key={problemId}
              className="group relative flex min-w-0 items-center gap-3 p-4 sm:gap-5 sm:px-6 transition-colors has-[a]:hover:bg-soj-accent/4"
            >
              <span className="grid h-9 min-w-9 place-items-center rounded-soj-md bg-soj-accent/8 px-2 font-mono font-semibold text-soj-accent">
                {label}
              </span>
              <h3 className="min-w-0 wrap-anywhere text-base font-semibold group-has-[a]:group-hover:text-soj-accent">
                {title}
              </h3>
              {contest.canSubmit ? (
                <LocalizedLink
                  href={`/contests/${contest.id}/problems/${problemId}`}
                  className="ml-auto flex shrink-0 items-center gap-2 text-sm font-medium text-soj-muted after:absolute after:inset-0 group-hover:text-soj-accent"
                  aria-label={`${t("contests.action.openProblem")} ${label}`}
                >
                  <span className="max-sm:sr-only">{t("contests.action.openProblem")}</span>
                  <ArrowRight aria-hidden size={15} />
                </LocalizedLink>
              ) : (
                <span className="ml-auto text-sm text-soj-muted">{t("contests.state.closed")}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-10 text-center text-sm text-soj-muted">{t("contests.problem.empty")}</p>
      )}
    </Panel>
  );
}
