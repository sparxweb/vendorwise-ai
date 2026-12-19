import { HindsightClient } from "@vectorize-io/hindsight-client";
import { getServerEnv, isHindsightConfigured } from "@/config/app";
import { sanitizeUntrustedText } from "@/lib/security/guards";
import { logServerEvent, withTimeout } from "@/lib/security/logger";
import type { HindsightOperationStatus, RecalledMemory } from "@/types/domain";

const HINDSIGHT_TIMEOUT_MS = 12_000;

export interface HindsightRetainInput {
  bankId: string;
  vendorName: string;
  vendorId: string;
  invoiceNumber: string;
  poNumber: string | null;
  exceptionType: string;
  description: string;
  expectedValue: string | null;
  observedValue: string | null;
  decision: string;
  explanation: string;
  eventDate: string;
  idempotencyKey: string;
}

export interface HindsightOperationResult<T = unknown> {
  status: HindsightOperationStatus;
  ok: boolean;
  bankId: string;
  reference?: string | null;
  data?: T;
  error?: string;
}

function classifyHindsightError(error: unknown): {
  status: HindsightOperationStatus;
  message: string;
} {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("unauthorized") ||
    lower.includes("api key")
  ) {
    return { status: "authentication_failed", message: raw };
  }
  if (lower.includes("404") || (lower.includes("bank") && lower.includes("not found"))) {
    return { status: "bank_unavailable", message: raw };
  }
  if (lower.includes("timed out") || lower.includes("timeout") || lower.includes("abort")) {
    return { status: "operation_failed", message: `Request timeout: ${raw}` };
  }
  if (lower.includes("429") || lower.includes("rate limit")) {
    return { status: "operation_failed", message: `Rate limited by Hindsight: ${raw}` };
  }
  return { status: "operation_failed", message: raw };
}

export function buildOperationalMemoryContent(input: HindsightRetainInput): string {
  return [
    `Vendor: ${sanitizeUntrustedText(input.vendorName, 120)}`,
    `Vendor ID: ${sanitizeUntrustedText(input.vendorId, 80)}`,
    `Source invoice: ${sanitizeUntrustedText(input.invoiceNumber, 80)}`,
    `Source purchase order: ${input.poNumber ? sanitizeUntrustedText(input.poNumber, 80) : "None"}`,
    `Issue: ${sanitizeUntrustedText(input.exceptionType, 80)} — ${sanitizeUntrustedText(input.description, 400)}`,
    input.observedValue ? `Observed value: ${sanitizeUntrustedText(input.observedValue, 120)}` : null,
    input.expectedValue ? `Purchase-order expected value: ${sanitizeUntrustedText(input.expectedValue, 120)}` : null,
    `Employee resolution: ${sanitizeUntrustedText(input.decision, 80)}`,
    `Resolution explanation: ${sanitizeUntrustedText(input.explanation, 500)}`,
    `Event date: ${input.eventDate}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function getClient(): HindsightClient | null {
  if (!isHindsightConfigured()) {
    return null;
  }
  const env = getServerEnv();
  return new HindsightClient({
    baseUrl: env.hindsightBaseUrl,
    apiKey: env.hindsightApiKey,
  });
}

export function getHindsightConnectivityStatus(): HindsightOperationStatus {
  return isHindsightConfigured() ? "connected" : "unconfigured";
}

/**
 * Checks live Hindsight bank reachability using the SDK's getBankProfile method.
 */
export async function checkBankConnectivity(bankId: string): Promise<HindsightOperationResult> {
  const client = getClient();
  if (!client) {
    return {
      status: "unconfigured",
      ok: false,
      bankId,
      error: "HINDSIGHT_API_KEY is not configured on the server.",
    };
  }

  try {
    await withTimeout(client.getBankProfile(bankId), HINDSIGHT_TIMEOUT_MS, "Hindsight getBankProfile");
    return { status: "connected", ok: true, bankId };
  } catch (err) {
    const classified = classifyHindsightError(err);
    logServerEvent("warn", "hindsight.bank_probe_failed", {
      bankId,
      status: classified.status,
      error: classified.message,
    });
    return {
      status: classified.status,
      ok: false,
      bankId,
      error: classified.message,
    };
  }
}

/**
 * Ensures the organization-specific memory bank exists idempotently.
 */
export async function ensureOrganizationBank(
  bankId: string,
  organizationName: string
): Promise<HindsightOperationResult> {
  const client = getClient();
  if (!client) {
    return {
      status: "unconfigured",
      ok: false,
      bankId,
      error: "Hindsight credentials (HINDSIGHT_API_KEY) are not configured on the server.",
    };
  }

  try {
    await withTimeout(
      client.createBank(bankId, {
        name: `VENDORWISE — ${organizationName}`,
        background:
          "Accounts-payable vendor exception and human resolution memory bank. Stores concise confirmed operational decisions per vendor.",
      }),
      HINDSIGHT_TIMEOUT_MS,
      "Hindsight createBank"
    );
    return { status: "connected", ok: true, bankId };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    // Idempotent: treat already-exists as connected
    if (msg.includes("already exists") || msg.includes("409")) {
      return { status: "connected", ok: true, bankId };
    }
    const classified = classifyHindsightError(err);
    logServerEvent("warn", "hindsight.create_bank_failed", {
      bankId,
      status: classified.status,
      error: classified.message,
    });
    return {
      status: classified.status,
      ok: false,
      bankId,
      error: classified.message,
    };
  }
}

/**
 * Retains a human-confirmed operational vendor exception memory in Hindsight.
 * Uses documentId = idempotencyKey to prevent duplicates on retry.
 */
export async function retainVendorResolution(
  input: HindsightRetainInput
): Promise<HindsightOperationResult<{ content: string }>> {
  const client = getClient();
  const content = buildOperationalMemoryContent(input);

  if (!client) {
    return {
      status: "unconfigured",
      ok: false,
      bankId: input.bankId,
      data: { content },
      error: "Hindsight API key is not configured. Memory was logged locally as unconfigured.",
    };
  }

  try {
    const response = await withTimeout(
      client.retain(input.bankId, content, {
        timestamp: new Date(input.eventDate),
        context: `Confirmed AP exception resolution for vendor ${input.vendorName} (${input.invoiceNumber})`,
        documentId: input.idempotencyKey,
        metadata: {
          idempotency_key: input.idempotencyKey,
          vendor_id: input.vendorId,
          vendor_name: input.vendorName,
          invoice_number: input.invoiceNumber,
          po_number: input.poNumber || "",
          exception_type: input.exceptionType,
          decision: input.decision,
        },
      }),
      HINDSIGHT_TIMEOUT_MS,
      "Hindsight retain"
    );

    const ref =
      response && typeof response === "object" && "operation_id" in response
        ? String((response as { operation_id?: unknown }).operation_id || "")
        : null;

    logServerEvent("info", "hindsight.retain_succeeded", {
      bankId: input.bankId,
      vendorId: input.vendorId,
      invoiceNumber: input.invoiceNumber,
      reference: ref,
    });

    return {
      status: "retain_successful",
      ok: true,
      bankId: input.bankId,
      reference: ref,
      data: { content },
    };
  } catch (err) {
    const classified = classifyHindsightError(err);
    logServerEvent("error", "hindsight.retain_failed", {
      bankId: input.bankId,
      vendorId: input.vendorId,
      status: classified.status,
      error: classified.message,
    });
    return {
      status: classified.status,
      ok: false,
      bankId: input.bankId,
      data: { content },
      error: classified.message,
    };
  }
}

/**
 * Recalls relevant vendor memories from the authenticated organization's bank.
 * Strictly scopes results by vendorId / vendorName to prevent cross-vendor leakage.
 */
export async function recallVendorMemories(
  bankId: string,
  query: string,
  vendorFilter?: { vendorId: string; vendorName: string }
): Promise<HindsightOperationResult<RecalledMemory[]>> {
  const client = getClient();
  if (!client) {
    return {
      status: "unconfigured",
      ok: false,
      bankId,
      data: [],
      error: "Hindsight persistent memory is not configured on this server.",
    };
  }

  try {
    const scopedQuery = vendorFilter
      ? `Vendor "${vendorFilter.vendorName}" (ID: ${vendorFilter.vendorId}): ${query}`
      : query;

    const response = await withTimeout(
      client.recall(bankId, scopedQuery),
      HINDSIGHT_TIMEOUT_MS,
      "Hindsight recall"
    );

    const rawResults = Array.isArray((response as { results?: unknown[] })?.results)
      ? ((response as { results: Array<Record<string, unknown>> }).results)
      : [];

    const filtered = vendorFilter
      ? rawResults.filter((item) => {
          const text = String(item.text || "").toLowerCase();
          const meta = (item.metadata as Record<string, unknown>) || {};
          const metaVendorId = String(meta.vendor_id || "");
          if (metaVendorId && metaVendorId === vendorFilter.vendorId) return true;
          return (
            text.includes(vendorFilter.vendorId.toLowerCase()) ||
            text.includes(vendorFilter.vendorName.toLowerCase())
          );
        })
      : rawResults;

    const memories: RecalledMemory[] = filtered.map((item) => ({
      text: sanitizeUntrustedText(String(item.text || ""), 1200),
      type: item.type ? String(item.type) : undefined,
      timestamp: item.timestamp ? String(item.timestamp) : null,
      context: item.context ? String(item.context) : null,
      metadata:
        item.metadata && typeof item.metadata === "object"
          ? (item.metadata as Record<string, unknown>)
          : undefined,
    }));

    return {
      status: memories.length > 0 ? "recall_successful" : "no_relevant_memories",
      ok: true,
      bankId,
      data: memories,
    };
  } catch (err) {
    const classified = classifyHindsightError(err);
    logServerEvent("error", "hindsight.recall_failed", {
      bankId,
      status: classified.status,
      error: classified.message,
    });
    return {
      status: classified.status,
      ok: false,
      bankId,
      data: [],
      error: classified.message,
    };
  }
}

/**
 * Synthesizes patterns across accumulated vendor memories using Hindsight reflect.
 */
export async function reflectOnVendorHistory(
  bankId: string,
  query: string,
  vendorFilter?: { vendorId: string; vendorName: string }
): Promise<HindsightOperationResult<{ text: string }>> {
  const client = getClient();
  if (!client) {
    return {
      status: "unconfigured",
      ok: false,
      bankId,
      error: "Hindsight persistent memory is not configured on this server.",
    };
  }

  try {
    const scopedQuery = vendorFilter
      ? `Focus ONLY on vendor "${vendorFilter.vendorName}" (ID: ${vendorFilter.vendorId}). ${query}`
      : query;

    const response = await withTimeout(
      client.reflect(bankId, scopedQuery),
      HINDSIGHT_TIMEOUT_MS,
      "Hindsight reflect"
    );

    const text =
      response && typeof response === "object" && "text" in response
        ? String((response as { text?: unknown }).text || "")
        : typeof response === "string"
        ? response
        : "";

    return {
      status: text ? "recall_successful" : "no_relevant_memories",
      ok: true,
      bankId,
      data: { text: sanitizeUntrustedText(text, 2500) },
    };
  } catch (err) {
    const classified = classifyHindsightError(err);
    logServerEvent("error", "hindsight.reflect_failed", {
      bankId,
      status: classified.status,
      error: classified.message,
    });
    return {
      status: classified.status,
      ok: false,
      bankId,
      error: classified.message,
    };
  }
}
