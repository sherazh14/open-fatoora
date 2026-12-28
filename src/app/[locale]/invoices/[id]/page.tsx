import { getSession } from "@/lib/auth";
import { redirect } from "@/i18n/navigation";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CreditNoteButton } from "./credit-note-button";
import { PrintButton } from "./print-button";
import { decodeQr } from "fawtara";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!(await getSession())) redirect({ href: "/login", locale });
  const t = await getTranslations("ledger");
  const invoice = await prisma.invoice.findUnique({ where: { id }, include: { lines: true } });
  if (!invoice) notFound();
  let qr: Record<string, string> = {};
  if (invoice.qrTlv) {
    try {
      const d = decodeQr(invoice.qrTlv);
      qr = {
        sellerName: d.sellerName ?? "",
        vatNumber: d.vatNumber ?? "",
        timestamp: d.timestamp ?? "",
        total: d.total ?? "",
        vatTotal: d.vatTotal ?? "",
      };
    } catch {
      qr = { error: "Could not decode QR" };
    }
  }
  let zatca: unknown = null;
  try {
    zatca = invoice.zatcaResponse ? JSON.parse(invoice.zatcaResponse) : null;
  } catch {
    zatca = invoice.zatcaResponse;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{invoice.number}</h1>
        <div className="flex gap-2 no-print">
          <a className="rounded-lg border px-3 py-2 text-sm" href={`/api/invoices/${invoice.id}/pdf`}>
            {t("pdf")}
          </a>
          <PrintButton label={t("print")} />
          {invoice.typeCode !== "381" ? <CreditNoteButton id={invoice.id} label={t("refund")} /> : null}
        </div>
      </div>
      <div className="receipt space-y-2 rounded-2xl border bg-white p-6">
        <p>
          {invoice.kind} · {invoice.typeCode} · {invoice.status}
        </p>
        <p>Total SAR {invoice.taxInclusive} (VAT {invoice.vatAmount})</p>
        <ul className="text-sm">
          {invoice.lines.map((l) => (
            <li key={l.id}>
              {l.name} × {l.quantity} = {l.lineTotal}
            </li>
          ))}
        </ul>
      </div>
      <section>
        <h2 className="mb-2 font-semibold">Decoded TLV QR</h2>
        <pre className="overflow-auto rounded-xl bg-zinc-950 p-4 text-xs text-zinc-100">{JSON.stringify(qr, null, 2)}</pre>
      </section>
      <section>
        <h2 className="mb-2 font-semibold">ZATCA response</h2>
        <pre className="overflow-auto rounded-xl bg-zinc-950 p-4 text-xs text-zinc-100">
          {JSON.stringify(zatca, null, 2)}
        </pre>
      </section>
    </div>
  );
}
