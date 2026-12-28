"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

export function LocaleSwitch() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const next = locale === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      className="rounded-lg border border-zinc-300 px-2 py-1 text-xs"
      onClick={() => router.replace(pathname, { locale: next })}
    >
      {next === "en" ? "EN" : "عربي"}
    </button>
  );
}
