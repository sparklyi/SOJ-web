"use client";

import { Command, defaultFilter } from "cmdk";
import {
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  FileCode2,
  Link2,
  LoaderCircle,
  Monitor,
  Moon,
  Search,
  Sun,
} from "@/components/icons";
import { useRouter } from "next/navigation";
import { useAppearance } from "./use-appearance";
import { useEffect, useRef, useState } from "react";
import { useCopy } from "@/components/ui/copy-button";
import { useI18n } from "@/components/providers/i18n-provider";
import { useGuardedNavigation } from "@/components/i18n/localized-link";
import { usePageCommands } from "@/components/providers/page-commands";
import { Button } from "@/components/ui/button";
import { ShortcutModifier } from "@/components/ui/shortcut-modifier";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { getProblem, listProblems } from "@/features/problems/api";
import { isNotFoundError } from "@/lib/api/errors";
import type { ProblemSummary } from "@/lib/api/types";
import { translate } from "@/lib/i18n/translate";
import type { Destination } from "./navigation";
import styles from "./command-menu.module.css";

const openEvent = "soj:open-command";
const activeDialog = '[role="dialog"][data-state="open"]';

export function CommandLaunch({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className={className}
      onClick={(event) => {
        window.dispatchEvent(new CustomEvent(openEvent, { detail: event.currentTarget }));
      }}
    >
      <Search size={20} aria-hidden />
      <span className="truncate">{t("command.placeholder")}</span>
      <kbd className="max-sm:hidden">
        <ShortcutModifier /> K
      </kbd>
    </Button>
  );
}

export function CommandMenu({ pages }: { pages: Destination[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const origin = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "k"
      )
        return;
      if (!open && document.querySelector(activeDialog)) return;

      // Capture before CodeMirror handles Ctrl+K, which can otherwise edit the draft.
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (!open) origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(!open);
    }
    function launch(event: Event) {
      if (open || !(event instanceof CustomEvent) || !(event.detail instanceof HTMLElement)) return;
      origin.current = event.detail;
      setOpen(true);
    }
    document.addEventListener("keydown", onKey, true);
    window.addEventListener(openEvent, launch);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener(openEvent, launch);
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          className={styles.trigger}
          variant="ghost"
          type="button"
          aria-label={t("command.open")}
          aria-keyshortcuts="Control+k Meta+k"
        >
          <Search size={16} aria-hidden />
          <span>{t("command.label")}</span>
          <kbd>
            <ShortcutModifier /> K
          </kbd>
        </Button>
      </DialogTrigger>
      <DialogContent
        className={styles.dialog}
        onCloseAutoFocus={(event) => {
          // Radix defers focus restoration. A second shortcut can already have
          // opened a new dialog with its own return target by the time this runs.
          if (document.querySelector(activeDialog)) {
            event.preventDefault();
            return;
          }
          const target = origin.current;
          origin.current = null;
          if (target?.isConnected && target !== document.body) {
            event.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}
      >
        <DialogTitle className="sr-only">{t("command.label")}</DialogTitle>
        <DialogDescription className="sr-only">{t("command.placeholder")}</DialogDescription>
        <SearchCommands pages={pages} close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

async function findProblems(query: string) {
  if (/^#?\d+$/.test(query)) {
    const id = Number(query.replace(/^#/, ""));
    if (!Number.isSafeInteger(id) || id < 1) return [];
    try {
      return [await getProblem(id)];
    } catch (error) {
      if (isNotFoundError(error)) return [];
      throw error;
    }
  }
  return (await listProblems({ query, pageSize: 5 })).items;
}

function useProblemMatches(query: string) {
  const [matches, setMatches] = useState<{ query: string; items: ProblemSummary[]; failed?: boolean }>();
  useEffect(() => {
    if (!query) return;
    let current = true;
    const timeout = window.setTimeout(() => {
      void findProblems(query).then(
        (items) => {
          if (current) setMatches({ query, items });
        },
        () => {
          if (current) setMatches({ query, items: [], failed: true });
        },
      );
    }, 200);
    return () => {
      current = false;
      window.clearTimeout(timeout);
    };
  }, [query]);

  return !query ? { items: [], failed: false } : matches?.query === query ? matches : null;
}

function SearchCommands({ pages, close }: { pages: Destination[]; close: () => void }) {
  const [search, setSearch] = useState("");
  const query = search.trim();
  const result = useProblemMatches(query);
  const current = usePageCommands();
  const router = useRouter();
  const guard = useGuardedNavigation();
  const { localize, t, locale } = useI18n();
  const { chooseTheme, resolvedTheme } = useAppearance();
  const alternateLocale = locale === "en" ? "zh-CN" : "en";

  function navigate(href: string) {
    close();
    guard(() => router.push(localize(href)));
  }

  const copy = useCopy();
  const theme = resolvedTheme === "dark" ? "light" : "dark";
  const actions = [
    { labelKey: `theme.${theme}` as const, icon: theme === "light" ? Sun : Moon, run: () => chooseTheme(theme) },
    { labelKey: "theme.system", icon: Monitor, run: () => chooseTheme("system") },
    { labelKey: "command.copy", icon: Link2, run: () => copy(window.location.href, t("command.copied")) },
  ] as const;

  return (
    <Command
      label={t("command.label")}
      loop
      className={styles.command}
      filter={(value, text, keywords) => (value.startsWith("problem:") ? 1 : defaultFilter(value, text.trim(), keywords))}
    >
      <div className={styles.inputRow}>
        {result ? <Search size={20} /> : (
          <Command.Loading label={t("common.loading")}>
            <LoaderCircle size={20} className="animate-spin" />
          </Command.Loading>
        )}
        <Command.Input value={search} onValueChange={setSearch} placeholder={t("command.placeholder")} />
      </div>
      <Command.List label={t("command.suggestions")} className={styles.list}>
        {result && !result.failed && (
          <Command.Empty className={styles.hint}>{t("command.noResults", { query })}</Command.Empty>
        )}
        {result && result.items.length > 0 && (
          <Command.Group heading={t("problems.pageTitle")}>
            {result.items.map(({ id, title }) => (
              <Command.Item key={id} value={`problem:${id}`} onSelect={() => navigate(`/problems/${id}`)}>
                <FileCode2 />
                <span className="font-mono text-xs text-soj-muted">#{id}</span>
                <span className="truncate">{title}</span>
                <CornerDownLeft className={styles.enter} aria-hidden />
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {current.length > 0 && (
          <Command.Group heading={t("command.current")}>
            {current.map(({ labelKey, icon: Icon, run }) => (
              <Command.Item
                key={labelKey}
                value={t(labelKey)}
                keywords={[
                  translate(alternateLocale, labelKey),
                  ...(labelKey.endsWith("Workspace") ? ["全屏", "fullscreen"] : []),
                ]}
                onSelect={() => {
                  close();
                  run();
                }}
              >
                <Icon />
                {t(labelKey)}
                <CornerDownLeft className={styles.enter} aria-hidden />
              </Command.Item>
            ))}
          </Command.Group>
        )}
        <Command.Group heading={t("command.pages")}>
          {pages.map(({ href, icon: Icon, labelKey, keywords }) => (
            <Command.Item
              key={href}
              value={href}
              keywords={[t(labelKey), translate(alternateLocale, labelKey), ...(keywords ?? [])]}
              onSelect={() => navigate(href)}
            >
              <Icon />
              {href.startsWith("/admin/") && <span className="text-soj-muted">{t("nav.admin")} / </span>}
              {href.startsWith("/manage/") && <span className="text-soj-muted">{t("nav.workbench")} / </span>}
              {t(labelKey)}
              <CornerDownLeft className={styles.enter} aria-hidden />
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading={t("command.actions")}>
          {actions.map(({ labelKey, icon: Icon, run }) => (
            <Command.Item
              key={labelKey}
              value={t(labelKey)}
              keywords={[
                translate(alternateLocale, labelKey),
                ...(labelKey.startsWith("theme.") ? ["主题", "外观", "theme"] : ["链接", "url"]),
              ]}
              onSelect={() => {
                close();
                void run();
              }}
            >
              <Icon />
              {t(labelKey)}
              <CornerDownLeft className={styles.enter} aria-hidden />
            </Command.Item>
          ))}
        </Command.Group>
        {result?.failed && (
          <p className={styles.hint} role="status">
            {t("command.problemError")}
          </p>
        )}
      </Command.List>
      <div className={styles.hints} aria-hidden>
        <kbd>
          <ArrowUp />
        </kbd>
        <kbd>
          <ArrowDown />
        </kbd>
        {t("command.navigate")}
        <kbd>
          <CornerDownLeft />
        </kbd>
        {t("command.select")}
        <kbd>Esc</kbd>
        {t("common.close")}
      </div>
    </Command>
  );
}
