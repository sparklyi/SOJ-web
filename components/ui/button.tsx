import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "@/components/icons";
import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/ui/cn";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-soj-md border font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:translate-y-px disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        solid: "soj-action border-transparent",
        secondary:
          "border-soj-line bg-soj-surface text-soj-text hover:border-soj-line-strong hover:bg-soj-surface-2",
        outline:
          "border-soj-line bg-transparent text-soj-muted hover:border-soj-line-strong hover:bg-soj-surface hover:text-soj-text",
        ghost: "border-transparent bg-transparent text-soj-muted hover:bg-soj-surface hover:text-soj-text",
        danger: "border-soj-danger/45 bg-soj-danger/10 text-soj-danger hover:bg-soj-danger/16",
        link: "border-transparent bg-transparent px-0 text-soj-accent transition hover:opacity-80",
        bare: "border-transparent bg-transparent text-inherit",
      },
      size: {
        xs: "h-7 gap-1.5 px-2 text-xs",
        sm: "h-8 px-3 text-[13px]",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-5 text-[15px]",
        /** 无外观尺寸：撤掉行高、内边距与圆角，排版交给调用方（配合 `variant: "bare"`）。 */
        bare: "h-auto rounded-none p-0",
      },
      iconOnly: {
        true: "aspect-square px-0",
        false: "",
      },
    },
    compoundVariants: [
      { size: "xs", iconOnly: true, class: "w-7" },
      { size: "sm", iconOnly: true, class: "w-8" },
      { size: "md", iconOnly: true, class: "w-10" },
      { size: "lg", iconOnly: true, class: "w-11" },
      { variant: "link", size: ["xs", "sm", "md", "lg"], class: "h-auto" },
    ],
    defaultVariants: {
      variant: "solid",
      size: "md",
      iconOnly: false,
    },
  },
);

type ButtonProps = ComponentPropsWithRef<"button"> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
  };

export function Button({
  className,
  variant = "solid",
  size = "md",
  iconOnly = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, iconOnly }), className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden className="h-3.5 w-3.5 animate-spin" /> : null}
      {children}
    </button>
  );
}

export { buttonVariants };
export type { ButtonProps };
