import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ThemeProvider } from "next-themes";
import { SiteFooter } from "@/components/layout/site-footer";
import { AppProviders } from "@/components/providers/app-providers";
import { createTranslator } from "@/lib/i18n/translate";
import { isLocale, locales, type Locale } from "@/lib/i18n/config";
import { brandFont, displayFont, monoFont, sansFont } from "../fonts/fonts";
import "../globals.css";

type RootLayoutProps = Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>;

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: RootLayoutProps): Promise<Metadata> {
  const { locale: value } = await params;
  if (!isLocale(value)) notFound();
  const t = createTranslator(value);
  return {
    title: t("meta.title"),
    description: t("meta.description"),
  };
}

export default async function RootLayout({ children, params }: RootLayoutProps) {
  const { locale: value } = await params;
  if (!isLocale(value)) notFound();
  const locale: Locale = value;

  return (
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${displayFont.variable} ${sansFont.variable} ${monoFont.variable} ${brandFont.variable}`}
    >
      <body>
        <ThemeProvider attribute="data-theme" storageKey="soj.theme" defaultTheme="system" disableTransitionOnChange>
          <AppProviders locale={locale}>
            <div className="soj-app flex min-h-dvh flex-col">
              {children}
              <SiteFooter />
            </div>
          </AppProviders>
        </ThemeProvider>
      </body>
    </html>
  );
}
