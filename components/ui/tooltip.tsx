"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/ui/cn";

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({ className, sideOffset = 6, ...props }: TooltipPrimitive.TooltipContentProps) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          "soj-floating z-50 max-w-[min(20rem,var(--radix-tooltip-content-available-width))] rounded-soj-md border border-soj-line px-2.5 py-1.5 text-[13px] leading-5 text-soj-text",
          className,
        )}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
}
