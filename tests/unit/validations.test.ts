import { describe, expect, it } from "vitest";
import {
  agentStructuredOutputSchema,
  createInvoiceSchema,
  resolveExceptionSchema,
} from "@/lib/validations/schemas";

describe("Zod validation schemas", () => {
  it("requires human_approval_required to strictly equal true on agent output", () => {
    const invalid = agentStructuredOutputSchema.safeParse({
      current_findings: ["Price mismatch of INR 500"],
      historical_evidence: [],
      source_references: ["INV-2041"],
      possible_interpretation: "Vendor increased unit price",
      recommended_action: "Request vendor verification",
      uncertainty: "Possible undocumented price revision",
      human_approval_required: false,
    });
    expect(invalid.success).toBe(false);
  });

  it("requires a meaningful explanation when resolving an exception", () => {
    const tooShort = resolveExceptionSchema.safeParse({
      decision: "vendor_clarification_requested",
      explanation: "ok",
    });
    expect(tooShort.success).toBe(false);

    const valid = resolveExceptionSchema.safeParse({
      decision: "vendor_clarification_requested",
      explanation: "Requested written pricing confirmation from Alpha Components against PO-1021.",
    });
    expect(valid.success).toBe(true);
  });

  it("validates invoice payloads strictly", () => {
    const bad = createInvoiceSchema.safeParse({
      vendor_id: "not-a-uuid",
      invoice_number: "",
      invoice_date: "19-12-2026",
      items: [],
    });
    expect(bad.success).toBe(false);
  });
});
