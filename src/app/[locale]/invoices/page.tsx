import { getSession } from "@/lib/auth";
import { redirect } from "@/i18n/navigation";
import { prisma } from "@/lib/db";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";

function tone(status: string) {
  if (status === "CLEARED" || status === "REPORTED") return "green" as const;
  if (status === "FAILED") return "red" as const;
  if (status === "WARNING") return "amber" as const;
  return "zinc" as const;
}

export default async function LedgerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!(await getSession())) redirect({ href: "/login", locale });
  const t = await getTranslations("ledger");
  const invoices = await prisma.invoice.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">{t("title")}</h1>
      {invoices.length === 0 ? <p className="text-zinc-500">{t("empty")}</p> : null}
      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-start">
            <tr>
              <th className="p-3">#</th>
              <th className="p-3">Type</th>
              <th className="p-3">Status</th>
              <th className="p-3">Total</th>
              <th className="p-3">Date</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id} className="border-t">
                <td className="p-3">
                  <Link href={`/invoices/${inv.id}`} className="text-emerald-800 underline">
                    {inv.number}
                  </Link>
                </td>
                <td className="p-3">
                  {inv.kind} {inv.typeCode}
                </td>
                <td className="p-3">
                  <Badge tone={tone(inv.status)}>{inv.status}</Badge>
                </td>
                <td className="p-3">{inv.taxInclusive}</td>
                <td className="p-3">{inv.createdAt.toISOString().slice(0, 19)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
