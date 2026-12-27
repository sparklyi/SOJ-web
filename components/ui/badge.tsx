import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";
import { cn } from "@/lib/ui/cn";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-soj-sm border font-medium leading-tight",
  {
    variants: {
      tone: {
        neutral: "border-soj-line bg-soj-surface text-soj-muted",
        accent: "border-soj-accent/20 bg-soj-accent/8 text-soj-accent",
        success: "border-soj-success/20 bg-soj-success/8 text-soj-success",
        warning: "border-soj-warning/20 bg-soj-warning/8 text-soj-warning",
        danger: "border-soj-danger/20 bg-soj-danger/8 text-soj-danger",
        info: "border-soj-info/20 bg-soj-info/8 text-soj-info",
      },
      size: {
        sm: "px-1.5 py-0.5 text-xs",
        md: "px-2 py-1 text-xs",
      },
      /** solid 仅用于「当前正在发生」的单一状态，全页面最多出现一次。 */
      emphasis: {
        soft: "",
        solid: "border-transparent",
      },
    },
    compoundVariants: [
      { tone: "accent", emphasis: "solid", class: "bg-soj-accent text-soj-bg" },
      { tone: "success", emphasis: "solid", class: "bg-soj-success text-soj-bg" },
      { tone: "warning", emphasis: "solid", class: "bg-soj-warning text-soj-bg" },
      { tone: "danger", emphasis: "solid", class: "bg-soj-danger text-soj-bg" },
      { tone: "info", emphasis: "solid", class: "bg-soj-info text-soj-bg" },
    ],
    defaultVariants: {
      tone: "neutral",
      size: "md",
      emphasis: "soft",
    },
  },
);

type BadgeProps = VariantProps<typeof badgeVariants> & {
  children: ReactNode;
  className?: string;
  /** 表达真实状态时才加点（纯装饰点会稀释信息密度）。 */
  withDot?: boolean;
  title?: string;
};

export function Badge({ children, className, tone, size, emphasis, withDot = false, title }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone, size, emphasis }), className)} title={title}>
      {withDot ? <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

export { badgeVariants };
export type { BadgeProps };
