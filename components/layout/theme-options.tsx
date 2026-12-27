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
    <fieldset>
      <legend className="text-xl font-semibold">{t("auth.settings.appearance")}</legend>
      <p className="mt-1.5 text-sm text-soj-muted">{t("auth.settings.preferenceScope")}</p>
      <div className="mt-6 grid grid-cols-3 gap-3">
        {themeOptions.map(({ value, icon: Icon }) => (
          <label
            key={value}
            className="relative grid cursor-pointer justify-items-start gap-4 rounded-soj-lg border border-soj-line p-4 text-sm font-medium transition-colors hover:bg-soj-surface has-checked:border-soj-accent has-checked:bg-soj-accent/5 has-checked:text-soj-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-soj-accent"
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
            {theme === value && <Check className="absolute right-3 top-3" size={17} aria-hidden />}
            {t(`auth.settings.${value}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
