"use client";

import { useState } from "react";
import { ArrowRight, ListChecks, Play } from "@/components/icons";
import { createBrowserApiClient } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/soj/status-pill";
import { useI18n } from "@/components/providers/i18n-provider";
import type { ProblemCheck } from "@/lib/api/types";
import { testcaseFindingMessage } from "../testcase-findings";

type ValidationProps = {
  problemId: number;
  busy: boolean;
  onReady?: () => void;
  onBusyChange: (busy: boolean) => void;
};

// A result belongs to this open panel and the current package only.
export function ProblemValidation({ problemId, busy, onBusyChange, onReady }: ValidationProps) {
  const { t } = useI18n();
  const [check, setCheck] = useState<ProblemCheck>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  async function validate() {
    setCheck(undefined);
    setError("");
    setRunning(true);
    onBusyChange(true);
    try {
      setCheck(await createBrowserApiClient().problems.runCheck(problemId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("authoring.commandFailed"));
    } finally {
      setRunning(false);
      onBusyChange(false);
    }
  }

  return (
    <section className="soj-panel grid content-start gap-5 p-6" aria-label={t("authoring.check.heading")}>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="grid gap-1.5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <ListChecks size={18} className="text-soj-accent" />
            {t("authoring.check.heading")}
          </h2>
          <p className="text-sm text-soj-muted">{t("authoring.check.object")}</p>
        </div>
        <Button type="button" variant="solid" loading={running} disabled={busy} onClick={validate}>
          {!running && <Play size={16} />}
          {t("authoring.runValidation")}
        </Button>
      </header>

      {check ? (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-5 rounded-soj-md bg-soj-surface p-4" role="status">
            <StatusPill tone={check.summary.valid ? "success" : "danger"}>
              {check.summary.valid ? t("authoring.check.passed") : t("authoring.check.failed")}
            </StatusPill>
            <span className="font-mono text-sm text-soj-muted">
              {t("authoring.cases")} {check.summary.caseCount} · {t("authoring.errors")} {check.summary.errorCount} ·{" "}
              {t("authoring.warnings")} {check.summary.warningCount}
            </span>
          </div>
          {check.summary.valid && onReady && (
            <Button type="button" variant="link" className="justify-self-start" onClick={onReady}>
              {t("authoring.studio.jumpReview")}
              <ArrowRight size={15} />
            </Button>
          )}
          {check.findings.length > 0 ? (
            <ul className="grid gap-2" aria-label={t("authoring.findings.title")}>
              {check.findings.map((finding, index) => (
                <li key={index} className="grid gap-1 rounded-soj-md border border-soj-line/55 bg-soj-bg/25 px-3 py-3">
                  <span className="font-mono text-xs uppercase text-soj-danger">{finding.code}</span>
                  <span className="text-sm text-soj-text">{testcaseFindingMessage(t, finding)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-soj-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}
