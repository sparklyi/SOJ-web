"use client";

import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Send } from "@/components/icons";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { DifficultyLabel } from "@/components/soj/difficulty-composition";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProblemDetail, ProblemSummary } from "@/lib/api/types";
import { formatNumber } from "@/lib/ui/number";
import { problemHref, type ProblemFilter } from "@/lib/domain/problem";
import { getProblem } from "./api";
import styles from "./problem-preview.module.css";

// Keep the math renderer out of the initial list bundle.
const Statement = lazy(() =>
  import("@/components/soj/problem-statement").then((mod) => ({ default: mod.ProblemStatement })),
);

type PreviewProps = {
  problems: ProblemSummary[];
  filter: ProblemFilter;
  initialIndex: number;
  trigger: HTMLElement;
  onClose: () => void;
};

export function ProblemInspector({ problem, filter }: { problem: ProblemSummary; filter: ProblemFilter }) {
  const { t, locale } = useI18n();
  const [attempt, setAttempt] = useState(0);
  return (
    <>
      <header>
        <h2 aria-live="polite">{problem.title}</h2>
        <div className="mt-3 flex items-center gap-4 text-[13px] text-soj-muted">
          <DifficultyLabel difficulty={problem.difficulty} t={t} />
          <span className="inline-flex items-center gap-1.5">
            <Send size={14} />
            {t("problems.submissions")} {formatNumber(problem.submissionCount, { locale })}
          </span>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden">
        <Suspense fallback={<Loading />}>
          <PreviewContent key={attempt} id={problem.id} retry={() => setAttempt(attempt + 1)} />
        </Suspense>
      </div>
      <footer>
        <LocalizedLink className={buttonVariants({ className: "w-full" })} href={problemHref(filter, problem.id)}>
          {t("problems.solve")} <ArrowRight size={16} />
        </LocalizedLink>
      </footer>
    </>
  );
}

export function ProblemPreview({ problems, initialIndex, filter, trigger, onClose }: PreviewProps) {
  const { t } = useI18n();
  const [index, setIndex] = useState(initialIndex);
  const [attempt, setAttempt] = useState(0);
  const current = problems[index];
  const previous = () => setIndex((value) => Math.max(0, value - 1));
  const next = () => setIndex((value) => Math.min(problems.length - 1, value + 1));
  if (!current) return null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={styles.drawer}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (event.target instanceof HTMLElement) event.target.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          trigger.focus({ preventScroll: true });
        }}
        onKeyDown={(event) => {
          if (
            event.defaultPrevented ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.nativeEvent.isComposing
          )
            return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            if (event.key === "ArrowLeft") previous();
            else next();
          }
        }}
      >
        <header className="shrink-0 border-b border-soj-line px-6 pt-5 pr-14 pb-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm text-soj-muted">#{current.id}</span>
            <DifficultyLabel difficulty={current.difficulty} t={t} />
          </div>
          <DialogTitle className="mt-2 text-2xl leading-tight wrap-anywhere" aria-live="polite">
            {current.title}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("problems.browseHint")}</DialogDescription>
        </header>
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<Loading />}>
            <PreviewContent key={`${current.id}-${attempt}`} id={current.id} retry={() => setAttempt(attempt + 1)} />
          </Suspense>
        </div>
        <footer className="flex shrink-0 items-center gap-2 border-t border-soj-line px-5 py-4">
          <Button
            type="button"
            variant="outline"
            iconOnly
            aria-label={t("problems.previous")}
            disabled={index === 0}
            onClick={previous}
          >
            <ChevronLeft size={17} />
          </Button>
          <span className="min-w-[7ch] text-center font-mono text-[13px] text-soj-muted">
            {index + 1} / {problems.length}
          </span>
          <Button
            type="button"
            variant="outline"
            iconOnly
            aria-label={t("problems.next")}
            disabled={index === problems.length - 1}
            onClick={next}
          >
            <ChevronRight size={17} />
          </Button>
          <span className="ml-2 hidden text-xs text-soj-muted sm:inline">{t("problems.browseHint")}</span>
          <LocalizedLink
            href={problemHref(filter, current.id)}
            className={buttonVariants({ className: "ml-auto" })}
            onNavigate={onClose}
          >
            {t("problems.solve")}
            <ArrowRight size={16} />
          </LocalizedLink>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

function PreviewContent({ id, retry }: { id: number; retry: () => void }) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<ProblemDetail | null>();
  useEffect(() => {
    let live = true;
    getProblem(id).then(
      (value) => {
        if (live) setDetail(value);
      },
      () => {
        if (live) setDetail(null);
      },
    );
    return () => {
      live = false;
    };
  }, [id]);

  if (detail === undefined) return <Loading />;
  if (!detail)
    return (
      <div role="alert" className="grid h-full place-content-center justify-items-center gap-4 text-sm text-soj-muted">
        {t("problems.previewUnavailable")}
        <Button type="button" variant="outline" onClick={retry}>
          {t("problems.retry")}
        </Button>
      </div>
    );
  return <Statement problem={detail} t={t} />;
}

function Loading() {
  const { t } = useI18n();
  return (
    <div role="status" className="grid gap-4 p-6">
      <span className="sr-only">{t("common.loading")}</span>
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-24" />
      <Skeleton className="h-40" />
    </div>
  );
}
