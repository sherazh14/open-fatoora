import { describe, expect, it } from "vitest";
import { GENESIS_PIH, computeTotals, decodeQr, encodeQr } from "fawtara";
import { isValidVat } from "./utils";
import { SANDBOX_SELLER } from "./zatca/sandbox";

describe("VAT number", () => {
  it("accepts ZATCA sandbox VAT", () => {
    expect(isValidVat("399999999900003")).toBe(true);
  });
  it("rejects short numbers", () => {
    expect(isValidVat("399999999")).toBe(false);
  });
});

describe("VAT 15% totals", () => {
  it("computes 15% on a 100 SAR line", () => {
    const totals = computeTotals({
      kind: "simplified",
      number: "T-1",
      issueDate: "2026-12-28",
      issueTime: "10:00:00",
      icv: 1,
      pih: GENESIS_PIH,
      seller: SANDBOX_SELLER,
      lines: [{ name: "Item", quantity: 1, unitPrice: "100.00" }],
    });
    expect(totals.taxExclusive).toBe("100.00");
    expect(totals.vat).toBe("15.00");
    expect(totals.taxInclusive).toBe("115.00");
  });
});

describe("TLV QR", () => {
  it("round-trips Phase 2 tags 1-6", () => {
    const payload = encodeQr({
      sellerName: "Open Fatoora Test Company",
      vatNumber: "399999999900003",
      timestamp: "2026-12-28T10:00:00Z",
      total: "115.00",
      vatTotal: "15.00",
      invoiceHash: "abc",
    });
    const decoded = decodeQr(payload);
    expect(decoded.sellerName).toBe("Open Fatoora Test Company");
    expect(decoded.vatNumber).toBe("399999999900003");
    expect(decoded.total).toBe("115.00");
    expect(decoded.vatTotal).toBe("15.00");
    expect(decoded.invoiceHash).toBe("abc");
  });
});
