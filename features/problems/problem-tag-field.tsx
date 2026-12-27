"use client";

import { useRef, useState } from "react";
import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  shift,
  size,
  useDismiss,
  useFloating,
  useInteractions,
  useListNavigation,
  useRole,
} from "@floating-ui/react";
import { Check, ChevronDown, Tag, X } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import type { ProblemTag } from "@/lib/api/types";
import { parsePositiveId } from "@/lib/domain/id";
import { cn } from "@/lib/ui/cn";

type TagFieldProps = {
  tags: ProblemTag[];
  value: string;
  selected?: number;
  error?: boolean;
  onChange: (text: string) => void;
  onSelect: (tag?: ProblemTag) => void;
};

// Suggestions are limited to the page. Numeric IDs can address any tag on the server.
export function resolveTagId(input: string, tags: ProblemTag[]): number | null {
  const query = input.trim().toLowerCase();
  return parsePositiveId(query.replace(/^#/, "")) ?? tags.find((tag) => tag.name.toLowerCase() === query)?.id ?? null;
}

export function ProblemTagField({ tags, value, selected, error, onChange, onSelect }: TagFieldProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const listRef = useRef<Array<HTMLElement | null>>([]);
  const query = value.trim().toLowerCase();
  const matches =
    selected && tags.some((tag) => tag.id === selected && tag.name === value)
      ? tags
      : tags.filter((tag) => tag.name.toLowerCase().includes(query) || String(tag.id).startsWith(query.replace(/^#/, "")));

  const { refs: { setReference, setFloating }, floatingStyles, context } = useFloating<HTMLInputElement>({
    open,
    onOpenChange: setOpen,
    placement: "bottom-start",
    // The pop-in animation owns transform. Position independently with top/left.
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(7),
      flip({ padding: 12 }),
      shift({ padding: 12 }),
      size({
        padding: 12,
        apply({ availableHeight, elements }) {
          elements.floating.style.maxHeight = `${Math.max(0, Math.min(324, availableHeight))}px`;
        },
      }),
    ],
  });
  const { getReferenceProps, getFloatingProps, getItemProps } = useInteractions([
    useRole(context, { role: "combobox" }),
    useDismiss(context),
    useListNavigation(context, {
      listRef,
      activeIndex,
      onNavigate: setActiveIndex,
      loop: true,
      virtual: true,
      focusItemOnOpen: false,
    }),
  ]);

  function select(tag?: ProblemTag) {
    setActiveIndex(null);
    setOpen(false);
    onSelect(tag);
  }

  return (
    <div className="relative w-48 max-sm:min-w-0 max-sm:flex-1">
      <Tag size={16} className="pointer-events-none absolute top-3 left-3 text-soj-muted" aria-hidden />
      <input
        ref={setReference}
        id="problem-tag"
        name="tag_id"
        autoComplete="off"
        aria-label={t("problems.tag")}
        aria-invalid={error || undefined}
        aria-describedby={error ? "problem-tag-error" : undefined}
        className={cn(
          "h-10 w-full rounded-soj-md border border-soj-line bg-soj-bg-raised px-9 text-sm placeholder:text-soj-faint",
          "focus:border-soj-accent focus:outline-none focus:ring-1 focus:ring-soj-accent/55",
          error && "border-soj-danger",
        )}
        value={value}
        placeholder={t("problems.allTags")}
        {...getReferenceProps({
          onFocus: () => setOpen(true),
          onClick: () => setOpen(true),
          onBlur: () => setOpen(false),
          onChange(event) {
            const text = (event.target as HTMLInputElement).value;
            onChange(text);
            setOpen(true);
            setActiveIndex(null);
          },
          onKeyDown(event) {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            const item = activeIndex === null ? undefined : matches[activeIndex];
            if (open && item) {
              event.preventDefault();
              select(item);
            } else {
              setOpen(false);
            }
          },
        })}
      />
      {value ? (
        <Button
          type="button"
          size="xs"
          variant="ghost"
          iconOnly
          className="absolute top-1.5 right-1.5"
          aria-label={t("problems.clearTag")}
          onClick={() => select()}
        >
          <X size={14} />
        </Button>
      ) : (
        <ChevronDown size={15} className="pointer-events-none absolute top-3 right-3 text-soj-muted" aria-hidden />
      )}
      {open && (
        <FloatingPortal>
          <div
            ref={setFloating}
            style={floatingStyles}
            className="soj-floating soj-pop-in z-50 w-64 overflow-y-auto rounded-soj-lg border border-soj-line p-1.5"
            aria-label={t("problems.tag")}
            {...getFloatingProps({
              onMouseDown(event) {
                event.preventDefault();
              },
            })}
          >
            <p className="px-2.5 py-2 text-xs text-soj-muted" role="presentation">
              {t(matches.length ? "problems.tagHint" : "problems.tagUnknown")}
            </p>
            {matches.map((tag, index) => (
              <div
                key={tag.id}
                ref={(node) => {
                  listRef.current[index] = node;
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-soj-sm px-2.5 py-2 text-sm",
                  activeIndex === index && "bg-soj-surface text-soj-accent",
                )}
                {...getItemProps({
                  active: index === activeIndex,
                  selected: tag.id === selected,
                  onClick: () => select(tag),
                })}
              >
                <span className="truncate">{tag.name}</span>
                {tag.id === selected && <Check size={15} className="text-soj-accent" />}
                <span className="ml-auto font-mono text-xs text-soj-muted">#{tag.id}</span>
              </div>
            ))}
          </div>
        </FloatingPortal>
      )}
    </div>
  );
}
