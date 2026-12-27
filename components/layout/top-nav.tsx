"use client";

import { LogOut, Menu, Moon, Sun } from "@/components/icons";
import { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAppearance } from "./use-appearance";
import { canOpenAdmin, visibleAdminModules } from "@/features/admin/modules";
import { canOpenManage, visibleManageModules } from "@/features/manage/modules";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { LocalizedLink, useGuardedNavigation } from "@/components/i18n/localized-link";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { SundialMark } from "@/components/soj/sundial-mark";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { unlocalizePath } from "@/lib/i18n/routing";
import { cn } from "@/lib/ui/cn";
import { CommandMenu } from "./command-menu";
import { accountPages, admin, guestPages, mainPages, workbench } from "./navigation";
import styles from "./top-nav.module.css";
import { moduleIcons } from "./module-icons";

export function TopNav() {
  const path = unlocalizePath(usePathname() ?? "/");
  const router = useRouter();
  const guard = useGuardedNavigation();
  const { status, user, can, logout } = useAuth();
  const { localize, t } = useI18n();
  const account = status === "authenticated" ? user : null;
  // The palette and the header must expose exactly the same permitted destinations.
  const pages = [
    ...mainPages,
    ...(canOpenManage(can) ? [workbench] : []),
    ...(canOpenAdmin(can) ? [admin] : []),
  ];

  const shortcuts = [
    ...visibleManageModules(can),
    ...visibleAdminModules(can),
  ].map(({ labelKey, path, key }) => ({ labelKey, href: path, icon: moduleIcons[key] }));
  const isCurrent = (href: string) => path === href || (href !== "/" && path.startsWith(`${href}/`));

  async function handleLogout() {
    try {
      await logout();
    } finally {
      router.push(localize("/"));
    }
  }

  return (
    <header className={styles.header}>
      <a href="#main-content" className={styles.skip}>{t("nav.skip")}</a>
      <div className={cn("soj-container", styles.bar)}>
        <LocalizedLink href="/" className={styles.brand}>
          <SundialMark size={38} />
          <span>Sundial</span>
          <span className="sr-only">{t("nav.brandTagline")}</span>
        </LocalizedLink>
        <nav aria-label={t("nav.primary")} className={styles.navigation}>
          {pages.map(({ href, labelKey, icon: Icon }) => (
            <LocalizedLink
              key={href}
              href={href}
              aria-current={isCurrent(href) ? "page" : undefined}
            >
              <Icon size={17} /><span>{t(labelKey)}</span><NavigationHint />
            </LocalizedLink>
          ))}
        </nav>
        <CommandMenu pages={[...pages, ...(account ? accountPages : guestPages), ...shortcuts]} />
        <div className={styles.tools}>
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button type="button" iconOnly variant="ghost" className={styles.menuButton} aria-label={t("nav.menu")}>
              <Menu size={21} />
            </Button>
          </DialogTrigger>
          <DialogContent className={styles.menu} aria-describedby={undefined}>
            <DialogTitle className="px-3 pt-1 pb-3">{t("nav.menu")}</DialogTitle>
            <nav aria-label={t("nav.primary")}>
              {pages.map(({ href, labelKey, icon: Icon }) => (
                <DialogClose key={href} asChild>
                  <LocalizedLink href={href} aria-current={isCurrent(href) ? "page" : undefined}>
                    <Icon size={19} />{t(labelKey)}
                  </LocalizedLink>
                </DialogClose>
              ))}
            </nav>
            <div className="mt-2 grid border-t border-soj-line pt-2">
              {account && <p className="truncate px-3 py-1.5 text-sm text-soj-muted">{account.displayName}</p>}
              {(account ? accountPages : guestPages).map(({ href, labelKey, icon: Icon }) => (
                <DialogClose asChild key={href}>
                  <LocalizedLink href={href} aria-current={isCurrent(href) ? "page" : undefined}>
                    <Icon size={19} />{t(labelKey)}
                  </LocalizedLink>
                </DialogClose>
              ))}
              {account && (
                <DialogClose asChild>
                  <Button type="button" variant="ghost" onClick={() => guard(handleLogout)}>
                    <LogOut size={19} />{t("nav.account.logout")}
                  </Button>
                </DialogClose>
              )}
            </div>
          </DialogContent>
        </Dialog>
        {account ? (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={styles.avatar}
                aria-label={t("nav.account.openAuthenticated", { name: account.displayName })}
              >
                <span className={styles.initials}>{initialsFor(account.displayName || account.handle)}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56 p-1.5">
              <div className="border-b border-soj-line px-3 py-2.5">
                <p className="truncate font-semibold">{account.displayName}</p>
                <p className="truncate text-[13px] text-soj-muted">@{account.handle}</p>
              </div>
              <div className="grid gap-0.5 pt-1.5">
                {accountPages.map(({ href, icon: Icon, labelKey }) => (
                  <LocalizedLink key={href} className={styles.accountItem} href={href}>
                    <Icon size={16} aria-hidden />{t(labelKey)}
                  </LocalizedLink>
                ))}
                <button type="button" className={styles.accountItem} onClick={() => guard(handleLogout)}>
                  <LogOut size={16} aria-hidden />{t("nav.account.logout")}
                </button>
              </div>
            </PopoverContent>
          </Popover>
        ) : (
          <div className={styles.guest}>
            {guestPages.map(({ href, labelKey }) => (
              <LocalizedLink
                key={href}
                href={href}
                className={cn(buttonVariants({ variant: href === "/auth/login" ? "ghost" : "solid" }), "h-9 px-4")}
              >
                {t(labelKey)}
              </LocalizedLink>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}

function NavigationHint() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className={styles.pending} /> : null;
}

// CSS chooses the initial icon and accessible label before React hydrates.
function ThemeToggle() {
  const { resolvedTheme, chooseTheme } = useAppearance();
  const { t } = useI18n();
  return (
    <Button
      type="button"
      iconOnly
      variant="ghost"
      className="size-9"
      onClick={() => chooseTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <span className={styles.toDark} title={t("theme.dark")}>
        <Moon size={18} aria-hidden /><span className="sr-only">{t("theme.dark")}</span>
      </span>
      <span className={styles.toLight} title={t("theme.light")}>
        <Sun size={19} aria-hidden /><span className="sr-only">{t("theme.light")}</span>
      </span>
    </Button>
  );
}

function initialsFor(value: string) {
  return value.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
}
