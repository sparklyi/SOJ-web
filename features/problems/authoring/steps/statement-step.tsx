"use client";

import { FormEvent, useDeferredValue, useEffect, useState } from "react";
import { ShortcutModifier } from "@/components/ui/shortcut-modifier";
import { FilterStrip } from "@/components/ui/filter-strip";
import { MarkdownInput } from "./markdown-input";
import styles from "./editor.module.css";
import { ArrowUp, Check, Columns, Copy, Eye, FileText, Plus, SquarePen, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/components/providers/i18n-provider";
import type { AuthoringStatement, ProblemStatementInput } from "@/lib/api/types";
import { StatementPreview } from "./statement-preview";

type SampleDraft = { input: string; output: string; explanation: string };

type StatementStepProps = {
  statement?: AuthoringStatement;
  onDirtyChange?: (value: boolean) => void;
  busy: boolean;
  onSave: (input: ProblemStatementInput) => Promise<void> | void;
};

/** ② 题面：标题来自 problem.title，界面不再单独编辑。 */
export function StatementStep({ statement, busy, onSave, onDirtyChange }: StatementStepProps) {
  const { t } = useI18n();
  const [form, setForm] = useState(() => statementForm(statement));
  const preview = useDeferredValue(form);
  const [layout, setLayout] = useState<"write" | "both" | "read">("both");
  const [error, setError] = useState("");
  const payload = statementPayload(form);
  const dirty = JSON.stringify(payload) !== JSON.stringify(statementPayload(statementForm(statement)));
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (payload.samples.some((sample) => !sample.input.trim() || !sample.output.trim())) {
      if (layout === "read") setLayout("both");
      setError(t("authoring.sampleIncomplete"));
      return;
    }
    setError("");
    void onSave(payload);
  }

  function updateSample(index: number, patch: Partial<SampleDraft>) {
    setError("");
    setForm((current) => ({
      ...current,
      samples: current.samples.map((sample, i) => (i === index ? { ...sample, ...patch } : sample)),
    }));
  }

  return (
    <form
      className={styles.workspace}
      data-layout={layout}
      onSubmit={submit}
      onKeyDown={(event) => {
        if (!(event.ctrlKey || event.metaKey) || event.nativeEvent.isComposing || event.key.toLowerCase() !== "s") return;
        event.preventDefault();
        if (!busy && !event.repeat) event.currentTarget.requestSubmit();
      }}
    >
      <header className={styles.top}>
        <h2>
          <FileText size={18} />
          {t("authoring.statement.heading")}
        </h2>
        <FilterStrip
          label={t("authoring.studio.layout")}
          value={layout}
          options={["write", "both", "read"] as const}
          onChange={setLayout}
        >
          {(mode) => (
            <>
              {mode === "write" ? <SquarePen size={15} /> : mode === "read" ? <Eye size={15} /> : <Columns size={15} />}
              {t(`authoring.studio.${mode}`)}
            </>
          )}
        </FilterStrip>
      </header>
      <div className={styles.panes}>
        <div className={styles.source} hidden={layout === "read"}>
          <MarkdownInput value={form.content} onChange={(content) => setForm((current) => ({ ...current, content }))} />
          <section id="statement-samples" className="grid gap-3 scroll-mt-24" aria-label={t("authoring.samples")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-soj-text">{t("authoring.samples")}</h3>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setForm((current) => ({ ...current, samples: [...current.samples, emptySample()] }))}
              >
                <Plus aria-hidden className="h-3.5 w-3.5" />
                {t("authoring.addSample")}
              </Button>
            </div>
            <p className="text-xs text-soj-muted">{t("authoring.samplesHint")}</p>
            {form.samples.length === 0 ? <p className="text-sm text-soj-muted">{t("authoring.noSamples")}</p> : null}
            {form.samples.map((sample, index) => (
              <div key={index} className={styles.sample}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs uppercase text-soj-muted">
                    {t("authoring.sample", { index: index + 1 })}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    iconOnly
                    variant="ghost"
                    className="ml-auto"
                    aria-label={t("authoring.studio.copy")}
                    title={t("authoring.studio.copy")}
                    onClick={() => {
                      setForm((current) => ({
                        ...current,
                        samples: [
                          ...current.samples.slice(0, index + 1),
                          { ...sample },
                          ...current.samples.slice(index + 1),
                        ],
                      }));
                    }}
                  >
                    <Copy size={15} />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    iconOnly
                    variant="ghost"
                    title={t("authoring.removeSample")}
                    aria-label={t("authoring.removeSample")}
                    onClick={() => {
                      setError("");
                      setForm((current) => ({ ...current, samples: current.samples.filter((_, i) => i !== index) }));
                    }}
                  >
                    <Trash2 aria-hidden className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <Textarea
                    id={`statement-sample-${index}-input`}
                    label={t("authoring.sampleInputIndexed", { index: index + 1 })}
                    value={sample.input}
                    onChange={(event) => updateSample(index, { input: event.target.value })}
                  />
                  <Textarea
                    id={`statement-sample-${index}-output`}
                    label={t("authoring.sampleOutputIndexed", { index: index + 1 })}
                    value={sample.output}
                    onChange={(event) => updateSample(index, { output: event.target.value })}
                  />
                </div>
                <Input
                  id={`statement-sample-${index}-explanation`}
                  label={t("authoring.sampleExplanationIndexed", { index: index + 1 })}
                  value={sample.explanation}
                  onChange={(event) => updateSample(index, { explanation: event.target.value })}
                />
              </div>
            ))}
          </section>

          <Input
            id="statement-source"
            maxLength={255}
            label={t("authoring.source")}
            value={form.source}
            onChange={(event) => setForm((current) => ({ ...current, source: event.target.value }))}
          />
        </div>
        {layout !== "write" && <StatementPreview value={preview} pending={preview !== form} />}
      </div>
      <footer className={styles.save}>
        {error ? (
          <p className="text-sm text-soj-danger" role="alert">
            {error}
          </p>
        ) : dirty ? (
          <span className={styles.unsaved}>{t("authoring.unsaved")}</span>
        ) : statement ? (
          <span className="inline-flex items-center gap-2 text-[13px] text-soj-success">
            <Check size={15} />
            {t("authoring.studio.saved")}
          </span>
        ) : null}
        {layout !== "read" && (
          <div className={styles.jump}>
            <button
              type="button"
              title={t("authoring.studio.top")}
              aria-label={t("authoring.studio.top")}
              onClick={() => document.getElementById("statement-content")?.focus()}
            >
              <ArrowUp size={15} />
            </button>
            <button
              type="button"
              title={t("authoring.studio.jump")}
              onClick={() => document.getElementById("statement-samples")?.scrollIntoView({ block: "start" })}
            >
              {t("authoring.samples")} · {form.samples.length}
            </button>
          </div>
        )}
        <div className="ml-auto inline-flex items-center gap-3">
          <kbd className="font-mono text-xs text-soj-muted">
            <ShortcutModifier /> + S
          </kbd>
          <Button type="submit" aria-keyshortcuts="Control+s Meta+s" loading={busy}>
            {t("authoring.saveStatement")}
          </Button>
        </div>
      </footer>
    </form>
  );
}

function emptySample(): SampleDraft {
  return { input: "", output: "", explanation: "" };
}

function statementForm(statement?: AuthoringStatement) {
  return {
    content: statement?.content ?? "",
    samples: statement
      ? statement.samples.map((sample) => ({
          input: sample.input,
          output: sample.output,
          explanation: sample.explanation ?? "",
        }))
      : [emptySample()],
    source: statement?.source ?? "",
  };
}

// Compare exactly what can be saved. A blank sample is an editing affordance.
function statementPayload(form: ReturnType<typeof statementForm>): ProblemStatementInput {
  return {
    content: form.content,
    source: form.source.trim(),
    samples: form.samples
      .filter((sample) => sample.input.trim() || sample.output.trim() || sample.explanation.trim())
      .map(({ input, output, explanation }) => ({
        input,
        output,
        ...(explanation.trim() ? { explanation } : {}),
      })),
  };
}
