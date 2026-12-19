import { describe, expect, it } from "vitest";
import {
  ensureOrganizationBank,
  recallVendorMemories,
  retainVendorResolution,
} from "@/services/hindsight.service";

const hasLiveCredentials = Boolean(process.env.HINDSIGHT_API_KEY);

describe.skipIf(!hasLiveCredentials)("Live Hindsight Cloud integration", () => {
  it("creates org bank, retains a confirmed exception, and recalls it in a fresh call", async () => {
    const bankId = `vendorwise-test-${Date.now()}`;
    const bankRes = await ensureOrganizationBank(bankId, "VENDORWISE Integration Test");
    expect(bankRes.ok).toBe(true);

    const retainRes = await retainVendorResolution({
      bankId,
      vendorName: "Alpha Components",
      vendorId: "vendor-alpha-test",
      invoiceNumber: "INV-2041",
      poNumber: "PO-1021",
      exceptionType: "unit_price_mismatch",
      description: "Unit price INR 125 exceeded PO INR 120 by INR 5 per unit.",
      expectedValue: "INR 120.00 / unit",
      observedValue: "INR 125.00 / unit",
      decision: "vendor_clarification_requested",
      explanation: "Requested vendor verification before approving invoice.",
      eventDate: new Date().toISOString(),
      idempotencyKey: `integration-test:${Date.now()}`,
    });
    expect(retainRes.ok).toBe(true);
    expect(retainRes.status).toBe("retain_successful");

    const recallRes = await recallVendorMemories(
      bankId,
      "Has Alpha Components previously submitted a pricing discrepancy?",
      { vendorId: "vendor-alpha-test", vendorName: "Alpha Components" }
    );
    expect(recallRes.ok).toBe(true);
    expect((recallRes.data ?? []).length).toBeGreaterThan(0);
  });
});
