import { Search } from "@/components/icons";
import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/ui/cn";

type SearchFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  wrapperClassName?: string;
};

export function SearchField({ label, wrapperClassName, className, ...props }: SearchFieldProps) {
  return (
    <label className={cn("relative flex min-w-0 items-center", wrapperClassName)}>
      <Search size={16} className="pointer-events-none absolute left-3 text-soj-muted" aria-hidden />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        className={cn(
          "h-10 w-full min-w-0 rounded-soj-md border border-soj-line bg-soj-bg-raised pr-3 pl-10 text-sm",
          "focus:border-soj-accent focus:outline-none focus:ring-1 focus:ring-soj-accent/55",
          className,
        )}
        {...props}
      />
    </label>
  );
}
