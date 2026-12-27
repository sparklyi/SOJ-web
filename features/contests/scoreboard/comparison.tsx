"use client";

import NumberFlow from "@number-flow/react";
import { Command } from "cmdk";
import { useState } from "react";
import { ArrowLeftRight, Check, ChevronDown, Compare, Search } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { Panel } from "@/components/ui/panel";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Translator } from "@/lib/i18n/translate";
import { type Participant, type ProblemColumn, resultLabel } from "./standings";
import styles from "./comparison.module.css";

type ComparisonProps = {
  rows: Participant[];
  columns: ProblemColumn[];
  left: Participant;
  right?: Participant;
  onChange: (side: 0 | 1, row: Participant) => void;
};

function margin(left: Participant, right: Participant, t: Translator) {
  if (left.solved !== right.solved) {
    return t("contests.standings.ahead", {
      name: (left.solved > right.solved ? left : right).handle,
      count: Math.abs(left.solved - right.solved),
    });
  }
  if (left.penalty !== right.penalty) {
    return t("contests.standings.lower", {
      name: (left.penalty < right.penalty ? left : right).handle,
      count: Math.abs(left.penalty - right.penalty),
    });
  }
  return t("contests.standings.even");
}

export function Comparison({ rows, columns, left, right, onChange }: ComparisonProps) {
  const { t, locale } = useI18n();

  return (
    <Panel className={styles.comparison} aria-label={t("contests.standings.compare")}>
      <header className={styles.header}>
        <h2>
          <Compare size={18} />
          {t(right ? "contests.standings.compare" : "contests.standings.details")}
        </h2>
        {right && (
          <button
            type="button"
            onClick={() => onChange(0, right)}
            aria-label={t("contests.standings.swap")}
            title={t("contests.standings.swap")}
          >
            <ArrowLeftRight size={16} />
          </button>
        )}
      </header>
      <div className={styles.match} data-single={!right}>
        <PlayerPicker rows={rows} selected={left} side={0} onChange={onChange} />
        {right && (
          <>
            <span className={styles.vs} aria-hidden>
              VS
            </span>
            <PlayerPicker rows={rows} selected={right} side={1} onChange={onChange} />
          </>
        )}
      </div>
      <div className={styles.stats} data-single={!right}>
        {(["solved", "penalty"] as const).map((field) => (
          <div key={field}>
            <strong>
              <NumberFlow value={left[field]} locales={locale} />
            </strong>
            <span>{t(`scoreboard.${field}`)}</span>
            {right && (
              <strong>
                <NumberFlow value={right[field]} locales={locale} />
              </strong>
            )}
          </div>
        ))}
        {right && <p role="status">{margin(left, right, t)}</p>}
      </div>
      {columns.length > 0 && (
        <ul className={styles.results} aria-label={t("contests.standings.results")} data-single={!right}>
          {columns.map(({ problemId, label, title }) => (
            <li key={problemId} title={title}>
              <span data-result={left.cells.get(problemId)?.status}>{resultLabel(left.cells.get(problemId), t)}</span>
              <b>{label}</b>
              {right && (
                <span data-result={right.cells.get(problemId)?.status}>{resultLabel(right.cells.get(problemId), t)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function PlayerPicker({
  rows,
  selected,
  side,
  onChange,
}: Pick<ComparisonProps, "rows" | "onChange"> & {
  selected: Participant;
  side: 0 | 1;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const label = t(side === 0 ? "contests.standings.left" : "contests.standings.right");
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={styles.player}
        disabled={rows.length === 1}
        title={selected.handle}
        aria-label={`${label} · ${selected.handle}`}
      >
        <span>#{selected.rank}</span>
        <strong>
          <span>{selected.handle}</span>
          {rows.length > 1 && <ChevronDown size={14} />}
        </strong>
      </PopoverTrigger>
      <PopoverContent align={side === 0 ? "start" : "end"} className="w-72 p-1.5" aria-label={label}>
        <Command label={label} loop className={styles.picker}>
          <div className={styles.search}>
            <Search size={15} />
            <Command.Input placeholder={t("contests.scoreboard.search")} />
          </div>
          <Command.List label={t("contests.standings.participants")}>
            <Command.Empty>{t("contests.scoreboard.noMatch")}</Command.Empty>
            {rows.map((row) => (
              <Command.Item
                key={row.id}
                value={row.id}
                keywords={[row.handle, `#${row.rank}`]}
                onSelect={() => {
                  onChange(side, row);
                  setOpen(false);
                }}
              >
                <span>#{row.rank}</span>
                <strong>{row.handle}</strong>
                {row.id === selected.id ? (
                  <Check size={15} />
                ) : (
                  <span>{t("contests.standings.score", { count: row.solved })}</span>
                )}
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
