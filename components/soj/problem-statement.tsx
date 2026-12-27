"use client";

import { useRef } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ArrowDownToLine, ChevronDown, FileText } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import type { ProblemDetail } from "@/lib/api/types";
import type { Translator } from "@/lib/i18n/translate";
import { MathText } from "@/components/soj/math-text";

export function ProblemStatement({
  problem,
  t,
  onUseExampleInput,
}: {
  problem: ProblemDetail;
  t: Translator;
  /** 把某条示例的输入填进右侧编辑器的「自定义输入」。未提供时只显示复制。 */
  onUseExampleInput?: (text: string) => void;
}) {
  const examples = useRef<HTMLElement>(null);
  const statement = useRef<HTMLElement>(null);
  return (
    <article
      ref={statement}
      tabIndex={0}
      aria-label={t("problem.statement")}
      className="soj-panel h-full min-w-0 overflow-y-auto wrap-anywhere focus-visible:-outline-offset-2"
    >
      <div className="sticky top-0 z-10 flex min-h-[53px] items-center justify-between gap-3 border-b border-soj-line bg-soj-bg-raised px-5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <FileText size={17} aria-hidden className="text-soj-accent" />
          {t("problem.statement")}
        </h2>
        {problem.samples.length > 0 && (
          <Button
            size="xs"
            type="button"
            variant="ghost"
            onClick={() => {
              const pane = statement.current;
              const target = examples.current;
              if (!pane || !target) return;
              pane.scrollTop += target.getBoundingClientRect().top - pane.getBoundingClientRect().top - 54;
              target.focus({ preventScroll: true });
            }}
          >
            {t("problems.examples")} · {problem.samples.length}
            <ChevronDown size={13} />
          </Button>
        )}
      </div>
      <section className="px-4 py-4 sm:px-6 sm:py-5">
        <MathText text={problem.content} className="max-w-[72ch] text-soj-text [&_h2]:mt-2 [&_h3]:mt-2" />
        {problem.source && (
          <p className="mt-4 break-words text-[13px] text-soj-muted">
            {t("authoring.source")} · {problem.source}
          </p>
        )}
      </section>
      {problem.samples.length > 0 && (
        <section ref={examples} tabIndex={-1} className="border-t border-soj-line px-4 py-4 outline-none sm:px-6 sm:py-5">
          <Tabs key={problem.id} defaultValue="0">
            {/* Keep arrow keys local to the examples inside the preview drawer. */}
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[15px] font-semibold">{t("problems.examples")}</h2>
              {problem.samples.length > 1 && (
                <TabsList
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft" || event.key === "ArrowRight") event.stopPropagation();
                  }}
                  aria-label={t("problems.examples")}
                  className="max-w-full gap-1 overflow-x-auto border-none bg-soj-surface p-1"
                >
                  {problem.samples.map((_, i) => (
                    <TabsTrigger
                      key={i}
                      value={String(i)}
                      aria-label={t("problems.example", { number: i + 1 })}
                      className="px-2.5 py-1 font-mono text-xs data-[state=active]:bg-soj-bg-raised data-[state=active]:shadow-xs"
                    >
                      {i + 1}
                    </TabsTrigger>
                  ))}
                </TabsList>
              )}
            </div>
            {problem.samples.map((example, index) => (
              <TabsContent key={index} value={String(index)} className="mt-3">
                <ExampleBlock example={example} index={index} t={t} onUseInput={onUseExampleInput} />
              </TabsContent>
            ))}
          </Tabs>
        </section>
      )}
    </article>
  );
}

function ExampleBlock({
  example,
  index,
  t,
  onUseInput,
}: {
  example: ProblemDetail["samples"][number];
  index: number;
  t: Translator;
  onUseInput?: (text: string) => void;
}) {
  return (
    <figure className="soj-well overflow-hidden">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-soj-line bg-soj-surface/40 px-3 py-1.5">
        <span className="text-[13px] font-medium text-soj-muted">{t("problems.example", { number: index + 1 })}</span>
        <span className="flex items-center gap-1">
          {onUseInput && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-soj-accent"
              onClick={() => onUseInput(example.input)}
            >
              <ArrowDownToLine aria-hidden size={15} />
              {t("problems.useAsInput")}
            </Button>
          )}
          <CopyButton label={t("problems.copyInput")} value={example.input} />
        </span>
      </figcaption>
      <div className="grid md:grid-cols-2">
        <div className="min-w-0 p-3 md:border-r md:border-soj-line">
          <p className="text-[13px] font-medium text-soj-muted">{t("problem.input")}</p>
          <pre className="mt-2 overflow-auto font-mono text-[13px] leading-6 text-soj-text">
            <code>{example.input}</code>
          </pre>
        </div>
        <div className="min-w-0 border-t border-soj-line p-3 md:border-t-0">
          <p className="text-[13px] font-medium text-soj-muted">{t("problem.output")}</p>
          <pre className="mt-2 overflow-auto font-mono text-[13px] leading-6 text-soj-text">
            <code>{example.output}</code>
          </pre>
        </div>
      </div>
      {example.explanation && (
        <MathText text={example.explanation} className="border-t border-soj-line p-3 text-sm text-soj-muted" />
      )}
    </figure>
  );
}
