"use client";

import { useState, type ReactNode } from "react";
import { SearchX } from "@/components/icons";
import { useSearchParams } from "next/navigation";
import type { ProblemSummary } from "@/lib/api/types";
import { EmptyState } from "@/components/ui/empty-state";
import { useI18n } from "@/components/providers/i18n-provider";
import { Table, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { problemHref, type ProblemFilter } from "@/lib/domain/problem";
import { Collection } from "@/components/soj/collection";
import { ProblemInspector, ProblemPreview } from "./problem-preview";
import { ProblemRow } from "./problem-row";

export function ProblemList({
  problems,
  showTags,
  filter,
  split,
  footer,
}: {
  split: boolean;
  footer: ReactNode;
  problems: ProblemSummary[];
  showTags: boolean;
  filter: ProblemFilter;
}) {
  const [preview, setPreview] = useState<{ index: number; trigger: HTMLElement }>();
  const { t, locale } = useI18n();
  const params = useSearchParams();
  function tagHref(id: number) {
    const next = new URLSearchParams(params.toString());
    next.delete("page");
    if (next.get("tag_id") === String(id)) next.delete("tag_id");
    else next.set("tag_id", String(id));
    return next.size ? `/problems?${next}` : "/problems";
  }

  if (problems.length === 0) {
    return <EmptyState icon={SearchX} title={t("problems.noMatching")} description={t("problems.noMatchingDescription")} />;
  }

  return (
    <>
      <Collection
        items={problems}
        split={split}
        label={t("browse.panel")}
        footer={footer}
        preview={(problem) => <ProblemInspector problem={problem} filter={filter} />}
      >
        {(selected, select) => (
          <Table data-problems aria-label={t("problems.pageTitle")} className="table-fixed">
            <TableHead sticky>
              <TableRow>
                <TableHeaderCell className="pl-6">{t("problems.table.problem")}</TableHeaderCell>
                {showTags && <TableHeaderCell className="w-[24%]">{t("problems.table.tags")}</TableHeaderCell>}
                <TableHeaderCell className="w-[14%]">{t("problems.table.difficulty")}</TableHeaderCell>
                <TableHeaderCell className="w-[24%] text-right">
                  <span data-rate>{t("problems.table.acceptance")}</span>
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <tbody>
              {problems.map((problem, index) => (
                <ProblemRow
                  key={problem.id}
                  href={problemHref(filter, problem.id)}
                  selected={selected}
                  select={select}
                  problem={problem}
                  t={t}
                  locale={locale}
                  tagHref={showTags ? tagHref : undefined}
                  onPreview={(trigger) => setPreview({ index, trigger })}
                />
              ))}
            </tbody>
          </Table>
        )}
      </Collection>
      {preview && (
        <ProblemPreview
          problems={problems}
          filter={filter}
          initialIndex={preview.index}
          trigger={preview.trigger}
          onClose={() => setPreview(undefined)}
        />
      )}
    </>
  );
}
