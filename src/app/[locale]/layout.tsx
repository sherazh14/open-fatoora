import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, Geist } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { getSession } from "@/lib/auth";
import { Shell } from "@/components/shell";

const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-arabic",
});

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "Open Fatoora",
  description: "MIT-licensed ZATCA Phase 2 web POS by Sheraz",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as "ar" | "en")) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  const dir = locale === "ar" ? "rtl" : "ltr";
  const session = await getSession();

  return (
    <html lang={locale} dir={dir} className={`${arabic.variable} ${geist.variable} h-full`}>
      <body className="min-h-full font-sans antialiased">
        <NextIntlClientProvider messages={messages}>
          {session ? <Shell>{children}</Shell> : children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
