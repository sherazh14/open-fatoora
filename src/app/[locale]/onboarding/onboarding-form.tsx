"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Seller } from "@prisma/client";

export function OnboardingForm({
  seller,
  onboarded,
  hasCsr,
  dryRun,
}: {
  seller: Seller | null;
  onboarded: boolean;
  hasCsr: boolean;
  dryRun: boolean;
}) {
  const t = useTranslations("onboarding");
  const [otp, setOtp] = useState("123456");
  const [log, setLog] = useState("");
  const [busy, setBusy] = useState(false);

  async function call(step: "csr" | "complete") {
    setBusy(true);
    const res = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ step, otp }),
    });
    const data = await res.json();
    setLog(JSON.stringify(data, null, 2));
    setBusy(false);
    if (res.ok && step === "complete") location.reload();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="max-w-2xl text-sm text-zinc-600">{t("intro")}</p>
      {dryRun ? <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm">{t("dryRun")}</p> : null}
      {onboarded ? <p className="rounded-lg bg-emerald-100 px-3 py-2 text-sm">{t("ready")}</p> : null}
      <Card className="space-y-2 text-sm">
        <p>
          <strong>{seller?.nameAr}</strong> / {seller?.nameEn}
        </p>
        <p>VAT {seller?.vatNumber}</p>
        <p>
          CR {seller?.crNumber} · {seller?.city}
        </p>
        <p>Environment: {seller?.environment}</p>
        <p>CSR: {hasCsr ? "generated" : "not yet"}</p>
      </Card>
      <div className="flex max-w-md flex-col gap-3">
        <Input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder={t("otp")} />
        <Button disabled={busy} variant="outline" onClick={() => call("csr")}>
          {t("generateCsr")}
        </Button>
        <Button disabled={busy} onClick={() => call("complete")}>
          {t("complete")}
        </Button>
      </div>
      {log ? (
        <pre className="overflow-auto rounded-xl bg-zinc-950 p-4 text-xs text-zinc-100">{log}</pre>
      ) : null}
    </div>
  );
}
