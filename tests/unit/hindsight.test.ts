import { describe, expect, it, vi, beforeEach } from "vitest";
import { deriveOrganizationBankId } from "@/lib/security/guards";
import {
  buildOperationalMemoryContent,
  recallVendorMemories,
  retainVendorResolution,
} from "@/services/hindsight.service";

describe("Hindsight memory service", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    delete process.env.HINDSIGHT_API_KEY;
  });

  it("derives deterministic organization-scoped bank IDs", () => {
    expect(deriveOrganizationBankId("00000000-0000-0000-0000-000000000001")).toBe(
      "vendorwise-org-00000000-0000-0000-0000-000000000001"
    );
    expect(deriveOrganizationBankId("org-1", "vendorwise-org-starkven-demo")).toBe(
      "vendorwise-org-starkven-demo"
    );
  });

  it("formats concise operational memory without secrets", () => {
    const content = buildOperationalMemoryContent({
      bankId: "vendorwise-org-demo",
      vendorName: "Alpha Components",
      vendorId: "vendor_001",
      invoiceNumber: "INV-2041",
      poNumber: "PO-1021",
      exceptionType: "unit_price_mismatch",
      description: "Invoice unit price exceeded approved purchase-order unit price.",
      expectedValue: "INR 120.00 / unit",
      observedValue: "INR 125.00 / unit",
      decision: "vendor_clarification_requested",
      explanation: "Requested vendor verification before release.",
      eventDate: "2026-12-19T10:00:00.000Z",
      idempotencyKey: "retain:org:res-1",
    });

    expect(content).toContain("Vendor: Alpha Components");
    expect(content).toContain("Source invoice: INV-2041");
    expect(content).toContain("Source purchase order: PO-1021");
    expect(content).toContain("INR 125.00 / unit");
  });

  it("honestly reports unconfigured status when HINDSIGHT_API_KEY is missing", async () => {
    const retainRes = await retainVendorResolution({
      bankId: "vendorwise-org-demo",
      vendorName: "Alpha Components",
      vendorId: "vendor_001",
      invoiceNumber: "INV-2041",
      poNumber: "PO-1021",
      exceptionType: "unit_price_mismatch",
      description: "Price mismatch",
      expectedValue: "INR 120",
      observedValue: "INR 125",
      decision: "vendor_clarification_requested",
      explanation: "Requested vendor verification",
      eventDate: "2026-12-19T10:00:00.000Z",
      idempotencyKey: "retain:org:res-2",
    });
    expect(retainRes.ok).toBe(false);
    expect(retainRes.status).toBe("unconfigured");

    const recallRes = await recallVendorMemories("vendorwise-org-demo", "price mismatch");
    expect(recallRes.ok).toBe(false);
    expect(recallRes.status).toBe("unconfigured");
    expect(recallRes.data).toEqual([]);
  });
});
