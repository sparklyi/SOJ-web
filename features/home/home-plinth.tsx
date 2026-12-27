import { ArrowRight, Braces, CodeXml, Layers, Send, Sunrise } from "@/components/icons";
import { CountUp } from "@/components/fx/count-up";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { buttonVariants } from "@/components/ui/button";
import { getServerLocale, getServerTranslator } from "@/lib/i18n/server";
import { cn } from "@/lib/ui/cn";
import type { SiteFacts } from "./api";
import { Dial } from "./dial";
import { JoinUs } from "./join-us";
import styles from "./home-plinth.module.css";

export async function HomePlinth({ facts }: { facts: SiteFacts }) {
  const [t, locale] = await Promise.all([getServerTranslator(), getServerLocale()]);
  const readings = [
    { label: t("home.facts.problems"), value: facts.problems, icon: Layers },
    { label: t("home.facts.submissions"), value: facts.submissions, icon: Send },
    { label: t("home.facts.languages"), value: facts.languages, icon: Braces },
  ];

  return (
    <section className={styles.home} data-home-plinth aria-labelledby="sundial-title">
      <div className={cn("soj-container", styles.hero)}>
        <div className={styles.intro}>
          <h1 className={styles.title} id="sundial-title">
            <span className={styles.word}>Sundial</span>
            <span className={styles.category}><Sunrise aria-hidden size={22} />{t("home.plinth.category")}</span>
          </h1>
          <p className={styles.lead}>{t("home.plinth.lead")}</p>
          <div className={styles.actions}>
            <LocalizedLink href="/problems" className={cn(buttonVariants({ size: "lg" }), styles.primary)}>
              {t("home.exploreProblems")}<ArrowRight aria-hidden size={19} />
            </LocalizedLink>
            <LocalizedLink href="/playground" className={cn(buttonVariants({ variant: "outline", size: "lg" }), styles.secondary)}>
              <CodeXml aria-hidden size={19} />{t("home.playground")}
            </LocalizedLink>
          </div>
        </div>
        <Dial />
      </div>
      <div className={cn("soj-container", styles.plate)}>
        <dl className={styles.readings}>
          {readings.map(({ label, value, icon: Icon }) => (
            <div key={label} className={styles.reading}>
              <dt><Icon size={23} strokeWidth={1.8} aria-hidden />{label}</dt>
              <dd><CountUp value={value} locale={locale} duration={800} /></dd>
            </div>
          ))}
        </dl>
        <JoinUs />
      </div>
    </section>
  );
}
