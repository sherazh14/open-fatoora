import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

export async function buildInvoicePdf(input: {
  sellerName: string;
  sellerNameEn: string;
  vatNumber: string;
  invoiceNumber: string;
  kind: string;
  typeCode: string;
  issueDate: string;
  issueTime: string;
  lines: { name: string; quantity: string; unitPrice: string; vat: string; total: string }[];
  taxExclusive: string;
  vat: string;
  taxInclusive: string;
  qrTlv: string;
  xml: string;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let y = 800;

  const title =
    input.typeCode === "381"
      ? "Credit note (381)"
      : input.kind === "simplified"
        ? "Simplified tax invoice (B2C)"
        : "Standard tax invoice (B2B)";

  page.drawText("Open Fatoora", { x: 48, y, size: 18, font: bold, color: rgb(0.05, 0.35, 0.28) });
  y -= 22;
  page.drawText(title, { x: 48, y, size: 12, font: bold });
  y -= 28;
  page.drawText(`Seller: ${input.sellerNameEn}`, { x: 48, y, size: 10, font });
  y -= 14;
  page.drawText(`VAT: ${input.vatNumber}`, { x: 48, y, size: 10, font });
  y -= 14;
  page.drawText(`Invoice: ${input.invoiceNumber}    ${input.issueDate} ${input.issueTime}`, {
    x: 48,
    y,
    size: 10,
    font,
  });
  y -= 28;
  page.drawText("Item                         Qty     Price      VAT       Total", {
    x: 48,
    y,
    size: 9,
    font: bold,
  });
  y -= 14;
  for (const line of input.lines) {
    const name = line.name.slice(0, 28).padEnd(28, " ");
    page.drawText(
      `${name} ${String(line.quantity).padStart(4)}  ${line.unitPrice.padStart(8)}  ${line.vat.padStart(8)}  ${line.total.padStart(8)}`,
      { x: 48, y, size: 9, font },
    );
    y -= 14;
  }
  y -= 10;
  page.drawText(`Subtotal (excl. VAT): SAR ${input.taxExclusive}`, { x: 48, y, size: 10, font });
  y -= 14;
  page.drawText(`VAT 15%: SAR ${input.vat}`, { x: 48, y, size: 10, font });
  y -= 14;
  page.drawText(`Total: SAR ${input.taxInclusive}`, { x: 48, y, size: 12, font: bold });

  const png = await QRCode.toBuffer(input.qrTlv, { type: "png", margin: 1, width: 160 });
  const qrImage = await doc.embedPng(png);
  page.drawImage(qrImage, { x: 390, y: 620, width: 140, height: 140 });
  page.drawText("ZATCA TLV QR", { x: 410, y: 605, size: 8, font });

  page.drawText("Unofficial community software. Not affiliated with ZATCA.", {
    x: 48,
    y: 40,
    size: 8,
    font,
    color: rgb(0.4, 0.4, 0.4),
  });

  const xmlBytes = new TextEncoder().encode(input.xml);
  await doc.attach(xmlBytes, `${input.invoiceNumber}.xml`, {
    mimeType: "application/xml",
    description: "Signed UBL 2.1 invoice XML",
    creationDate: new Date(),
  });

  return doc.save();
}
