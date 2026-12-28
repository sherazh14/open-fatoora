import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LocaleSwitch } from "./locale-switch";

export async function Shell({ children }: { children: React.ReactNode }) {
  const t = await getTranslations();
  const links = [
    { href: "/", label: t("nav.pos") },
    { href: "/invoices", label: t("nav.invoices") },
    { href: "/onboarding", label: t("nav.onboarding") },
    { href: "/settings", label: t("nav.settings") },
  ] as const;
  return (
    <div className="min-h-full bg-stone-50">
      <header className="sticky top-0 z-10 border-b border-emerald-900/10 bg-emerald-950 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div>
            <p className="text-sm font-semibold">{t("app.name")}</p>
            <p className="text-xs text-emerald-100/80">{t("app.tagline")}</p>
          </div>
          <nav className="flex flex-wrap items-center gap-3 text-sm">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="hover:underline">
                {l.label}
              </Link>
            ))}
            <LocaleSwitch />
            <form action="/api/auth/logout" method="post">
              <button type="submit" className="text-xs text-emerald-100/80 hover:text-white">
                {t("nav.logout")}
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
