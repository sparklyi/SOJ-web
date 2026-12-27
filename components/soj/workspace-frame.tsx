"use client";

import { createContext, useContext, useEffect, useState, type KeyboardEventHandler, type ReactNode } from "react";
import { Maximize, Minimize } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { usePageCommand } from "@/components/providers/page-commands";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const WorkspaceContext = createContext<{ expanded: boolean; toggle: () => void } | null>(null);

// Keep one mounted editor and one set of panels. Native browser fullscreen
// would also hide dialogs and menus portaled to the body.
export function WorkspaceFrame({ children, onKeyDownCapture }: {
  children: ReactNode;
  onKeyDownCapture?: KeyboardEventHandler<HTMLDivElement>;
}) {
  const [expanded, setExpanded] = useState(false);
  function toggle() {
    setExpanded((open) => !open);
  }
  usePageCommand(expanded ? "problems.restoreWorkspace" : "problems.expandWorkspace", toggle);
  useEffect(() => {
    if (!expanded) return;
    function close(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (document.querySelector('[data-state="open"]:is([role="dialog"], [role="listbox"])')) return;
      setExpanded(false);
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [expanded]);

  return (
    <WorkspaceContext value={{ expanded, toggle }}>
      <div className="soj-work-area flex min-w-0 flex-col gap-5" data-expanded={expanded} onKeyDownCapture={onKeyDownCapture}>
        {children}
      </div>
    </WorkspaceContext>
  );
}

export function WorkspaceToggle() {
  const frame = useContext(WorkspaceContext);
  const { t } = useI18n();
  if (!frame) return null;
  const Icon = frame.expanded ? Minimize : Maximize;
  const label = t(frame.expanded ? "problems.restoreWorkspace" : "problems.expandWorkspace");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" type="button" size="sm" iconOnly aria-label={label} onClick={frame.toggle}>
          <Icon size={16} />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}{frame.expanded ? " · Esc" : ""}</TooltipContent>
    </Tooltip>
  );
}
