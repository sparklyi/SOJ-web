"use client";

import NumberFlow from "@number-flow/react";
import { useState } from "react";
import * as icons from "@/components/icons";
import { ThemeOptions } from "@/components/layout/theme-options";
import { CommandLaunch } from "@/components/layout/command-menu";
import { PageShell } from "@/components/layout/page-shell";
import { useI18n } from "@/components/providers/i18n-provider";
import { VerdictBadge } from "@/components/soj/verdict-badge";
import { Button } from "@/components/ui/button";
import { useCopy } from "@/components/ui/copy-button";
import { SearchField } from "@/components/ui/search-field";
import { Panel } from "@/components/ui/panel";

const palette = [
  "bg", "surface", "line", "muted", "text", "accent", "action", "solar", "success", "warning", "danger", "info",
];
const glyphs = Object.entries(icons).sort(([a], [b]) => a.localeCompare(b, "en"));
const examples = [
  { status: "accepted", ms: 136 },
  { status: "wrong_answer", ms: 28 },
  { status: "time_limit", ms: 2000 },
  { status: "running", ms: 543 },
] as const;

function JudgeSample() {
  const { locale, t } = useI18n();
  const [index, setIndex] = useState(0);
  const example = examples[index];
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-soj-line pt-5">
      <div className="grid gap-1.5">
        <p className="text-[13px] text-soj-muted">{t("style.example")}</p>
        <div className="flex items-center gap-5" aria-live="polite">
          <span className="font-display text-3xl font-semibold tracking-tight">
            <NumberFlow value={example.ms} locales={locale} /> <span className="text-sm text-soj-muted">ms</span>
          </span>
          <VerdictBadge status={example.status} />
        </div>
      </div>
      <Button type="button" onClick={() => setIndex((index + 1) % examples.length)}>
        <icons.RefreshCw size={16} />{t("style.next")}
      </Button>
    </div>
  );
}

function GlyphLibrary() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const copy = useCopy();
  const matches = glyphs.filter(([name]) => name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <Panel className="grid grid-cols-1 gap-5 p-4 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <h2 className="inline-flex items-center gap-3 text-xl font-semibold">
          {t("style.icons")}
          <span className="font-mono text-sm font-normal text-soj-muted" aria-live="polite">
            {matches.length} / {glyphs.length}
          </span>
        </h2>
        <SearchField
          wrapperClassName="w-full sm:w-72"
          label={t("style.iconSearch")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,120px),1fr))] gap-2">
        {matches.map(([name, Icon]) => (
          <Button
            variant="bare"
            size="bare"
            key={name}
            type="button"
            aria-label={t("style.copy", { name })}
            title={name}
            className="group grid min-w-0 grid-cols-1 justify-items-center gap-3 rounded-soj-md py-4 text-soj-text hover:bg-soj-surface hover:text-soj-accent"
            onClick={() => copy(`<${name} />`, t("style.copied", { name }))}
          >
            <Icon size={26} className="transition-transform motion-safe:group-hover:scale-110" />
            <span className="max-w-full truncate font-mono text-xs text-soj-muted">{name}</span>
          </Button>
        ))}
      </div>
      {!matches.length && <p role="status" className="py-10 text-center text-soj-muted">{t("style.noIcons")}</p>}
    </Panel>
  );
}

export default function StyleGuidePage() {
  const { t } = useI18n();
  const copy = useCopy();
  return (
    <PageShell title={t("style.designSystem")} icon={icons.Settings2}>
      <div className="grid grid-cols-1 gap-6">
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(370px,0.4fr)_1fr]">
          <Panel className="grid grid-cols-1 content-between gap-6 p-4 sm:p-7">
            <ThemeOptions />
            <CommandLaunch className="justify-between px-3.5 text-sm text-soj-muted [&_kbd]:ml-auto [&_kbd]:text-xs" />
          </Panel>
          <Panel className="grid grid-cols-1 gap-5 p-4 sm:p-7">
            <h2 className="text-xl font-semibold">{t("style.colors")}</h2>
            <div className="grid grid-cols-3 gap-x-2.5 gap-y-4 sm:grid-cols-6">
              {palette.map((name) => {
                const variable = `--color-soj-${name}`;
                return (
                  <Button
                    type="button"
                    key={name}
                    variant="bare"
                    size="bare"
                    title={variable}
                    aria-label={t("style.copy", { name: variable })}
                    onClick={() => copy(`var(${variable})`, t("style.copied", { name: variable }))}
                    className="group grid grid-cols-1 justify-items-start font-mono text-xs text-soj-muted hover:text-soj-accent"
                  >
                    <span
                      className="h-14 w-full rounded-soj-md border border-soj-text/10 transition-transform motion-safe:group-hover:-translate-y-1"
                      style={{ background: `var(${variable})` }}
                    />
                    {name}
                  </Button>
                );
              })}
            </div>
            <JudgeSample />
          </Panel>
        </div>
        <GlyphLibrary />
      </div>
    </PageShell>
  );
}
