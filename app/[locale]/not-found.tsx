import { LocalizedLink } from "@/components/i18n/localized-link";
import { ArrowLeft, Layers } from "@/components/icons";
import { CommandLaunch } from "@/components/layout/command-menu";
import { PageShell } from "@/components/layout/page-shell";
import { SundialMark } from "@/components/soj/sundial-mark";
import { buttonVariants } from "@/components/ui/button";
import { getServerTranslator } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getServerTranslator();
  return (
    <PageShell>
      <section className="m-auto grid max-w-lg justify-items-center gap-5 text-center">
        <div className="soj-display inline-flex items-center gap-1 text-[124px] [--display-size:124px] text-soj-accent" aria-hidden>
          4<SundialMark size={108} className="h-[.88em] w-[.88em]" />4
        </div>
        <div className="grid gap-2">
          <h1 className="text-3xl font-semibold"><span className="sr-only">404 · </span>{t("page.notFound")}</h1>
          <p className="text-soj-muted">{t("page.notFoundHelp")}</p>
        </div>
        <CommandLaunch className="mt-3 w-full justify-start bg-soj-bg-raised text-sm shadow-xs [&_kbd]:ml-auto [&_kbd]:text-xs" />
        <div className="flex items-center gap-3">
          <LocalizedLink href="/" className={buttonVariants({ variant: "ghost" })}>
            <ArrowLeft size={16} />{t("page.home")}
          </LocalizedLink>
          <LocalizedLink href="/problems" className={buttonVariants()}>
            <Layers size={16} />{t("home.exploreProblems")}
          </LocalizedLink>
        </div>
      </section>
    </PageShell>
  );
}
