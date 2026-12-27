import type { HTMLAttributes, TableHTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/lib/ui/cn";

export function Table({ className, ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <table className={cn("w-full border-collapse text-left text-sm", className)} {...props} />;
}

type TableHeadProps = HTMLAttributes<HTMLTableSectionElement> & {
  /** 吸附在滚动容器顶部（需要外层具备 overflow 滚动上下文）。 */
  sticky?: boolean;
};

export function TableHead({ className, sticky = false, ...props }: TableHeadProps) {
  return (
    <thead
      className={cn(
        "border-b border-soj-line bg-soj-surface/75 text-[13px] font-medium text-soj-muted",
        sticky && "[&>tr>th]:sticky [&>tr>th]:top-0 [&>tr>th]:z-10 [&>tr>th]:bg-soj-surface",
        className,
      )}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn("border-b border-soj-line/80 transition-colors duration-150 last:border-b-0 hover:bg-soj-accent/4", className)}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-4 py-3 align-middle", className)} {...props} />;
}

export function TableHeaderCell({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className={cn("px-4 py-3 font-medium", className)} {...props} />;
}
