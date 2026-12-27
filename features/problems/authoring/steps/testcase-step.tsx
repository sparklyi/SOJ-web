"use client";

import { type FormEvent } from "react";
import { useDropzone } from "react-dropzone";
import { TriangleAlert, CloudUpload, FileArchive, ShieldAlert, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/cn";
import { useI18n } from "@/components/providers/i18n-provider";
import type { AuthoringTestcaseSet, TestcaseFinding } from "@/lib/api/types";
import { testcaseFindingMessage } from "../testcase-findings";
import { ProblemValidation } from "./problem-validation";
import { TestcaseFormatGuide } from "../testcase-format-guide";

type TestcaseStepProps = {
  testcaseSet?: AuthoringTestcaseSet;
  findings?: TestcaseFinding[];
  warnings: TestcaseFinding[];
  busy: boolean;
  active: boolean;
  problemId: number;
  onBusyChange: (busy: boolean) => void;
  onReady: () => void;
  onUpload: (file: File) => Promise<void> | void;
};

/** ③ 测试数据：没有用例数输入，数量由后端解析压缩包得出。 */
export function TestcaseStep({
  testcaseSet,
  findings,
  warnings,
  busy,
  active,
  problemId,
  onBusyChange,
  onReady,
  onUpload,
}: TestcaseStepProps) {
  const { t, locale } = useI18n();
  const {
    getRootProps,
    getInputProps,
    acceptedFiles,
    fileRejections,
    isDragActive,
    isDragReject,
    isProcessing,
    clearFiles,
  } = useDropzone({
    accept: { "application/zip": [".zip"] },
    multiple: false,
    disabled: busy,
  });
  // 单次上传只对应一个版本。混合拖入多个文件时，禁止静默上传其中一个。
  const rejected = fileRejections.length > 0;
  const archive = rejected ? undefined : acceptedFiles[0];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (archive && !isProcessing && !busy) void onUpload(archive);
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,1fr)]">
      <form className="soj-panel grid min-w-0 gap-5 p-6" onSubmit={submit}>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <FileArchive size={18} className="text-soj-accent" />
          {t("authoring.testcase.heading")}
        </h2>
        <input {...getInputProps({ id: "testcase-archive", "aria-label": t("authoring.archive") })} />
        <div
          {...getRootProps({
            role: "button",
            "aria-label": t("authoring.testcase.drop"),
            "aria-disabled": busy,
            className: cn(
              "grid min-h-52 min-w-0 place-content-center justify-items-center gap-3 rounded-soj-lg border border-dashed border-soj-line-strong bg-soj-surface/50 p-6 text-center transition-colors",
              busy ? "cursor-wait opacity-60" : "hover:border-soj-accent hover:bg-soj-accent/5",
              isDragActive && "border-soj-accent bg-soj-accent/10",
              (rejected || isDragReject) && "border-soj-danger bg-soj-danger/5",
            ),
          })}
        >
          {archive ? (
            <>
              <FileArchive size={30} className="text-soj-accent" aria-hidden />
              <span className="max-w-full text-sm font-semibold wrap-anywhere">{archive.name}</span>
              <span className="text-[13px] text-soj-muted">
                {archive.size.toLocaleString(locale)} B · {t("authoring.testcase.replace")}
              </span>
            </>
          ) : (
            <>
              <CloudUpload size={30} className="text-soj-accent" aria-hidden />
              <span className="text-sm font-medium">
                {t(isDragActive ? "authoring.testcase.release" : "authoring.testcase.drop")}
              </span>
              <span className="text-sm font-medium text-soj-accent">{t("authoring.testcase.choose")}</span>
            </>
          )}
        </div>
        {rejected && (
          <p role="alert" className="text-sm text-soj-danger">
            {t("authoring.testcase.singleZip")}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Button type="submit" loading={busy} disabled={!archive || isProcessing}>
            {t("authoring.uploadArchive")}
          </Button>
          {(archive || rejected) && (
            <Button type="button" variant="ghost" disabled={busy} onClick={clearFiles}>
              <X size={15} aria-hidden />
              {t("authoring.testcase.clear")}
            </Button>
          )}
        </div>

        {findings && findings.length > 0 ? (
          <ul className="grid gap-2" aria-label={t("authoring.findings.title")}>
            {findings.map((finding, index) => (
              <li
                key={`${finding.code}-${finding.file ?? index}`}
                className="flex items-start gap-2 rounded-soj-md border border-soj-danger/35 bg-soj-danger/8 px-3 py-3 text-sm text-soj-danger"
              >
                <ShieldAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{testcaseFindingMessage(t, finding)}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {warnings.length > 0 ? (
          <ul className="grid gap-2" aria-label={t("authoring.warnings")}>
            {warnings.map((finding, index) => (
              <li
                key={`${finding.code}-${finding.file ?? index}`}
                className="flex items-start gap-2 rounded-soj-md border border-soj-warning/35 bg-soj-warning/8 px-3 py-3 text-sm text-soj-warning"
              >
                <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{testcaseFindingMessage(t, finding)}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {testcaseSet ? (
          <section className="grid gap-3 border-t border-soj-line/55 pt-4" aria-label={t("authoring.testcase.current")}>
            <p className="text-sm text-soj-success">{t("authoring.testcase.parsed", { count: testcaseSet.caseCount })}</p>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <DataPoint label={t("authoring.cases")} value={String(testcaseSet.caseCount)} />
              <DataPoint label={t("authoring.size")} value={`${testcaseSet.sizeBytes} B`} />
              <DataPoint label={t("authoring.details.testcaseId")} value={`#${testcaseSet.id}`} />
            </dl>
          </section>
        ) : null}
      </form>

      <div className="grid min-w-0 gap-5">
        {active && <ProblemValidation problemId={problemId} busy={busy} onBusyChange={onBusyChange} onReady={onReady} />}
        <TestcaseFormatGuide />
      </div>
    </div>
  );
}

function DataPoint({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-soj-md border border-soj-line/50 bg-soj-bg/25 px-3 py-3">
      <dt className="text-xs text-soj-muted">{label}</dt>
      <dd className="mt-1 truncate font-mono text-sm text-soj-text">{value}</dd>
    </div>
  );
}
