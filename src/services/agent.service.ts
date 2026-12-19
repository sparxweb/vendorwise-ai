import { randomUUID } from "crypto";
import { formatCurrency } from "@/lib/financial/money";
import {
  getExceptionById,
  getInvoiceById,
  getVendorById,
  listExceptions,
  listInvoices,
  recordMemoryEvent,
} from "@/services/repository.service";
import { recallVendorMemories } from "@/services/hindsight.service";
import { generateAgentReasoning } from "@/services/groq.service";
import type { AuthContext } from "@/lib/auth/context";
import type { AgentStructuredResponse, RecalledMemory } from "@/types/domain";

export interface AgentQueryInput {
  query: string;
  vendor_id?: string | null;
  invoice_id?: string | null;
  exception_id?: string | null;
}

export interface AgentQueryResult {
  response: AgentStructuredResponse;
  recalled_memories: RecalledMemory[];
  bank_id: string;
  error_detail?: string;
}

/**
 * Vendor Intelligence Agent pipeline:
 * 1. Collect authoritative current invoice / PO / exception evidence.
 * 2. Recall relevant historical memories from Hindsight (scoped to org + vendor).
 * 3. Construct hardened reasoning context and call Groq.
 * 4. Validate response with Zod (or honestly return structured fallback with status).
 */
export async function runVendorIntelligenceAgent(
  ctx: AuthContext,
  input: AgentQueryInput
): Promise<AgentQueryResult> {
  const currentEvidence: string[] = [];
  const sourceReferences: string[] = [];

  let targetVendorId = input.vendor_id ?? null;
  let targetVendorName: string | null = null;

  if (input.exception_id) {
    const exc = await getExceptionById(ctx, input.exception_id);
    if (exc) {
      sourceReferences.push(`Exception: ${exc.exception_type} (${exc.id.slice(0, 8)})`);
      currentEvidence.push(
        `Current open/recorded exception: ${exc.exception_type} — ${exc.description}`
      );
      if (exc.expected_value || exc.observed_value) {
        currentEvidence.push(
          `Expected: ${exc.expected_value ?? "N/A"} | Observed: ${exc.observed_value ?? "N/A"}`
        );
      }
      if (exc.invoice) {
        targetVendorId = targetVendorId ?? exc.invoice.vendor_id;
        targetVendorName = exc.invoice.vendor?.vendor_name ?? null;
        sourceReferences.push(`Invoice: ${exc.invoice.invoice_number}`);
        if (exc.invoice.purchase_order) {
          sourceReferences.push(`PO: ${exc.invoice.purchase_order.po_number}`);
        }
      }
    }
  }

  if (input.invoice_id) {
    const invBundle = await getInvoiceById(ctx, input.invoice_id);
    if (invBundle) {
      const { invoice, purchaseOrder, exceptions } = invBundle;
      targetVendorId = targetVendorId ?? invoice.vendor_id;
      targetVendorName = targetVendorName ?? invoice.vendor?.vendor_name ?? null;
      sourceReferences.push(`Invoice: ${invoice.invoice_number}`);
      currentEvidence.push(
        `Invoice ${invoice.invoice_number} total: ${formatCurrency(invoice.total_amount, invoice.currency)} (subtotal ${formatCurrency(invoice.subtotal, invoice.currency)}, status: ${invoice.processing_status}).`
      );
      if (purchaseOrder) {
        sourceReferences.push(`PO: ${purchaseOrder.po_number}`);
        currentEvidence.push(
          `Linked PO ${purchaseOrder.po_number} total: ${formatCurrency(purchaseOrder.total_amount, purchaseOrder.currency)} (subtotal ${formatCurrency(purchaseOrder.subtotal, purchaseOrder.currency)}, payment terms: ${purchaseOrder.payment_terms}).`
        );
      } else {
        currentEvidence.push("No linked Purchase Order found for this invoice.");
      }
      for (const exc of exceptions) {
        currentEvidence.push(`Deterministic mismatch: ${exc.exception_type} — ${exc.description}`);
      }
    }
  }

  if (targetVendorId) {
    const vendor = await getVendorById(ctx, targetVendorId);
    if (vendor) {
      targetVendorName = vendor.vendor_name;
      sourceReferences.push(`Vendor: ${vendor.vendor_name} (${vendor.vendor_code})`);
      const vendorInvoices = await listInvoices(ctx, vendor.id);
      const vendorExceptions = await listExceptions(ctx, { vendorId: vendor.id });
      currentEvidence.push(
        `Vendor ${vendor.vendor_name} currently has ${vendorInvoices.length} invoice(s) and ${vendorExceptions.length} recorded exception(s) in this organization.`
      );
      for (const ve of vendorExceptions.slice(0, 3)) {
        currentEvidence.push(
          `Local DB exception on ${ve.invoice?.invoice_number ?? "invoice"}: ${ve.exception_type} (status: ${ve.status}, expected: ${ve.expected_value ?? "N/A"}, observed: ${ve.observed_value ?? "N/A"}).`
        );
      }
    }
  }

  // Recall relevant memories from Hindsight
  const recallResult = await recallVendorMemories(
    ctx.hindsightBankId,
    input.query,
    targetVendorId && targetVendorName
      ? { vendorId: targetVendorId, vendorName: targetVendorName }
      : undefined
  );

  // Record recall attempt in ledger when targeting a vendor
  if (targetVendorId) {
    await recordMemoryEvent(ctx, {
      vendor_id: targetVendorId,
      source_invoice_id: input.invoice_id ?? null,
      source_exception_id: input.exception_id ?? null,
      source_resolution_id: null,
      hindsight_bank_id: ctx.hindsightBankId,
      hindsight_operation_reference: recallResult.reference ?? null,
      idempotency_key: `recall:${ctx.organizationId}:${randomUUID()}`,
      event_type: "recall",
      retain_status: recallResult.status,
      summary: `Recall query: ${input.query.slice(0, 140)}`,
      error_message: recallResult.ok ? null : recallResult.error ?? null,
    });
  }

  const recalledMemories = recallResult.data ?? [];
  const memoryTexts = recalledMemories.map((m) => m.text);

  // Call Groq with hardened context & Zod validation
  const llmResult = await generateAgentReasoning({
    userQuery: input.query,
    currentEvidence,
    historicalMemories: memoryTexts,
    sourceReferences,
    memoryStatus: recallResult.status,
  });

  if (llmResult.status === "completed" && llmResult.payload) {
    return {
      response: {
        ...llmResult.payload,
        memory_status: recallResult.status,
        llm_status: "completed",
      },
      recalled_memories: recalledMemories,
      bank_id: ctx.hindsightBankId,
    };
  }

  // Honest deterministic fallback when Groq is unconfigured or fails — never fabricate AI output
  return {
    response: {
      current_findings:
        currentEvidence.length > 0
          ? currentEvidence
          : ["No invoice, purchase order, or vendor record was attached to this query."],
      historical_evidence:
        memoryTexts.length > 0
          ? memoryTexts
          : [
              recallResult.status === "unconfigured"
                ? "Persistent memory is unconfigured (HINDSIGHT_API_KEY missing)."
                : recallResult.status === "no_relevant_memories"
                ? "No relevant historical memories were returned by Hindsight for this vendor."
                : `Persistent memory unavailable (${recallResult.status}).`,
            ],
      source_references: sourceReferences,
      possible_interpretation:
        llmResult.status === "unconfigured"
          ? "LLM reasoning is unconfigured (GROQ_API_KEY missing). Deterministic evidence and real Hindsight recall status are displayed above."
          : `LLM reasoning failed (${llmResult.error ?? "unknown error"}). Deterministic evidence is displayed above.`,
      recommended_action:
        "Review the current invoice against its authoritative purchase order and any recalled historical evidence before recording a human resolution in the Exception Center.",
      uncertainty:
        "Historical vendor exceptions are contextual evidence only, not proof that a new invoice is incorrect.",
      human_approval_required: true,
      memory_status: recallResult.status,
      llm_status: llmResult.status,
    },
    recalled_memories: recalledMemories,
    bank_id: ctx.hindsightBankId,
    error_detail: llmResult.error || recallResult.error,
  };
}
