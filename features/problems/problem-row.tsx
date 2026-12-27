import { Button } from "@/components/ui/button";
import { InspectRow } from "@/components/soj/collection";
import { Maximize } from "@/components/icons";
import type { ProblemSummary } from "@/lib/api/types";
import { getAcceptanceRate } from "@/lib/domain/problem";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { AcceptanceMeter } from "@/components/soj/acceptance-meter";
import { DifficultyLabel } from "@/components/soj/difficulty-composition";
import { TableCell, TableRow } from "@/components/ui/table";
import type { Translator } from "@/lib/i18n/translate";

type RowProps = {
  selected?: number;
  select: (id: number) => void;
  problem: ProblemSummary;
  href: string;
  onPreview: (trigger: HTMLElement) => void;
  t: Translator;
  locale: string;
  tagHref?: (id: number) => string;
};

export function ProblemRow({ problem, href, t, locale, tagHref, onPreview, selected, select }: RowProps) {
  return (
    <TableRow data-current={selected === problem.id} className="group relative h-[56px] focus-within:bg-soj-accent/4">
      <TableCell className="pl-6">
        <div className="flex min-w-0 items-center gap-2">
          {selected !== undefined && <InspectRow id={problem.id} selected={selected === problem.id} onSelect={select} />}
          <LocalizedLink
            href={href}
            aria-keyshortcuts="Space"
            onKeyDown={(event) => {
              if (event.key === " " && !event.repeat && !event.nativeEvent.isComposing) {
                event.preventDefault();
                onPreview(event.currentTarget);
              }
            }}
            className="flex min-w-0 items-baseline gap-2.5 text-[15px] font-semibold transition-colors hover:text-soj-accent focus-visible:text-soj-accent"
          >
            <span className="min-w-7 shrink-0 font-mono text-[13px] font-normal text-soj-faint">#{problem.id}</span>
            <span className="truncate" title={problem.title}>
              {problem.title}
            </span>
          </LocalizedLink>
        </div>
      </TableCell>
      {tagHref && (
        <TableCell>
          <div className="flex flex-wrap items-center gap-1.5">
            {problem.tags.map((tag) => (
              <LocalizedLink
                key={tag.id}
                href={tagHref(tag.id)}
                scroll={false}
                prefetch={false}
                className="relative max-w-full truncate rounded-soj-sm bg-soj-surface px-2.5 py-1 text-[13px] leading-4 text-soj-muted hover:bg-soj-accent/10 hover:text-soj-accent"
              >
                {tag.name}
              </LocalizedLink>
            ))}
          </div>
        </TableCell>
      )}
      <TableCell>
        <DifficultyLabel difficulty={problem.difficulty} t={t} />
      </TableCell>
      <TableCell className="pr-5">
        <div className="flex items-center justify-end gap-1.5">
          <AcceptanceMeter value={getAcceptanceRate(problem)} locale={locale} />
          <Button
            type="button"
            variant="ghost"
            iconOnly
            size="sm"
            className="relative text-soj-faint opacity-70 group-hover:text-soj-accent group-hover:opacity-100 focus-visible:opacity-100"
            aria-label={t("problems.preview", { title: problem.title })}
            title={t("problems.preview", { title: problem.title }) + " · Space"}
            aria-haspopup="dialog"
            onClick={(event) => onPreview(event.currentTarget)}
          >
            <Maximize size={15} />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
