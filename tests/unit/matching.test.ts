import { describe, expect, it } from "vitest";
import { runDeterministicMatching } from "@/services/matching.service";
import type { LineItem, PurchaseOrder } from "@/types/domain";

const po1021: PurchaseOrder & { items: LineItem[] } = {
  id: "00000000-0000-0000-0000-000000000201",
  organization_id: "00000000-0000-0000-0000-000000000001",
  vendor_id: "00000000-0000-0000-0000-000000000101",
  po_number: "PO-1021",
  order_date: "2026-11-01",
  delivery_date: "2026-11-15",
  payment_terms: "Net 30",
  currency: "INR",
  subtotal: 12000,
  tax_amount: 2160,
  total_amount: 14160,
  status: "approved",
  is_synthetic: true,
  created_at: "2026-11-01T00:00:00.000Z",
  items: [
    {
      item_description: "Precision Aluminum Bracket",
      quantity: 100,
      unit_price: 120,
      tax_rate: 18,
      line_total: 12000,
    },
  ],
};

describe("Deterministic Financial Matching Engine", () => {
  it("flags Alpha Components INV-2041 unit price mismatch (₹5/unit, ₹500 total merchandise variance)", () => {
    const exceptions = runDeterministicMatching({
      invoice: {
        invoice_number: "INV-2041",
        vendor_id: po1021.vendor_id,
        currency: "INR",
        subtotal: 12500,
        tax_amount: 2250,
        total_amount: 14750,
        payment_terms: "Net 30",
        po_number_raw: "PO-1021",
        items: [
          {
            item_description: "Precision Aluminum Bracket",
            quantity: 100,
            unit_price: 125,
            tax_rate: 18,
            line_total: 12500,
          },
        ],
      },
      purchaseOrder: po1021,
      existingInvoiceNumbersForVendor: [],
    });

    expect(exceptions).toHaveLength(1);
    expect(exceptions[0].exception_type).toBe("unit_price_mismatch");
    expect(exceptions[0].variance).toBe(500);
    expect(exceptions[0].source_evidence.unit_variance).toBe(5);
  });

  it("matches cleanly when invoice aligns with PO-1021", () => {
    const exceptions = runDeterministicMatching({
      invoice: {
        invoice_number: "INV-2040",
        vendor_id: po1021.vendor_id,
        currency: "INR",
        subtotal: 12000,
        tax_amount: 2160,
        total_amount: 14160,
        payment_terms: "Net 30",
        po_number_raw: "PO-1021",
        items: [
          {
            item_description: "Precision Aluminum Bracket",
            quantity: 100,
            unit_price: 120,
            tax_rate: 18,
            line_total: 12000,
          },
        ],
      },
      purchaseOrder: po1021,
      existingInvoiceNumbersForVendor: [],
    });

    expect(exceptions).toHaveLength(0);
  });

  it("detects duplicate invoice numbers case-insensitively", () => {
    const exceptions = runDeterministicMatching({
      invoice: {
        invoice_number: "inv-2041",
        vendor_id: po1021.vendor_id,
        currency: "INR",
        subtotal: 12000,
        tax_amount: 2160,
        total_amount: 14160,
        payment_terms: "Net 30",
        items: po1021.items,
      },
      purchaseOrder: po1021,
      existingInvoiceNumbersForVendor: ["INV-2041"],
    });

    expect(exceptions.some((e) => e.exception_type === "duplicate_invoice")).toBe(true);
  });

  it("detects missing PO reference, currency mismatch, quantity mismatch, and unexpected line item", () => {
    const missingPo = runDeterministicMatching({
      invoice: {
        invoice_number: "INV-9001",
        vendor_id: po1021.vendor_id,
        currency: "INR",
        subtotal: 12000,
        tax_amount: 2160,
        total_amount: 14160,
        po_number_raw: "PO-MISSING",
        items: po1021.items,
      },
      purchaseOrder: null,
      existingInvoiceNumbersForVendor: [],
    });
    expect(missingPo[0].exception_type).toBe("missing_po_reference");

    const currencyMismatch = runDeterministicMatching({
      invoice: {
        invoice_number: "INV-9002",
        vendor_id: po1021.vendor_id,
        currency: "USD",
        subtotal: 12000,
        tax_amount: 2160,
        total_amount: 14160,
        items: po1021.items,
      },
      purchaseOrder: po1021,
      existingInvoiceNumbersForVendor: [],
    });
    expect(currencyMismatch[0].exception_type).toBe("currency_mismatch");

    const qtyAndUnexpected = runDeterministicMatching({
      invoice: {
        invoice_number: "INV-9003",
        vendor_id: po1021.vendor_id,
        currency: "INR",
        subtotal: 14000,
        tax_amount: 2520,
        total_amount: 16520,
        items: [
          {
            item_description: "Precision Aluminum Bracket",
            quantity: 110,
            unit_price: 120,
            tax_rate: 18,
            line_total: 13200,
          },
          {
            item_description: "Unapproved Handling Fee",
            quantity: 1,
            unit_price: 800,
            tax_rate: 18,
            line_total: 800,
          },
        ],
      },
      purchaseOrder: po1021,
      existingInvoiceNumbersForVendor: [],
    });
    expect(qtyAndUnexpected.some((e) => e.exception_type === "quantity_mismatch")).toBe(true);
    expect(qtyAndUnexpected.some((e) => e.exception_type === "unexpected_line_item")).toBe(true);
  });

  it("respects configurable price tolerance percentage", () => {
    const exceptions = runDeterministicMatching({
      invoice: {
        invoice_number: "INV-TOL",
        vendor_id: po1021.vendor_id,
        currency: "INR",
        subtotal: 12500,
        tax_amount: 2250,
        total_amount: 14750,
        items: [
          {
            item_description: "Precision Aluminum Bracket",
            quantity: 100,
            unit_price: 125,
            tax_rate: 18,
            line_total: 12500,
          },
        ],
      },
      purchaseOrder: po1021,
      existingInvoiceNumbersForVendor: [],
      tolerances: { priceTolerancePct: 5, amountTolerance: 600 },
    });

    expect(exceptions).toHaveLength(0);
  });
});
