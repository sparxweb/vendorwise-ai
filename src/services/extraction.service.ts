import { sanitizeUntrustedText, validatePdfUpload } from "@/lib/security/guards";
import type { ExtractionStatus } from "@/types/domain";

export interface ExtractedInvoiceDraft {
  extraction_status: ExtractionStatus;
  raw_text_preview: string;
  message: string;
  fields: {
    vendor_name: string | null;
    tax_registration_number: string | null;
    invoice_number: string | null;
    invoice_date: string | null;
    due_date: string | null;
    po_number: string | null;
    currency: string | null;
    subtotal: number | null;
    tax_amount: number | null;
    total_amount: number | null;
  };
}

function parseAmount(raw?: string | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^\d.,-]/g, "").replace(/,/g, "");
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

function firstMatch(text: string, patterns: RegExp[]): string | null {
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return null;
}

/**
 * Pure parser for extracted PDF text. Never invents values for missing fields.
 * Exposed separately so unit tests can verify parsing and missing-field handling cleanly.
 */
export function parseInvoiceText(rawText: string): ExtractedInvoiceDraft {
  const sanitized = sanitizeUntrustedText(rawText, 8000);
  const meaningfulChars = sanitized.replace(/\s+/g, "").length;

  if (meaningfulChars < 20) {
    return {
      extraction_status: "ocr_required",
      raw_text_preview: sanitized,
      message:
        "No selectable text could be extracted from this PDF. It appears to be a scanned document requiring OCR. Enter fields manually or run OCR before submitting.",
      fields: {
        vendor_name: null,
        tax_registration_number: null,
        invoice_number: null,
        invoice_date: null,
        due_date: null,
        po_number: null,
        currency: null,
        subtotal: null,
        tax_amount: null,
        total_amount: null,
      },
    };
  }

  const invoiceNumber = firstMatch(sanitized, [
    /invoice\s*(?:no\.?|number|#)\s*[:\-]?\s*([A-Z0-9\-\/]{3,40})/i,
  ]);
  const poNumber = firstMatch(sanitized, [
    /(?:purchase\s*order|p\.?o\.?)\s*(?:no\.?|number|#)?\s*[:\-]?\s*([A-Z0-9\-\/]{3,40})/i,
  ]);
  const vendorName = firstMatch(sanitized, [
    /(?:vendor|supplier|from)\s*[:\-]\s*([^\n\r]{2,80})/i,
  ]);
  const taxReg = firstMatch(sanitized, [
    /(?:gstin|tax\s*id|vat\s*no\.?|tin)\s*[:\-]?\s*([A-Z0-9\-]{8,25})/i,
  ]);
  const invoiceDate = firstMatch(sanitized, [
    /invoice\s*date\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})/i,
  ]);
  const dueDate = firstMatch(sanitized, [
    /due\s*date\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})/i,
  ]);
  const currency = firstMatch(sanitized, [
    /currency\s*[:\-]?\s*(INR|USD|EUR|GBP|AED|SGD)/i,
    /\b(INR|USD|EUR|GBP)\s+[\d,]+(?:\.\d{2})?/,
  ]);
  const subtotal = parseAmount(
    firstMatch(sanitized, [
      /(?:sub\s*total|subtotal|merchandise\s*total)\s*[:\-]?\s*(?:INR|USD|EUR|₹|\$)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    ])
  );
  const taxAmount = parseAmount(
    firstMatch(sanitized, [
      /(?:tax\s*amount|gst|vat|total\s*tax)\s*[:\-]?\s*(?:INR|USD|EUR|₹|\$)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    ])
  );
  const totalAmount = parseAmount(
    firstMatch(sanitized, [
      /(?:grand\s*total|total\s*amount|amount\s*due)\s*[:\-]?\s*(?:INR|USD|EUR|₹|\$)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    ])
  );

  return {
    extraction_status: "extracted",
    raw_text_preview: sanitized.slice(0, 1500),
    message:
      "Text extracted from PDF. Please review and confirm every field before saving (missing fields are left blank rather than guessed).",
    fields: {
      vendor_name: vendorName,
      tax_registration_number: taxReg,
      invoice_number: invoiceNumber,
      invoice_date: invoiceDate,
      due_date: dueDate,
      po_number: poNumber,
      currency: currency ? currency.toUpperCase() : null,
      subtotal,
      tax_amount: taxAmount,
      total_amount: totalAmount,
    },
  };
}

/**
 * Server-side PDF ingestion entrypoint using pdf-parse.
 */
export async function extractInvoiceFromPdfBuffer(
  buffer: Buffer,
  fileMeta: { name: string; type: string; size: number }
): Promise<ExtractedInvoiceDraft> {
  const validation = validatePdfUpload({
    name: fileMeta.name,
    type: fileMeta.type,
    size: fileMeta.size,
    headerBytes: new Uint8Array(buffer.subarray(0, 8)),
  });

  if (!validation.valid) {
    return {
      extraction_status: "failed",
      raw_text_preview: "",
      message: validation.error,
      fields: {
        vendor_name: null,
        tax_registration_number: null,
        invoice_number: null,
        invoice_date: null,
        due_date: null,
        po_number: null,
        currency: null,
        subtotal: null,
        tax_amount: null,
        total_amount: null,
      },
    };
  }

  try {
    const pdfParseModule = await import("pdf-parse");
    const pdfParse = pdfParseModule.default ?? pdfParseModule;
    const parsed = await pdfParse(buffer);
    return parseInvoiceText(parsed?.text || "");
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Unknown PDF parsing error";
    const isEncrypted = /password|encrypt/i.test(detail);
    return {
      extraction_status: "failed",
      raw_text_preview: "",
      message: isEncrypted
        ? "This PDF is encrypted or password-protected. Please upload an unlocked selectable-text PDF or enter the invoice fields manually."
        : `PDF extraction failed: ${detail}`,
      fields: {
        vendor_name: null,
        tax_registration_number: null,
        invoice_number: null,
        invoice_date: null,
        due_date: null,
        po_number: null,
        currency: null,
        subtotal: null,
        tax_amount: null,
        total_amount: null,
      },
    };
  }
}
