"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Copy, Eye, EyeOff, Maximize, Minimize, Play, Shuffle } from "@/components/icons";

const actions = [
  ["problems.hideTags", EyeOff],
  ["problems.showTags", Eye],
  ["problems.random", Shuffle],
  ["problems.expandWorkspace", Maximize],
  ["problems.restoreWorkspace", Minimize],
  ["problems.runTest", Play],
  ["playground.runAction", Play],
  ["problems.copyCode", Copy],
] as const;

type Action = (typeof actions)[number][0];
type Handler = () => void;
type Register = (key: Action, run: Handler) => () => void;
type Commands = Partial<Record<Action, Handler>>;
const Registration = createContext<Register | null>(null);
const Current = createContext<Commands>({});

export function PageCommandsProvider({ children }: { children: ReactNode }) {
  const [commands, setCommands] = useState<Commands>({});
  const register = useCallback<Register>((key, run) => {
    setCommands((prev) => ({ ...prev, [key]: run }));
    return () => {
      setCommands((prev) => {
        if (prev[key] !== run) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    };
  }, []);

  return (
    <Registration value={register}>
      <Current value={commands}>{children}</Current>
    </Registration>
  );
}

// Only availability changes update the menu. Typing in an editor keeps its
// action up to date without publishing the source or rerendering the shell.
export function usePageCommand(key: Action, run: Handler | null) {
  const register = useContext(Registration);
  const handler = useRef(run);
  useLayoutEffect(() => {
    handler.current = run;
  }, [run]);
  const enabled = run !== null;
  useLayoutEffect(() => {
    if (!enabled || !register) return;
    return register(key, () => handler.current?.());
  }, [enabled, key, register]);
}

export function usePageCommands() {
  const commands = useContext(Current);
  return actions.flatMap(([labelKey, icon]) => {
    const run = commands[labelKey];
    return run ? [{ labelKey, icon, run }] : [];
  });
}
