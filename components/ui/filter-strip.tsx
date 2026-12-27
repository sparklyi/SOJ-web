import type { ReactNode } from "react";

type FilterStripProps<Value extends string> = {
  label: string;
  value: Value;
  options: readonly Value[];
  children: (value: Value) => ReactNode;
  onChange: (value: Value) => void;
};

/** A single filter applied to the same collection, with no separate tab panels. */
export function FilterStrip<Value extends string>({ label, value, options, children, onChange }: FilterStripProps<Value>) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-wrap items-center gap-1">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className="inline-flex min-h-9 items-center gap-2 rounded-soj-md px-3 text-sm font-medium whitespace-nowrap text-soj-muted transition-colors hover:bg-soj-surface hover:text-soj-text aria-pressed:bg-soj-surface-2 aria-pressed:text-soj-text"
        >
          {children(option)}
        </button>
      ))}
    </div>
  );
}
