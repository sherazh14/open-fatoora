import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { issueInvoice } from "@/lib/zatca";
import { prisma } from "@/lib/db";
import { SANDBOX_BUYER } from "@/lib/zatca/sandbox";
import { isValidVat } from "@/lib/utils";

export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  try {
    let buyer = undefined;
    if (body.kind === "standard") {
      const vat = String(body.buyer?.vatNumber ?? "");
      if (!isValidVat(vat)) return NextResponse.json({ error: "Buyer VAT must be 15 digits starting and ending with 3" }, { status: 400 });
      const customer = body.buyer?.customerId
        ? await prisma.customer.findUnique({ where: { id: body.buyer.customerId } })
        : await prisma.customer.findFirst({ where: { vatNumber: vat } });
      buyer = {
        name: body.buyer?.name || customer?.nameEn || "Buyer",
        vatNumber: vat,
        address: customer
          ? {
              street: customer.street ?? SANDBOX_BUYER.address?.street,
              buildingNumber: customer.buildingNumber ?? SANDBOX_BUYER.address?.buildingNumber,
              additionalNumber: customer.additionalNumber ?? SANDBOX_BUYER.address?.additionalNumber,
              district: customer.district ?? SANDBOX_BUYER.address?.district,
              city: customer.city ?? SANDBOX_BUYER.address?.city,
              postalCode: customer.postalCode ?? SANDBOX_BUYER.address?.postalCode,
              countryCode: "SA",
            }
          : SANDBOX_BUYER.address,
      };
    }
    const invoice = await issueInvoice({
      kind: body.kind === "standard" ? "standard" : "simplified",
      lines: body.lines,
      buyer,
      customerId: body.buyer?.customerId,
    });
    return NextResponse.json({ id: invoice.id, number: invoice.number, status: invoice.status, qr: invoice.qrTlv });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}
