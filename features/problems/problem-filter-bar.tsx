"use client";

import { type FormEvent, useCallback, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "@/components/icons";
import type { ProblemDifficulty, ProblemTag } from "@/lib/api/types";
import { DifficultyScale, difficultyOrder } from "@/components/soj/difficulty-composition";
import { problemDifficultyLabelKey } from "@/lib/domain/problem";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { ProblemTagField, resolveTagId } from "./problem-tag-field";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/ui/cn";

type ProblemFilterBarProps = {
  query?: string;
  difficulty?: ProblemDifficulty;
  tagId?: number;
  tags: ProblemTag[];
};

/** The suggestions come from the visible page. Any tag can be submitted to the server. */
export function ProblemFilterBar({ query = "", difficulty, tagId, tags }: ProblemFilterBarProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState(query);
  const selectedTag = tags.find((tag) => tag.id === tagId);
  const [tagSearch, setTagSearch] = useState(selectedTag?.name ?? tagId?.toString() ?? "");
  const [invalidTag, setInvalidTag] = useState(false);
  const [isPending, startTransition] = useTransition();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasFilters = Boolean(query || difficulty || tagId);

  // A user can type into the server-rendered fields before hydration attaches
  // their change handlers. Adopt those edits before the first client update.
  const readInitialValues = useCallback((form: HTMLFormElement | null) => {
    if (!form) return;
    const fields = new FormData(form);
    setSearch(String(fields.get("query") ?? ""));
    setTagSearch(String(fields.get("tag_id") ?? ""));
  }, [setSearch, setTagSearch]);

  function applyFilters(patch: Record<string, string>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value.trim() === "") next.delete(key);
      else next.set(key, value.trim());
      if (key === "q") next.delete("query");
    }
    next.delete("page");
    startTransition(() => {
      router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    });
  }

  function applySearch(patch: Record<string, string> = {}) {
    const id = selectedTag?.name === tagSearch ? selectedTag.id : resolveTagId(tagSearch, tags);
    if (tagSearch.trim() && !id) {
      setInvalidTag(true);
      return;
    }
    setInvalidTag(false);
    applyFilters({ q: search, tag_id: id?.toString() ?? "", ...patch });
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applySearch();
  }

  function resetFilters() {
    setInvalidTag(false);
    setSearch("");
    setTagSearch("");
    applyFilters({ q: "", difficulty: "", tag_id: "" });
  }

  return (
    <form
      ref={readInitialValues}
      className="flex flex-wrap items-center gap-2 sm:gap-3"
      role="search"
      onSubmit={submitSearch}
      aria-busy={isPending}
      aria-label={t("problems.findNext")}
    >
      <SearchField
        wrapperClassName="min-w-48 flex-1 max-sm:basis-full"
        id="problem-search"
        name="query"
        label={t("problems.search")}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t("problems.searchPlaceholder")}
      />
      <div
        className="flex flex-wrap items-center gap-1 rounded-soj-md bg-soj-surface p-1 max-sm:w-full max-sm:justify-between"
        role="group"
        aria-label={t("problems.difficulty")}
      >
        {[undefined, ...difficultyOrder].map((value) => (
          <Button
            key={value ?? "all"}
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={value === difficulty}
            className={cn(
              "gap-2 rounded-soj-sm px-2.5 font-medium max-sm:h-9 max-sm:flex-1 max-sm:gap-1 max-sm:px-1",
              value === difficulty &&
                "border-soj-line bg-soj-bg-raised text-soj-accent shadow-xs hover:bg-soj-bg-raised hover:text-soj-accent",
            )}
            onClick={() => applySearch({ difficulty: difficulty === value ? "" : (value ?? "") })}
          >
            {value && <span className="max-[400px]:hidden"><DifficultyScale difficulty={value} /></span>}
            {value ? t(problemDifficultyLabelKey[value]) : t("problems.allDifficulties")}
          </Button>
        ))}
      </div>
      <ProblemTagField
        tags={tags}
        selected={tagId}
        value={tagSearch}
        error={invalidTag}
        onChange={(value) => {
          setInvalidTag(false);
          setTagSearch(value);
        }}
        onSelect={(tag) => {
          setInvalidTag(false);
          setTagSearch(tag?.name ?? "");
          applyFilters({ q: search, tag_id: tag?.id.toString() ?? "" });
        }}
      />
      <Button type="submit" variant="outline" className="bg-soj-bg-raised max-sm:px-3" loading={isPending}>
        {!isPending && <SlidersHorizontal size={16} aria-hidden />}
        {t("problems.applyFilters")}
      </Button>
      {hasFilters && (
        <Button type="button" variant="ghost" size="sm" onClick={resetFilters} className="max-sm:size-10 max-sm:p-0">
          <X size={15} aria-hidden />
          <span className="max-sm:sr-only">{t("problems.reset")}</span>
        </Button>
      )}
      {invalidTag && (
        <p className="w-full text-right text-sm text-soj-danger" id="problem-tag-error" role="alert">
          {t("problems.tagInvalid")}
        </p>
      )}
    </form>
  );
}
