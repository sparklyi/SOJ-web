import styles from "./editor.module.css";
import { Eye, LoaderCircle } from "@/components/icons";
import { memo } from "react";
import { MathText } from "@/components/soj/math-text";
import { useI18n } from "@/components/providers/i18n-provider";
import type { ProblemStatementInput } from "@/lib/api/types";

/** Local draft preview: sample input/output stay literal; prose shares the reader's renderer. */
export const StatementPreview = memo(function StatementPreview({
  value,
  pending,
}: {
  value: ProblemStatementInput;
  pending: boolean;
}) {
  const { t } = useI18n();

  return (
    <aside className={styles.preview} aria-label={t("authoring.preview")} aria-busy={pending} tabIndex={0}>
      <header>
        <h2 className="flex items-center gap-2 text-sm font-semibold text-soj-text">
          {pending ? (
            <LoaderCircle size={19} className="animate-spin text-soj-accent" />
          ) : (
            <Eye size={19} className="text-soj-accent" />
          )}
          {t("authoring.preview")}
        </h2>
        <p className="text-xs text-soj-muted">{t("authoring.previewHint")}</p>
      </header>
      <div className={styles.rendered}>
        <StatementContent value={value} />
      </div>
    </aside>
  );
});

export function StatementContent({ value }: { value: ProblemStatementInput }) {
  const { t } = useI18n();
  return (
    <>
      <PreviewText title={t("authoring.content")} text={value.content} />
      {value.samples.length > 0 ? (
        <section className="grid min-w-0 gap-4 border-t border-soj-line/55 pt-4" aria-label={t("authoring.samples")}>
          <h3 className="text-sm font-semibold text-soj-text">{t("authoring.samples")}</h3>
          {value.samples.map((sample, index) => (
            <div key={index} className="grid min-w-0 gap-3">
              <h4 className="text-sm font-medium text-soj-text">{t("authoring.sample", { index: index + 1 })}</h4>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {[
                  { label: t("authoring.sampleInputIndexed", { index: index + 1 }), text: sample.input },
                  { label: t("authoring.sampleOutputIndexed", { index: index + 1 }), text: sample.output },
                ].map(({ label, text }) => (
                  <figure key={label} className="min-w-0">
                    <figcaption className="text-xs text-soj-muted">{label}</figcaption>
                    <pre className="mt-2 overflow-x-auto rounded-soj-sm border border-soj-line/55 bg-soj-bg/25 p-3 font-mono text-xs text-soj-text">
                      {text || "—"}
                    </pre>
                  </figure>
                ))}
              </div>
              {sample.explanation ? (
                <PreviewText
                  title={t("authoring.sampleExplanationIndexed", { index: index + 1 })}
                  text={sample.explanation}
                />
              ) : null}
            </div>
          ))}
        </section>
      ) : null}
      {value.source ? (
        <p className="break-words text-xs text-soj-muted">
          {t("authoring.source")}: {value.source}
        </p>
      ) : null}
    </>
  );
}

function PreviewText({ title, text }: { title: string; text: string }) {
  const { t } = useI18n();
  return (
    <section className="grid min-w-0 gap-2">
      <h3 className="text-sm font-semibold text-soj-text">{title}</h3>
      {text.trim() ? (
        <MathText
          text={text}
          errorLabel={t("authoring.formulaError")}
          className="min-w-0 overflow-x-auto break-words text-sm text-soj-text"
        />
      ) : (
        <p className="text-xs text-soj-muted">{t("authoring.previewEmpty")}</p>
      )}
    </section>
  );
}
