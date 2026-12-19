import { describe, expect, it, vi, beforeEach } from "vitest";
import { validateServerEnv } from "@/lib/config/env";
import { withTimeout } from "@/lib/security/logger";
import { runDeterministicMatching } from "@/services/matching.service";
import type { LineItem, PurchaseOrder } from "@/types/domain";

const poSample: PurchaseOrder & { items: LineItem[] } = {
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

describe("System reliability & config validation", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.HINDSIGHT_API_KEY;
    delete process.env.HINDSIGHT_BASE_URL;
    delete process.env.GROQ_API_KEY;
  });

  it("reports missing_configuration when no env vars are set", () => {
    const status = validateServerEnv();
    expect(status.supabase).toBe("missing_configuration");
    expect(status.hindsight).toBe("missing_configuration");
    expect(status.groq).toBe("missing_configuration");
  });

  it("flags invalid_configuration for partial Supabase config or malformed URL", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-url";
    process.env.HINDSIGHT_API_KEY = "test-key-value";
    process.env.HINDSIGHT_BASE_URL = "bad-url";
    process.env.GROQ_API_KEY = "short";

    const status = validateServerEnv();
    expect(status.supabase).toBe("invalid_configuration");
    expect(status.hindsight).toBe("invalid_configuration");
    expect(status.groq).toBe("invalid_configuration");
    expect(status.issues.length).toBeGreaterThanOrEqual(3);
  });

  it("rejects slow external operations via withTimeout", async () => {
    const slow = new Promise((resolve) => setTimeout(() => resolve("late"), 200));
    await expect(withTimeout(slow, 20, "Test op")).rejects.toThrow("timed out");
  });

  it("detects subtotal_mismatch when declared subtotal differs from computed lines", () => {
    const exceptions = runDeterministicMatching({
      invoice: {
        invoice_number: "INV-SUB-1",
        vendor_id: poSample.vendor_id,
        currency: "INR",
        subtotal: 12500, // Declared wrong subtotal vs computed 12000
        tax_amount: 2160,
        total_amount: 14660,
        payment_terms: "Net 30",
        po_number_raw: "PO-1021",
        items: poSample.items,
      },
      purchaseOrder: poSample,
      existingInvoiceNumbersForVendor: [],
    });

    expect(exceptions.some((e) => e.exception_type === "subtotal_mismatch")).toBe(true);
  });
});
