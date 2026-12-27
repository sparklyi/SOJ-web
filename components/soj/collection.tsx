"use client";

import { useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, type GlyphIcon } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { useCompactLayout } from "@/components/layout/use-compact-layout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/cn";
import styles from "./collection.module.css";

export function CollectionTitle({
  icon: Icon,
  children,
  count,
}: {
  icon: GlyphIcon;
  children: ReactNode;
  count: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <span className={styles.symbol}>
        <Icon size={23} />
      </span>
      <h1 className="text-[28px] font-semibold tracking-tight">{children}</h1>
      <span className="font-mono text-base text-soj-muted">{count}</span>
    </div>
  );
}

export function ViewSwitch({ split, onChange }: { split: boolean; onChange: (split: boolean) => void }) {
  const { t } = useI18n();
  return (
    <div className={styles.switcher} role="group" aria-label={t("browse.view")}>
      {[false, true].map((side) => {
        const label = t(side ? "browse.panel" : "browse.full");
        return (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            key={label}
            aria-label={label}
            title={label}
            aria-pressed={split === side}
            onClick={() => onChange(side)}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden
            >
              <rect x="2" y="4" width="20" height="16" rx="3" />
              <path d={side ? "M14 4v16M6 9h4M6 14h4" : "M6 9h12M6 14h12"} />
            </svg>
          </Button>
        );
      })}
    </div>
  );
}

type Item = { id: number };

export function Collection<T extends Item>({
  items,
  split,
  label,
  children,
  preview,
  footer,
}: {
  items: T[];
  split: boolean;
  label: string;
  children: (selected: number | undefined, select: (id: number) => void) => ReactNode;
  preview: (item: T) => ReactNode;
  footer: ReactNode;
}) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<number>();
  const table = useRef<HTMLDivElement>(null);
  const index = Math.max(
    0,
    items.findIndex((item) => item.id === selected),
  );
  const compact = useCompactLayout();
  const item = split && !compact ? items[index] : undefined;

  function move(delta: number) {
    const target = items[index + delta];
    if (!target) return;
    setSelected(target.id);
    table.current?.querySelector(`[data-inspect="${target.id}"]`)?.closest("tr")?.scrollIntoView({ block: "nearest" });
  }

  return (
    <div className={styles.layout} data-split={Boolean(item)}>
      <div className={cn("soj-panel", styles.list)} ref={table}>
        <div className={cn("soj-table-scroll", styles.scroll)}>{children(item?.id, setSelected)}</div>
        {footer}
      </div>
      {item && (
        <aside className={cn("soj-panel", styles.pane)} aria-label={label}>
          <div className={styles.controls}>
            <span className="font-mono text-sm text-soj-accent">#{item.id}</span>
            <span className="ml-auto font-mono text-xs text-soj-muted">
              {index + 1} / {items.length}
            </span>
            <Button
              variant="ghost"
              iconOnly
              size="xs"
              aria-label={t("browse.previous")}
              disabled={!index}
              onClick={() => move(-1)}
            >
              <ChevronDown className="rotate-180" size={16} />
            </Button>
            <Button
              variant="ghost"
              iconOnly
              size="xs"
              aria-label={t("browse.next")}
              disabled={index + 1 >= items.length}
              onClick={() => move(1)}
            >
              <ChevronDown size={16} />
            </Button>
          </div>
          <div key={item.id} className={styles.page}>
            {preview(item)}
          </div>
        </aside>
      )}
    </div>
  );
}

export function InspectRow({ id, selected, onSelect }: { id: number; selected: boolean; onSelect: (id: number) => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className={styles.target}
      data-inspect={id}
      aria-label={t("browse.inspect", { id })}
      aria-pressed={selected}
      onClick={() => onSelect(id)}
      onKeyDown={(event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        const row = event.currentTarget.closest("tr");
        const sibling = event.key === "ArrowDown" ? row?.nextElementSibling : row?.previousElementSibling;
        const button = sibling?.querySelector<HTMLButtonElement>("[data-inspect]");
        event.preventDefault();
        button?.focus();
        button?.click();
      }}
    >
      <ChevronRight size={16} />
    </button>
  );
}
