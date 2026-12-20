// The root layout (task 019: moved into [locale]). Every website URL starts with the language (/en/…, /fr/…),
// so this layout knows it and puts it in <html lang>. The API (src/app/api) is outside [locale]: route handlers
// need no layout, and /api/events keeps its ?language= parameter.
import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Geist, Geist_Mono } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Analytics } from "@/components/analytics";
import { ClickAnalytics } from "@/components/click-analytics";
import { MarksProvider } from "@/components/marks/marks-context";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeScript } from "@/components/theme-script";
import { routing } from "@/i18n/routing";
import "../globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// one static shell per language, built at `npm run build` (required by Cache Components for a root param)
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, tTitle] = await Promise.all([getTranslations("metadata"), getTranslations("siteTitle")]);
  const site = tTitle("all");
  return {
    // the list's own title follows the category filter (events/page.tsx); other pages: "<page> · Events in Belgium"
    // (in the site's language: "Se connecter · Événements en Belgique")
    title: { default: site, template: `%s · ${site}` },
    // task 037: the ticket logo (public/, from docs/design/ticket-logo-teal.svg), the same in every language
    icons: { icon: { url: "/icon.svg", type: "image/svg+xml" }, apple: "/apple-icon.png" },
    description: t("description"),
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    // suppressHydrationWarning: <ThemeScript> adds data-theme to <html> before React starts (this element only)
    <html lang={locale} suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ThemeScript />
        {/* gives Client Components (filters, language button, …) the language and the strings */}
        <NextIntlClientProvider>
          <SiteHeader />
          {/* the marks tapped in this tab: the events list shows them, the profile's artist lists replace them */}
          <MarksProvider>{children}</MarksProvider>
          <SiteFooter />
        </NextIntlClientProvider>
        {/* visitor statistics (task 034); <Suspense>: the variables are read per request, the rest stays static */}
        <ClickAnalytics />
        <Suspense fallback={null}>
          <Analytics />
        </Suspense>
      </body>
    </html>
  );
}
