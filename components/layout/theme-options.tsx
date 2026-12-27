"use client";

import { Check, Monitor, Moon, Sun } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { useAppearance } from "./use-appearance";

const themeOptions = [
  { value: "light", icon: Sun },
  { value: "dark", icon: Moon },
  { value: "system", icon: Monitor },
] as const;

export function ThemeOptions() {
  const { t } = useI18n();
  const { theme, chooseTheme } = useAppearance();

  return (
    <fieldset className="min-w-0">
      <legend className="text-xl font-semibold">{t("auth.settings.appearance")}</legend>
      <div className="mt-4 grid grid-cols-3 gap-2 sm:mt-6 sm:gap-3">
        {themeOptions.map(({ value, icon: Icon }) => (
          <label
            key={value}
            className="relative grid cursor-pointer justify-items-start gap-4 rounded-soj-lg border border-soj-line p-2 text-sm font-medium sm:p-4 transition-colors hover:bg-soj-surface has-checked:border-soj-accent has-checked:bg-soj-accent/5 has-checked:text-soj-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-soj-accent"
          >
            <input
              type="radio"
              name="theme"
              className="sr-only"
              value={value}
              checked={theme === value}
              onChange={() => chooseTheme(value)}
            />
            <Icon size={24} aria-hidden />
            {theme === value && <Check className="absolute right-1.5 top-1.5 sm:right-3 sm:top-3" size={17} aria-hidden />}
            {t(`auth.settings.${value}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
