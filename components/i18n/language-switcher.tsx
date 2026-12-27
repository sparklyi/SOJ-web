"use client";

import { usePathname, useRouter } from "next/navigation";
import { Check, Languages } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { IconButton } from "@/components/ui/icon-button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { localeCookieName, localeLabels, locales, type Locale } from "@/lib/i18n/config";
import { localizePath } from "@/lib/i18n/routing";
import { useGuardedNavigation } from "./localized-link";

export function LanguageSwitcher({ expanded = false }: { expanded?: boolean }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const guard = useGuardedNavigation();
  const { locale, t } = useI18n();

  function handleChange(nextLocale: Locale) {
    document.cookie = `${localeCookieName}=${nextLocale}; Max-Age=31536000; Path=/; SameSite=Lax`;
    const query = window.location.search;
    const hash = window.location.hash;
    router.replace(`${localizePath(nextLocale, pathname)}${query}${hash}`, { scroll: false });
  }

  return (
    <Select value={locale} onValueChange={(value) => guard(() => handleChange(value as Locale))}>
      {expanded ? (
        <SelectTrigger className="w-44" aria-label={t("auth.settings.language")}>
          {localeLabels[locale]}
        </SelectTrigger>
      ) : (
        <SelectTrigger
          asChild
          className="h-9 w-9 shrink-0 justify-center gap-0 border-transparent bg-transparent px-0 text-soj-muted shadow-none hover:border-transparent hover:bg-soj-surface hover:text-soj-text"
        >
          <IconButton label={t("language.switcher")}>
            <Languages aria-hidden size={18} />
          </IconButton>
        </SelectTrigger>
      )}
      <SelectContent align="end">
        {locales.map((item) => (
          <SelectItem key={item} value={item}>
            <span className="flex items-center justify-between gap-6">
              <span>{localeLabels[item]}</span>
              {item === locale ? <Check aria-hidden className="h-3.5 w-3.5" /> : null}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
