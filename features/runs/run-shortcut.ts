import type { KeyboardEvent } from "react";

// Run before CodeMirror handles Mod+Enter as a request to insert a new line.
export function runShortcut(run: () => void) {
  return (event: KeyboardEvent<HTMLElement>) => {
    if (
      event.nativeEvent.isComposing || event.key !== "Enter" || event.shiftKey || event.altKey ||
      !(event.ctrlKey || event.metaKey)
    ) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) run();
  };
}
