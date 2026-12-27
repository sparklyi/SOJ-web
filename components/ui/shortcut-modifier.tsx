"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

export function ShortcutModifier() {
  const apple = useSyncExternalStore(subscribe, () => /Mac/.test(navigator.platform), () => false);
  return apple ? "⌘" : "Ctrl";
}
