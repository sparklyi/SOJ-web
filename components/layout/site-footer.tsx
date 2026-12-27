import { ArrowUpRight, CodeXml, MessageSquareText } from "@/components/icons";
import { getServerTranslator } from "@/lib/i18n/server";

const repository = "https://github.com/sparklyi/SOJ-web";

export async function SiteFooter() {
  const t = await getServerTranslator();

  return (
    <footer className="border-t border-soj-line/80" aria-label={t("footer.label")}>
      <div className="soj-container flex flex-wrap items-center justify-between gap-4 py-5 text-[13px] text-soj-muted">
        <p>{t("footer.copyright", { year: new Date().getFullYear() })}</p>
        <div className="flex items-center gap-6">
          <a className="inline-flex items-center gap-2 hover:text-soj-accent" href={repository} rel="noreferrer" target="_blank">
            <CodeXml aria-hidden size={16} />{t("footer.source")}<ArrowUpRight aria-hidden size={13} />
          </a>
          <a className="inline-flex items-center gap-2 hover:text-soj-accent" href={`${repository}/issues`} rel="noreferrer" target="_blank">
            <MessageSquareText aria-hidden size={15} />{t("footer.issues")}<ArrowUpRight aria-hidden size={13} />
          </a>
        </div>
      </div>
    </footer>
  );
}
