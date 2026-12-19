import { APP_CONFIG } from "@/config/app";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function validatePdfUpload(file: {
  size: number;
  type: string;
  name: string;
  headerBytes?: Uint8Array;
}): { valid: true } | { valid: false; error: string } {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return { valid: false, error: "Only .pdf invoice files are accepted." };
  }

  if (file.type && !(APP_CONFIG.allowedMimeTypes as readonly string[]).includes(file.type)) {
    return { valid: false, error: "Invalid MIME type. Expected application/pdf." };
  }

  if (file.size <= 0) {
    return { valid: false, error: "Uploaded file is empty." };
  }

  if (file.size > APP_CONFIG.maxUploadBytes) {
    return {
      valid: false,
      error: `File exceeds maximum allowed size of ${APP_CONFIG.maxUploadBytes / (1024 * 1024)} MB.`,
    };
  }

  // Verify PDF magic header (%PDF-) when bytes are available
  if (file.headerBytes && file.headerBytes.length >= 5) {
    const header = String.fromCharCode(...Array.from(file.headerBytes.slice(0, 5)));
    if (header !== "%PDF-") {
      return { valid: false, error: "File contents do not match a valid PDF header." };
    }
  }

  return { valid: true };
}

/**
 * Strips control characters and common prompt-injection delimiters from
 * untrusted external text (uploaded PDF contents or retrieved memories).
 */
export function sanitizeUntrustedText(input: string, maxLength = 4000): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/```/g, "'''")
    .replace(/<\/?(system|assistant|developer|instructions?)>/gi, "[redacted-tag]")
    .trim()
    .slice(0, maxLength);
}

/**
 * Generates a deterministic organization-scoped Hindsight bank ID.
 * Never accepts arbitrary bank IDs from untrusted client requests.
 */
export function deriveOrganizationBankId(organizationId: string, existingBankId?: string | null): string {
  if (existingBankId && /^[a-zA-Z0-9_-]{3,100}$/.test(existingBankId)) {
    return existingBankId;
  }
  const safeOrg = organizationId.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return `vendorwise-org-${safeOrg}`;
}

export function errorResponseJson(error: unknown) {
  if (error instanceof AppError) {
    return {
      status: error.statusCode,
      body: {
        error: {
          code: error.code,
          message: error.message,
        },
      },
    };
  }

  const message =
    error instanceof Error ? error.message : "An unexpected server error occurred.";
  return {
    status: 500,
    body: {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message,
      },
    },
  };
}
