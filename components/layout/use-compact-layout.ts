"use client";

import { useSyncExternalStore } from "react";

const query = "(max-width: 959px)";

function subscribe(notify: () => void) {
  const media = window.matchMedia?.(query);
  media?.addEventListener("change", notify);
  return () => media?.removeEventListener("change", notify);
}

// Keep inspectors and resizable panes inactive when only one pane fits.
export function useCompactLayout() {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false, () => false);
}
