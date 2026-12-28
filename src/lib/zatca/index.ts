import {
  GENESIS_PIH,
  InvoiceValidationError,
  ZatcaApiError,
  ZatcaClient,
  computeTotals,
  createCsr,
  decodeQr,
  encodeQr,
  generateKeyPair,
  signInvoice,
  type Buyer,
  type DocumentType,
  type InvoiceInput,
  type InvoiceKind,
  type InvoiceLineInput,
  type SignedInvoice,
} from "fawtara";
import { randomUUID } from "node:crypto";
import { prisma } from "../db";
import { decryptSecret, encryptSecret } from "../crypto";
import { riyadhNow } from "../utils";
import { mapEnvironment, toFawtaraSeller } from "./map";
import { SANDBOX_BUYER, SANDBOX_SELLER } from "./sandbox";
import { buildInvoicePdf } from "../pdf";
import { dispatchWebhook } from "../webhooks";

export { decodeQr, encodeQr, computeTotals, GENESIS_PIH };

export type LineDraft = {
  name: string;
  quantity: number | string;
  unitPrice: number | string;
};

function dryRun(): boolean {
  return process.env.ZATCA_DRY_RUN === "1" || process.env.ZATCA_DRY_RUN === "true";
}

function nextNumber(kind: InvoiceKind, type: DocumentType, icv: number): string {
  const prefix = type === "credit-note" ? "CN" : type === "debit-note" ? "DN" : kind === "simplified" ? "SIM" : "STD";
  return `${prefix}-${String(icv).padStart(6, "0")}`;
}

async function loadContext() {
  const seller = await prisma.seller.findUnique({ where: { id: "default" }, include: { egs: true } });
  if (!seller) throw new Error("Seller is not configured. Run the database seed.");
  return { seller, egs: seller.egs };
}

function signerFromEgs(egs: NonNullable<Awaited<ReturnType<typeof loadContext>>["egs"]>) {
  const privateKey = decryptSecret(egs.encryptedPrivateKey);
  const certificate = egs.productionCsid
    ? decryptSecret(egs.productionCsid)
    : egs.complianceCsid
      ? decryptSecret(egs.complianceCsid)
      : "";
  if (!certificate) throw new Error("EGS is not onboarded. Complete the Fatoora wizard first.");
  return { privateKey, certificate };
}

function productionCreds(egs: NonNullable<Awaited<ReturnType<typeof loadContext>>["egs"]>) {
  if (!egs.productionCsid || !egs.productionSecret) {
    throw new Error("Production CSID is missing.");
  }
  return {
    binarySecurityToken: decryptSecret(egs.productionCsid),
    secret: decryptSecret(egs.productionSecret),
  };
}

export async function generateCsrForSeller(otpIgnored?: string) {
  const { seller, egs } = await loadContext();
  const keys = generateKeyPair();
  const serial = egs?.serialNumber ?? `1-OpenFatoora|2-1.0.0|3-${randomUUID()}`;
  const csr = createCsr({
    privateKey: keys.privateKey,
    environment: mapEnvironment(seller.environment),
    commonName: egs?.commonName ?? "Open-Fatoora-POS-001",
    serialNumber: serial,
    vatNumber: seller.vatNumber,
    organizationName: seller.nameEn,
    organizationUnit: egs?.organizationUnit ?? seller.city,
    invoiceTypes: "both",
    address: `${seller.city}, ${seller.street} ${seller.buildingNumber}`,
    industry: seller.industry,
  });

  const saved = await prisma.egsUnit.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      sellerId: seller.id,
      commonName: "Open-Fatoora-POS-001",
      serialNumber: serial,
      organizationUnit: seller.city,
      encryptedPrivateKey: encryptSecret(keys.privateKey),
      csrPem: csr.pem,
      csrBase64: csr.base64,
    },
    update: {
      encryptedPrivateKey: encryptSecret(keys.privateKey),
      csrPem: csr.pem,
      csrBase64: csr.base64,
      serialNumber: serial,
      complianceCsid: null,
      complianceSecret: null,
      complianceRequestId: null,
      productionCsid: null,
      productionSecret: null,
      productionRequestId: null,
      onboardedAt: null,
      icv: 0,
      pih: null,
    },
  });

  return { csrPem: csr.pem, csrBase64: csr.base64, egsId: saved.id };
}

function sampleDocs(seller: ReturnType<typeof toFawtaraSeller>): InvoiceInput[] {
  const { issueDate, issueTime } = riyadhNow();
  const line: InvoiceLineInput[] = [{ name: "Sample item", quantity: 1, unitPrice: "10.00" }];
  const base = { issueDate, issueTime, seller, pih: GENESIS_PIH };
  return [
    { ...base, kind: "simplified", type: "invoice", number: "CMP-S-INV", icv: 1, lines: line },
    {
      ...base,
      kind: "simplified",
      type: "credit-note",
      number: "CMP-S-CN",
      icv: 2,
      billingReference: "CMP-S-INV",
      noteReason: "Refund",
      lines: line,
    },
    {
      ...base,
      kind: "simplified",
      type: "debit-note",
      number: "CMP-S-DN",
      icv: 3,
      billingReference: "CMP-S-INV",
      noteReason: "Price adjustment",
      lines: line,
    },
    {
      ...base,
      kind: "standard",
      type: "invoice",
      number: "CMP-T-INV",
      icv: 4,
      supplyDate: issueDate,
      paymentMeansCode: "10",
      buyer: SANDBOX_BUYER,
      lines: line,
    },
    {
      ...base,
      kind: "standard",
      type: "credit-note",
      number: "CMP-T-CN",
      icv: 5,
      supplyDate: issueDate,
      paymentMeansCode: "10",
      billingReference: "CMP-T-INV",
      noteReason: "Refund",
      buyer: SANDBOX_BUYER,
      lines: line,
    },
    {
      ...base,
      kind: "standard",
      type: "debit-note",
      number: "CMP-T-DN",
      icv: 6,
      supplyDate: issueDate,
      paymentMeansCode: "10",
      billingReference: "CMP-T-INV",
      noteReason: "Price adjustment",
      buyer: SANDBOX_BUYER,
      lines: line,
    },
  ];
}

export async function completeOnboarding(otp: string) {
  const { seller, egs } = await loadContext();
  if (!egs?.csrBase64) {
    await generateCsrForSeller();
  }
  const fresh = await prisma.egsUnit.findUniqueOrThrow({ where: { id: "default" } });
  const privateKey = decryptSecret(fresh.encryptedPrivateKey);
  const env = mapEnvironment(seller.environment);

  if (dryRun()) {
    const fake = encryptSecret(`dry-run-csid-${randomUUID()}`);
    const fakeSecret = encryptSecret(`dry-run-secret-${randomUUID()}`);
    await prisma.egsUnit.update({
      where: { id: "default" },
      data: {
        complianceCsid: fake,
        complianceSecret: fakeSecret,
        complianceRequestId: "dry-run",
        productionCsid: fake,
        productionSecret: fakeSecret,
        productionRequestId: "dry-run",
        onboardedAt: new Date(),
        icv: 0,
        pih: GENESIS_PIH,
      },
    });
    await prisma.auditEvent.create({
      data: { action: "onboarding.dry_run", detail: JSON.stringify({ otpUsed: Boolean(otp), env }) },
    });
    return { dryRun: true, checks: [] as { number: string; accepted: boolean; status?: string }[] };
  }

  const zatca = new ZatcaClient({ environment: env });
  const compliance = await zatca.requestComplianceCsid({ csr: fresh.csrBase64!, otp: otp || "123456" });
  await prisma.egsUnit.update({
    where: { id: "default" },
    data: {
      complianceCsid: encryptSecret(compliance.binarySecurityToken),
      complianceSecret: encryptSecret(compliance.secret),
      complianceRequestId: compliance.requestId,
    },
  });

  const signer = { certificate: compliance.binarySecurityToken, privateKey };
  const checks: { number: string; accepted: boolean; status?: string; errors?: unknown }[] = [];
  for (const doc of sampleDocs(toFawtaraSeller(seller))) {
    const signed = signInvoice(doc, signer);
    const result = await zatca.checkCompliance(compliance, signed);
    checks.push({
      number: doc.number,
      accepted: result.accepted,
      status: result.status,
      errors: result.validationResults.errorMessages,
    });
    if (!result.accepted) {
      throw new Error(`Compliance check failed for ${doc.number}: ${JSON.stringify(result.validationResults.errorMessages)}`);
    }
  }

  const production = await zatca.requestProductionCsid(compliance, compliance.requestId);
  await prisma.egsUnit.update({
    where: { id: "default" },
    data: {
      productionCsid: encryptSecret(production.binarySecurityToken),
      productionSecret: encryptSecret(production.secret),
      productionRequestId: production.requestId,
      onboardedAt: new Date(),
      icv: 0,
      pih: GENESIS_PIH,
    },
  });
  await prisma.auditEvent.create({
    data: { action: "onboarding.complete", detail: JSON.stringify({ env, checks }) },
  });
  return { dryRun: false, checks };
}

export async function issueInvoice(opts: {
  kind: InvoiceKind;
  type?: DocumentType;
  lines: LineDraft[];
  buyer?: Buyer;
  customerId?: string;
  billingReference?: string;
  noteReason?: string;
  paymentMeansCode?: "10" | "30" | "42" | "48" | "1";
}) {
  const type = opts.type ?? "invoice";
  const { seller, egs } = await loadContext();
  if (!egs?.onboardedAt) throw new Error("Complete ZATCA onboarding before issuing invoices.");

  const icv = egs.icv + 1;
  const { issueDate, issueTime } = riyadhNow();
  const number = nextNumber(opts.kind, type, icv);
  const input: InvoiceInput = {
    kind: opts.kind,
    type,
    number,
    issueDate,
    issueTime,
    icv,
    pih: egs.pih ?? GENESIS_PIH,
    seller: toFawtaraSeller(seller),
    buyer: opts.buyer,
    lines: opts.lines.map((l) => ({
      name: l.name,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
    })),
    supplyDate: opts.kind === "standard" ? issueDate : undefined,
    paymentMeansCode: opts.kind === "standard" ? (opts.paymentMeansCode ?? "10") : undefined,
    billingReference: opts.billingReference,
    noteReason: opts.noteReason,
  };

  let signed: SignedInvoice;
  try {
    if (dryRun()) {
      signed = {
        xml: `<?xml version="1.0"?><!-- dry-run ${number} -->`,
        invoiceHash: Buffer.from(`dry-${number}-${icv}`).toString("base64"),
        uuid: randomUUID(),
        totals: computeTotals(input),
        warnings: [],
        signature: "dry-run",
        qr: encodeQr({
          sellerName: seller.nameEn,
          vatNumber: seller.vatNumber,
          timestamp: `${issueDate}T${issueTime}Z`,
          total: computeTotals(input).taxInclusive,
          vatTotal: computeTotals(input).vat,
          invoiceHash: Buffer.from(`dry-${number}`).toString("base64"),
        }),
      };
    } else {
      signed = signInvoice(input, signerFromEgs(egs));
    }
  } catch (err) {
    if (err instanceof InvoiceValidationError) {
      throw new Error(err.issues.map((i) => `${i.code}: ${i.message}`).join("; "));
    }
    throw err;
  }

  const typeCode = type === "credit-note" ? "381" : type === "debit-note" ? "383" : "388";
  let status = "DRAFT";
  let zatcaStatus: string | undefined;
  let zatcaResponse: unknown = { dryRun: dryRun() };
  let xml = signed.xml;

  if (!dryRun()) {
    const zatca = new ZatcaClient({ environment: mapEnvironment(seller.environment) });
    const creds = productionCreds(egs);
    try {
      const result =
        opts.kind === "simplified"
          ? await zatca.reportInvoice(creds, signed)
          : await zatca.clearInvoice(creds, signed);
      zatcaResponse = result.body;
      zatcaStatus = result.status;
      if (result.clearedInvoice) xml = result.clearedInvoice;
      status = result.accepted
        ? opts.kind === "simplified"
          ? "REPORTED"
          : "CLEARED"
        : "FAILED";
      if (result.accepted && result.httpStatus === 202) status = "WARNING";
    } catch (err) {
      status = "FAILED";
      zatcaResponse = err instanceof ZatcaApiError ? { status: err.status, body: err.body, message: err.message } : { message: String(err) };
    }
  } else {
    status = opts.kind === "simplified" ? "REPORTED" : "CLEARED";
    zatcaStatus = status;
  }

  const pdfBytes = await buildInvoicePdf({
    sellerName: seller.nameAr,
    sellerNameEn: seller.nameEn,
    vatNumber: seller.vatNumber,
    invoiceNumber: number,
    kind: opts.kind,
    typeCode,
    issueDate,
    issueTime,
    lines: signed.totals.lines.map((l, i) => ({
      name: opts.lines[i]?.name ?? `Line ${i + 1}`,
      quantity: String(opts.lines[i]?.quantity ?? "1"),
      unitPrice: String(opts.lines[i]?.unitPrice ?? "0"),
      vat: l.vat,
      total: l.total,
    })),
    taxExclusive: signed.totals.taxExclusive,
    vat: signed.totals.vat,
    taxInclusive: signed.totals.taxInclusive,
    qrTlv: signed.qr,
    xml,
  });

  const invoice = await prisma.$transaction(async (tx) => {
    const created = await tx.invoice.create({
      data: {
        number,
        uuid: signed.uuid,
        typeCode,
        kind: opts.kind,
        status,
        customerId: opts.customerId,
        customerVat: opts.buyer?.vatNumber,
        customerName: opts.buyer?.name,
        billingReference: opts.billingReference,
        noteReason: opts.noteReason,
        taxExclusive: signed.totals.taxExclusive,
        vatAmount: signed.totals.vat,
        taxInclusive: signed.totals.taxInclusive,
        invoiceHash: signed.invoiceHash,
        qrTlv: signed.qr,
        signedXml: xml,
        zatcaResponse: JSON.stringify(zatcaResponse),
        zatcaStatus,
        pdfBytes: Buffer.from(pdfBytes),
        lines: {
          create: opts.lines.map((l, i) => ({
            name: l.name,
            quantity: String(l.quantity),
            unitPrice: String(l.unitPrice),
            lineTotal: signed.totals.lines[i]?.total ?? "0",
            vatAmount: signed.totals.lines[i]?.vat ?? "0",
          })),
        },
      },
      include: { lines: true },
    });
    await tx.egsUnit.update({
      where: { id: "default" },
      data: { icv, pih: signed.invoiceHash },
    });
    await tx.auditEvent.create({
      data: { action: `invoice.${status.toLowerCase()}`, detail: JSON.stringify({ number, status, zatcaStatus }) },
    });
    return created;
  });

  const event =
    status === "CLEARED" ? "invoice.cleared" : status === "REPORTED" ? "invoice.reported" : status === "FAILED" ? "invoice.failed" : "invoice.warning";
  await dispatchWebhook(event, {
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    qr: invoice.qrTlv,
    hash: invoice.invoiceHash,
  });

  return invoice;
}

export async function issueCreditNote(invoiceId: string, reason: string) {
  const original = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: { lines: true } });
  if (!original) throw new Error("Invoice not found");
  if (original.typeCode === "381") throw new Error("Cannot credit a credit note");
  return issueInvoice({
    kind: original.kind as InvoiceKind,
    type: "credit-note",
    billingReference: original.number,
    noteReason: reason || "Refund",
    customerId: original.customerId ?? undefined,
    buyer: original.customerVat
      ? {
          name: original.customerName ?? "Customer",
          vatNumber: original.customerVat,
          address: SANDBOX_BUYER.address,
        }
      : undefined,
    lines: original.lines.map((l) => ({
      name: l.name,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
    })),
  });
}

export { SANDBOX_SELLER };
