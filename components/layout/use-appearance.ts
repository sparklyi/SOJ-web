"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { flushSync } from "react-dom";

const subscribeHydration = () => () => {};

export function useAppearance() {
  const { theme: savedTheme, resolvedTheme, setTheme } = useTheme();
  const theme = useSyncExternalStore(subscribeHydration, () => savedTheme, () => "system");

  function chooseTheme(next: string) {
    if (theme === next) return;
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTheme(next);
      return;
    }
    document.startViewTransition(() => flushSync(() => setTheme(next)));
  }

  return { theme, resolvedTheme, chooseTheme };
}
