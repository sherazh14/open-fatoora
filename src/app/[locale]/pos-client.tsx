"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { GENESIS_PIH, computeTotals } from "fawtara";
import { SANDBOX_BUYER, SANDBOX_SELLER } from "@/lib/zatca/sandbox";

type Product = { id: string; sku: string; nameAr: string; nameEn: string; unitPrice: string };
type Customer = { id: string; nameAr: string; nameEn: string; vatNumber: string | null };

export function PosClient({
  locale,
  onboarded,
  products,
  customers,
}: {
  locale: string;
  onboarded: boolean;
  products: Product[];
  customers: Customer[];
}) {
  const t = useTranslations("pos");
  const router = useRouter();
  const [kind, setKind] = useState<"simplified" | "standard">("simplified");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [buyerVat, setBuyerVat] = useState(customers[0]?.vatNumber ?? "");
  const [buyerName, setBuyerName] = useState(customers[0]?.nameEn ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const lines = useMemo(
    () =>
      products
        .filter((p) => (qty[p.id] ?? 0) > 0)
        .map((p) => ({
          name: locale === "ar" ? p.nameAr : p.nameEn,
          quantity: qty[p.id],
          unitPrice: p.unitPrice,
        })),
    [products, qty, locale],
  );

  const totals = useMemo(() => {
    if (lines.length === 0) return { taxExclusive: "0.00", vat: "0.00", taxInclusive: "0.00" };
    try {
      const { issueDate } = { issueDate: "2026-12-28" };
      return computeTotals({
        kind,
        number: "PREVIEW",
        issueDate,
        issueTime: "12:00:00",
        icv: 1,
        pih: GENESIS_PIH,
        seller: SANDBOX_SELLER,
        buyer:
          kind === "standard"
            ? {
                name: buyerName || "Buyer",
                vatNumber: buyerVat || "300000000000003",
                address: SANDBOX_BUYER.address,
              }
            : undefined,
        lines,
        supplyDate: kind === "standard" ? issueDate : undefined,
        paymentMeansCode: kind === "standard" ? "10" : undefined,
      });
    } catch {
      return { taxExclusive: "—", vat: "—", taxInclusive: "—" };
    }
  }, [lines, kind, buyerName, buyerVat]);

  async function checkout() {
    if (!onboarded || lines.length === 0) return;
    setBusy(true);
    setMessage("");
    const res = await fetch("/api/pos/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind,
        lines,
        buyer:
          kind === "standard"
            ? { name: buyerName, vatNumber: buyerVat, customerId: customers.find((c) => c.vatNumber === buyerVat)?.id }
            : undefined,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error ?? "Failed");
      return;
    }
    router.push(`/invoices/${data.id}`);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <div className="flex gap-2">
            <Button variant={kind === "simplified" ? "default" : "outline"} onClick={() => setKind("simplified")}>
              {t("b2c")}
            </Button>
            <Button variant={kind === "standard" ? "default" : "outline"} onClick={() => setKind("standard")}>
              {t("b2b")}
            </Button>
          </div>
        </div>
        {!onboarded ? <p className="mb-4 rounded-lg bg-amber-100 px-3 py-2 text-sm">{t("needOnboard")}</p> : null}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {products.map((p) => (
            <button
              key={p.id}
              type="button"
              className="rounded-2xl border border-zinc-200 bg-white p-4 text-start shadow-sm hover:border-emerald-700"
              onClick={() => setQty((q) => ({ ...q, [p.id]: (q[p.id] ?? 0) + 1 }))}
            >
              <p className="font-medium">{locale === "ar" ? p.nameAr : p.nameEn}</p>
              <p className="text-sm text-zinc-500">SAR {p.unitPrice}</p>
              {(qty[p.id] ?? 0) > 0 ? <p className="mt-2 text-sm text-emerald-800">× {qty[p.id]}</p> : null}
            </button>
          ))}
        </div>
      </div>
      <Card className="h-fit">
        <h2 className="mb-3 font-semibold">{t("cart")}</h2>
        {lines.length === 0 ? <p className="text-sm text-zinc-500">{t("empty")}</p> : null}
        <ul className="space-y-2 text-sm">
          {lines.map((l) => (
            <li key={l.name} className="flex justify-between">
              <span>
                {l.name} × {l.quantity}
              </span>
              <span>{l.unitPrice}</span>
            </li>
          ))}
        </ul>
        {kind === "standard" ? (
          <div className="mt-4 space-y-2">
            <Input placeholder={t("buyerName")} value={buyerName} onChange={(e) => setBuyerName(e.target.value)} />
            <Input placeholder={t("buyerVat")} value={buyerVat} onChange={(e) => setBuyerVat(e.target.value)} />
          </div>
        ) : null}
        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <dt>{t("subtotal")}</dt>
            <dd>{totals.taxExclusive}</dd>
          </div>
          <div className="flex justify-between">
            <dt>{t("vat")}</dt>
            <dd>{totals.vat}</dd>
          </div>
          <div className="flex justify-between font-semibold">
            <dt>{t("total")}</dt>
            <dd>{totals.taxInclusive}</dd>
          </div>
        </dl>
        <Button className="mt-4 w-full" disabled={!onboarded || busy || lines.length === 0} onClick={checkout}>
          {t("checkout")}
        </Button>
        {message ? <p className="mt-2 text-sm text-red-700">{message}</p> : null}
      </Card>
    </div>
  );
}
