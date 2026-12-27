import { LocalizedLink } from "@/components/i18n/localized-link";
import { PageShell } from "@/components/layout/page-shell";
import { Dial } from "@/features/home/dial";
import { getServerTranslator } from "@/lib/i18n/server";
import { AuthForm, type AuthMode } from "./auth-form";

export async function AuthPage({ mode }: { mode: AuthMode }) {
  const t = await getServerTranslator();
  const register = mode === "register";
  return (
    <PageShell className="py-6">
      <div className="soj-panel m-auto grid w-full max-w-[990px] grid-cols-2 overflow-hidden">
        <div className="relative grid content-center justify-items-center gap-6 overflow-hidden border-r border-soj-line bg-soj-surface/70 p-8 text-center">
          <Dial showClock={false} />
          <p className="relative grid gap-2 text-[15px] text-soj-muted">
            <span className="soj-display text-4xl text-soj-text">Sundial</span>
            {t("home.statement")}
          </p>
        </div>
        <div className="my-auto grid gap-6 px-[clamp(36px,4vw,64px)] py-[clamp(32px,5vh,56px)]">
          <header className="grid gap-2">
            <h1 className="text-3xl font-semibold">{t(`auth.${mode}.title`)}</h1>
            <p className="text-sm leading-6 text-soj-muted">{t(`auth.${mode}.description`)}</p>
          </header>
          <AuthForm mode={mode} />
          <p className="text-center text-sm text-soj-muted">
            {t(register ? "auth.form.registerFooter" : "auth.form.loginFooter")}{" "}
            <LocalizedLink
              href={register ? "/auth/login" : "/auth/register"}
              className="ml-1 font-medium text-soj-accent hover:underline"
            >
              {t(register ? "auth.form.login" : "auth.form.createAccount")}
            </LocalizedLink>
          </p>
        </div>
      </div>
    </PageShell>
  );
}
