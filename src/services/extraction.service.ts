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

  const normalized = sanitized.replace(/\r\n?/g, "\n");

  const invoiceNumber = firstMatch(normalized, [
    /\binvoice[ \t]*(?:no\.?|number|#)[ \t]*[:\-]?[ \t]*([A-Z0-9][A-Z0-9\-\/]{2,39})(?![A-Za-z0-9\-\/])/i,
  ]);
  const poNumber = firstMatch(normalized, [
    // Full label: "Purchase Order", "Purchase Order No.", "Purchase Order Number", "Purchase Order #"
    /\bpurchase[ \t]+order(?:[ \t]+(?:no\.?|number)|[ \t]*#)?[ \t]*[:#\-]?[ \t]*([A-Z0-9][A-Z0-9\-\/]{2,39})(?![A-Za-z0-9\-\/])/i,
    // Abbreviated label: "PO No:", "PO #", "P.O. Number:", "P.O.:", "PO:"
    // Requires word boundary BEFORE label AND an explicit qualifier (No./Number/#) or separator (:/-)
    // so ordinary words like "Alpha Components" or "Portfolio Operations" can NEVER match.
    /\b(?:p\.o\.?|po)(?:(?:[ \t]+(?:no\.?|number)|[ \t]*#)[ \t]*[:#\-]?[ \t]*|[ \t]*[:\-][ \t]*)([A-Z0-9][A-Z0-9\-\/]{2,39})(?![A-Za-z0-9\-\/])/i,
  ]);
  const vendorName = firstMatch(normalized, [
    /(?:^|\n)[ \t]*(?:vendor|supplier|from)[ \t]*[:\-][ \t]*([^\n]{2,80})/i,
  ]);
  const taxReg = firstMatch(normalized, [
    /\b(?:gstin|tax[ \t]+id|vat[ \t]+(?:no\.?|number|id)|tin)(?:[ \t]*[:#\-][ \t]*|[ \t]+)([A-Z0-9][A-Z0-9\-]{7,24})(?![A-Za-z0-9\-])/i,
  ]);
  const invoiceDate = firstMatch(normalized, [
    /\binvoice[ \t]+date[ \t]*[:\-]?[ \t]*(\d{4}-\d{2}-\d{2})\b/i,
  ]);
  const dueDate = firstMatch(normalized, [
    /\bdue[ \t]+date[ \t]*[:\-]?[ \t]*(\d{4}-\d{2}-\d{2})\b/i,
  ]);
  const currency = firstMatch(normalized, [
    /\bcurrency[ \t]*[:\-]?[ \t]*(INR|USD|EUR|GBP|AED|SGD)\b/i,
    /\b(INR|USD|EUR|GBP)[ \t]+[\d,]+(?:\.\d{2})?\b/,
  ]);
  const subtotal = parseAmount(
    firstMatch(normalized, [
      /\b(?:sub[ \t]*total|subtotal|merchandise[ \t]+total)[ \t]*[:\-]?[ \t]*(?:INR|USD|EUR|₹|\$)?[ \t]*([\d,]+(?:\.\d{1,2})?)\b/i,
    ])
  );
  const taxAmount = parseAmount(
    firstMatch(normalized, [
      /\b(?:tax[ \t]+amount|total[ \t]+tax|gst|vat)(?!\w)[ \t]*[:\-]?[ \t]*(?:INR|USD|EUR|₹|\$)?[ \t]*([\d,]+(?:\.\d{1,2})?)\b/i,
    ])
  );
  const totalAmount = parseAmount(
    firstMatch(normalized, [
      /\b(?:grand[ \t]+total|total[ \t]+amount|amount[ \t]+due)[ \t]*[:\-]?[ \t]*(?:INR|USD|EUR|₹|\$)?[ \t]*([\d,]+(?:\.\d{1,2})?)\b/i,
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
