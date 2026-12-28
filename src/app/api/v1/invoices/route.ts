import { NextRequest, NextResponse } from "next/server";
import { requireApiKey } from "@/lib/api-auth";
import { issueInvoice } from "@/lib/zatca";
import { isValidVat } from "@/lib/utils";
import { SANDBOX_BUYER } from "@/lib/zatca/sandbox";

export async function POST(req: NextRequest) {
  if (!(await requireApiKey(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  try {
    const kind = body.kind === "standard" ? "standard" : "simplified";
    if (kind === "standard" && !isValidVat(String(body.buyer?.vatNumber ?? ""))) {
      return NextResponse.json({ error: "Invalid buyer VAT" }, { status: 400 });
    }
    const invoice = await issueInvoice({
      kind,
      lines: body.lines,
      buyer:
        kind === "standard"
          ? {
              name: body.buyer.name,
              vatNumber: body.buyer.vatNumber,
              address: body.buyer.address ?? SANDBOX_BUYER.address,
            }
          : undefined,
    });
    const base = process.env.APP_URL ?? "http://localhost:3000";
    return NextResponse.json({
      id: invoice.id,
      number: invoice.number,
      uuid: invoice.uuid,
      status: invoice.status,
      zatcaStatus: invoice.zatcaStatus,
      hash: invoice.invoiceHash,
      qr: invoice.qrTlv,
      pdfUrl: `${base}/api/v1/invoices/${invoice.id}/pdf`,
      xml: invoice.signedXml,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}
