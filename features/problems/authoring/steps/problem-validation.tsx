"use client";

import { useState } from "react";
import { createBrowserApiClient } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/soj/status-pill";
import { useI18n } from "@/components/providers/i18n-provider";
import type { ProblemCheck } from "@/lib/api/types";
import { testcaseFindingMessage } from "../testcase-findings";

type ValidationProps = {
  problemId: number;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
};

// A result belongs to this open panel and the current package only.
export function ProblemValidation({ problemId, busy, onBusyChange }: ValidationProps) {
  const { t } = useI18n();
  const [check, setCheck] = useState<ProblemCheck>();
  const [error, setError] = useState("");

  async function validate() {
    setCheck(undefined);
    setError("");
    onBusyChange(true);
    try {
      setCheck(await createBrowserApiClient().problems.runCheck(problemId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("authoring.commandFailed"));
    } finally {
      onBusyChange(false);
    }
  }

  return (
    <section className="soj-account-panel grid content-start gap-5 p-5" aria-label={t("authoring.check.heading")}>
      <div className="border-b border-soj-line/55 pb-4">
        <p className="font-mono text-xs uppercase text-soj-muted">{t("authoring.step.check")}</p>
        <h2 className="mt-2 text-xl font-semibold text-soj-text">{t("authoring.check.heading")}</h2>
        <p className="mt-1 text-sm text-soj-muted">{t("authoring.check.object")}</p>
      </div>

      {check ? (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-3" role="status">
            <StatusPill tone={check.summary.valid ? "success" : "danger"}>{check.summary.valid ? t("authoring.check.passed") : t("authoring.check.failed")}</StatusPill>
            <span className="font-mono text-xs text-soj-muted">
              {t("authoring.cases")} {check.summary.caseCount} · {t("authoring.errors")} {check.summary.errorCount} · {t("authoring.warnings")} {check.summary.warningCount}
            </span>
          </div>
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
      {error ? <p role="alert" className="text-sm text-soj-danger">{error}</p> : null}
      <div>
        <Button type="button" variant="secondary" loading={busy} onClick={validate}>
          {t("authoring.runValidation")}
        </Button>
      </div>
    </section>
  );
}
