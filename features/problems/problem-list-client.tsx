"use client";

import { CollectionTitle, ViewSwitch } from "@/components/soj/collection";
import NumberFlow from "@number-flow/react";
import { Eye, EyeOff, Layers, Shuffle } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import type { PageResult, ProblemSummary } from "@/lib/api/types";
import { problemHref, type ProblemFilter } from "@/lib/domain/problem";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/providers/i18n-provider";
import { usePageCommand } from "@/components/providers/page-commands";
import { listProblems } from "./api";
import { ProblemFilterBar } from "./problem-filter-bar";
import { ProblemList } from "./problem-list";
import { ProblemPagination } from "./problem-pagination";

const tagsPreference = "soj.problems.tags";

function getTagPreference() {
  try {
    return localStorage.getItem(tagsPreference) !== "hidden";
  } catch {
    return true;
  }
}

function watchTags(callback: () => void) {
  window.addEventListener("soj:tags", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("soj:tags", callback);
    window.removeEventListener("storage", callback);
  };
}

export function ProblemListClient({
  initialProblems,
  filter,
}: {
  initialProblems: PageResult<ProblemSummary>;
  filter: ProblemFilter;
}) {
  const { localize, locale, t } = useI18n();
  const router = useRouter();
  const [split, setSplit] = useState(true);
  const stored = useSyncExternalStore(watchTags, getTagPreference, () => true);
  const [temporary, setTemporary] = useState<boolean>();
  const showTags = temporary ?? stored;
  function toggleTags() {
    try {
      localStorage.setItem(tagsPreference, showTags ? "hidden" : "visible");
      window.dispatchEvent(new Event("soj:tags"));
    } catch {
      setTemporary(!showTags);
    }
  }
  const [picking, startPicking] = useTransition();
  const { items, total } = initialProblems;
  const { page = 1, pageSize = 20 } = filter;
  const tags = Array.from(new Map(items.flatMap((problem) => problem.tags.map((tag) => [tag.id, tag]))).values()).sort(
    (a, b) => a.name.localeCompare(b.name, locale),
  );

  function pickProblem() {
    // A random position in the full filtered set, including pages we haven't loaded.
    const index = Math.floor(Math.random() * total);
    const visible = items[index - (page - 1) * pageSize];
    startPicking(async () => {
      try {
        const problem = visible ?? (await listProblems({ ...filter, page: index + 1, pageSize: 1 })).items[0];
        if (problem) router.push(localize(problemHref(filter, problem.id)));
        else toast.error(t("problems.noMatching"));
      } catch {
        toast.error(t("problems.loadError"));
      }
    });
  }

  const tagAction = showTags ? "problems.hideTags" : "problems.showTags";
  usePageCommand(tagAction, toggleTags);
  usePageCommand("problems.random", total && !picking ? pickProblem : null);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-5">
      <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
        <CollectionTitle icon={Layers} count={<NumberFlow value={total} locales={locale} />}>
          {t("problems.pageTitle")}
        </CollectionTitle>
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <ViewSwitch split={split} onChange={setSplit} />
          <Button variant="ghost" type="button" onClick={toggleTags} title={t(tagAction)} className="max-sm:size-10 max-sm:p-0">
            {showTags ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
            <span className="max-sm:sr-only">{t(tagAction)}</span>
          </Button>
          <Button type="button" onClick={pickProblem} disabled={total === 0} loading={picking} title={t("problems.random")} className="max-sm:size-10 max-sm:p-0">
            {!picking && <Shuffle size={16} aria-hidden />}
            <span className="max-sm:sr-only">{t("problems.random")}</span>
          </Button>
        </div>
      </header>
      <ProblemFilterBar
        key={JSON.stringify([filter.query, filter.tagId])}
        query={filter.query}
        difficulty={filter.difficulty}
        tagId={filter.tagId}
        tags={tags}
      />
      <ProblemList
        problems={items}
        showTags={showTags}
        filter={filter}
        split={split}
        footer={<ProblemPagination page={page} pageSize={pageSize} total={total} />}
      />
    </div>
  );
}
