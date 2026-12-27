"use client";

import Link, { type LinkProps } from "next/link";
import { createContext, useContext, type ComponentProps } from "react";
import { useI18n } from "@/components/providers/i18n-provider";

type LocalizedLinkProps = Omit<ComponentProps<typeof Link>, "href"> & Pick<LinkProps, "href">;

/** Set only by editors with a local draft. Modified clicks still open a new tab. */
export const NavigationGuard = createContext<((target: string | (() => void)) => void) | null>(null);

export function useGuardedNavigation() {
  const guard = useContext(NavigationGuard);
  return (leave: () => void) => guard ? guard(leave) : leave();
}

export function LocalizedLink({ href, onNavigate, ...props }: LocalizedLinkProps) {
  const { localize } = useI18n();
  const value = typeof href === "string" ? localize(href) : href;
  const guard = useContext(NavigationGuard);
  const intercept: LocalizedLinkProps["onNavigate"] =
    guard && typeof value === "string"
      ? (event) => {
          event.preventDefault();
          guard(value);
        }
      : undefined;
  return <Link href={value} onNavigate={onNavigate ?? intercept} {...props} />;
}
