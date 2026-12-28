"use client";

import { useRouter } from "@/i18n/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CreditNoteButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="danger"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await fetch(`/api/invoices/${id}/credit-note`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reason: "Refund" }),
        });
        const data = await res.json();
        setBusy(false);
        if (res.ok) router.push(`/invoices/${data.id}`);
        else alert(data.error ?? "Failed");
      }}
    >
      {label}
    </Button>
  );
}
