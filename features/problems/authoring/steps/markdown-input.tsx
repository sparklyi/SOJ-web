"use client";

import { useRef, type KeyboardEvent } from "react";
import { Braces, CodeXml, FileText } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import styles from "./editor.module.css";

const formats = ["heading", "bold", "code", "formula", "display"] as const;
type Format = (typeof formats)[number];
const symbols = { heading: "H₂", bold: "B", code: <CodeXml size={16} />, formula: "ƒ𝑥", display: "∑" };

type Props = { value: string; onChange: (next: string) => void };

export function MarkdownInput({ value, onChange }: Props) {
  const { t } = useI18n();
  const ref = useRef<HTMLTextAreaElement>(null);

  function insert(format: Format | "template") {
    const input = ref.current;
    if (!input) return;
    const { selectionStart: start, selectionEnd: end, scrollTop } = input;
    const text = value.slice(start, end);
    let left = start;
    let right = end;
    let before = "";
    let after = "";
    let middle = text;
    if (format === "template") {
      // Start on a fresh line so insertion cannot split a selected formula or link.
      const nextLine = value.indexOf("\n", end);
      left = right = nextLine < 0 ? value.length : nextLine;
      middle = "";
      before = (left ? "\n\n" : "") + "## " + t("authoring.studio.input") + "\n";
      after = "\n\n## " + t("authoring.studio.output") + "\n\n\n## " + t("authoring.studio.constraint") + "\n\n";
    } else if (format === "heading") {
      left = value.slice(0, start).lastIndexOf("\n") + 1;
      middle = value.slice(left, end);
      if (middle.startsWith("## ")) middle = middle.slice(3);
      else before = "## ";
    } else {
      const mark = { bold: "**", code: "`", formula: "$", display: "$$" }[format];
      before = after = mark;
      if (format === "display") {
        before = (start && !value.slice(0, start).endsWith("\n") ? "\n\n" : "") + mark + "\n";
        after = "\n" + mark + (end < value.length && value[end] !== "\n" ? "\n\n" : "");
      } else if (start >= mark.length && value.slice(start - mark.length, start) === mark && value.startsWith(mark, end)) {
        left -= mark.length;
        right += mark.length;
        before = after = "";
      }
    }
    input.focus({ preventScroll: true });
    input.setRangeText(before + middle + after, left, right, "end");
    input.setSelectionRange(left + before.length, left + before.length + middle.length);
    input.scrollTop = scrollTop;
    onChange(input.value);
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!(event.metaKey || event.ctrlKey) || event.nativeEvent.isComposing || event.altKey || event.shiftKey) return;
    if (event.key.toLowerCase() === "b") {
      event.preventDefault();
      if (!event.repeat) insert("bold");
    }
  }

  return (
    <div className={styles.markdown}>
      <div className={styles.tools} role="group" aria-label={t("authoring.studio.toolbar")}>
        {formats.map((key) => (
          <button
            type="button"
            key={key}
            onClick={() => insert(key)}
            title={t(`authoring.studio.${key}`)}
            aria-label={t(`authoring.studio.${key}`)}
            aria-keyshortcuts={key === "bold" ? "Control+b Meta+b" : undefined}
          >
            {symbols[key]}
          </button>
        ))}
        <button type="button" onClick={() => insert("template")}>
          <FileText size={14} />
          {t("authoring.studio.template")}
        </button>
      </div>
      <textarea
        ref={ref}
        id="statement-content"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t("authoring.content")}
        placeholder={t("authoring.contentHint")}
        spellCheck={false}
        onKeyDown={keyDown}
      />
      <div className={styles.metrics}>
        <span>
          <Braces size={14} />
          Markdown
        </span>
        <span>{t("authoring.studio.lineCount", { count: value.split("\n").length })}</span>
        <span>{t("authoring.studio.charCount", { count: Array.from(value).length })}</span>
      </div>
    </div>
  );
}
