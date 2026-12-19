import {
  recordMemoryEvent,
  recordResolution,
  writeAuditLog,
} from "@/services/repository.service";
import {
  ensureOrganizationBank,
  retainVendorResolution,
  type HindsightOperationResult,
} from "@/services/hindsight.service";
import type { AuthContext } from "@/lib/auth/context";
import type {
  ExceptionResolution,
  InvoiceException,
  ResolutionDecision,
  VendorMemoryEvent,
} from "@/types/domain";

export interface ResolveWithMemoryResult {
  resolution: ExceptionResolution;
  exception: InvoiceException;
  memory: HindsightOperationResult<{ content: string }>;
  memoryEvent: VendorMemoryEvent;
}

/**
 * Full human-in-the-loop exception resolution workflow:
 * 1. Persist the human decision & explanation in DB.
 * 2. Write immutable audit log.
 * 3. Provision organization Hindsight bank idempotently.
 * 4. Retain concise operational memory in Hindsight (with idempotency key).
 * 5. Record honest outcome in vendor_memory_events.
 */
export async function resolveExceptionAndRetainMemory(
  ctx: AuthContext,
  exceptionId: string,
  input: { decision: ResolutionDecision; explanation: string }
): Promise<ResolveWithMemoryResult> {
  // 1. Persist resolution and audit log first
  const { resolution, exception } = await recordResolution(ctx, exceptionId, input);

  const vendorId = exception.invoice?.vendor_id || "unknown-vendor";
  const vendorName = exception.invoice?.vendor?.vendor_name || "Unknown Vendor";
  const invoiceNumber = exception.invoice?.invoice_number || exception.invoice_id;
  const poNumber = exception.invoice?.purchase_order?.po_number || null;
  const idempotencyKey = `retain:${ctx.organizationId}:${resolution.id}`;

  // 2. Ensure org bank exists idempotently
  await ensureOrganizationBank(ctx.hindsightBankId, ctx.organization.name);

  // 3. Retain in Hindsight (only after human confirmation)
  const memory = await retainVendorResolution({
    bankId: ctx.hindsightBankId,
    vendorName,
    vendorId,
    invoiceNumber,
    poNumber,
    exceptionType: exception.exception_type,
    description: exception.description,
    expectedValue: exception.expected_value,
    observedValue: exception.observed_value,
    decision: input.decision,
    explanation: input.explanation,
    eventDate: resolution.created_at,
    idempotencyKey,
  });

  // 4. Persist honest ledger event (with payload_snapshot for safe idempotent retry)
  const memoryEvent = await recordMemoryEvent(ctx, {
    vendor_id: vendorId,
    source_invoice_id: exception.invoice_id,
    source_exception_id: exception.id,
    source_resolution_id: resolution.id,
    hindsight_bank_id: ctx.hindsightBankId,
    hindsight_operation_reference: memory.reference ?? null,
    idempotency_key: idempotencyKey,
    event_type: "retain",
    retain_status: memory.status,
    summary: `${vendorName} — ${invoiceNumber} (${exception.exception_type}): ${input.decision}`,
    error_message: memory.ok ? null : memory.error ?? null,
    attempt_count: 1,
    last_attempted_at: new Date().toISOString(),
    payload_snapshot: {
      bankId: ctx.hindsightBankId,
      vendorName,
      vendorId,
      invoiceNumber,
      poNumber,
      exceptionType: exception.exception_type,
      description: exception.description,
      expectedValue: exception.expected_value,
      observedValue: exception.observed_value,
      decision: input.decision,
      explanation: input.explanation,
      eventDate: resolution.created_at,
      idempotencyKey,
    },
  });

  await writeAuditLog(ctx, {
    action: "memory.retain_attempted",
    entity_type: "vendor_memory_event",
    entity_id: memoryEvent.id,
    metadata: {
      bank_id: ctx.hindsightBankId,
      status: memory.status,
      vendor_id: vendorId,
      invoice_number: invoiceNumber,
    },
  });

  return { resolution, exception, memory, memoryEvent };
}
