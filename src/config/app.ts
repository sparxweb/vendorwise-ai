export const APP_CONFIG = {
  name: "VENDORWISE",
  fullName: "AI Vendor Exception & Payment Intelligence Agent",
  tagline: "Remember Every Vendor. Resolve Every Exception.",
  maxUploadBytes: 10 * 1024 * 1024, // 10 MB
  allowedMimeTypes: ["application/pdf"] as const,
  defaultCurrency: "INR",
  defaultGroqModel: "openai/gpt-oss-120b",
  defaultHindsightBaseUrl: "https://api.hindsight.ai",
} as const;

export const EXCEPTION_TYPE_LABELS: Record<string, string> = {
  unit_price_mismatch: "Unit Price Mismatch",
  quantity_mismatch: "Quantity Mismatch",
  unexpected_line_item: "Unexpected Line Item",
  missing_po_reference: "Missing PO Reference",
  duplicate_invoice: "Duplicate Invoice Candidate",
  currency_mismatch: "Currency Mismatch",
  tax_calculation_mismatch: "Tax Calculation Mismatch",
  subtotal_mismatch: "Subtotal Mismatch",
  total_amount_mismatch: "Total Amount Mismatch",
  payment_terms_mismatch: "Payment Terms Mismatch",
};

export const RESOLUTION_DECISION_LABELS: Record<string, string> = {
  confirmed_vendor_error: "Confirmed vendor error",
  approved_contractual_variation: "Approved contractual variation",
  vendor_clarification_requested: "Vendor clarification requested",
  duplicate_invoice_confirmed: "Duplicate invoice confirmed",
  false_positive: "False positive",
  other_reviewed_outcome: "Other reviewed outcome",
};

export const MEMORY_STATUS_LABELS: Record<string, string> = {
  connected: "Connected",
  unconfigured: "Unconfigured",
  authentication_failed: "Authentication Failed",
  bank_unavailable: "Bank Unavailable",
  no_relevant_memories: "No Relevant Memories",
  retain_successful: "Retain Successful",
  recall_successful: "Recall Successful",
  operation_failed: "Operation Failed",
  pending: "Pending",
};

export function getServerEnv() {
  const supabasePublicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";
  const supabaseSecretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "";

  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "",
    supabaseAnonKey: supabasePublicKey,
    supabaseServiceRoleKey: supabaseSecretKey,
    supabaseKeySource: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
      ? "publishable"
      : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
      ? "anon_legacy"
      : "none",
    hindsightBaseUrl:
      process.env.HINDSIGHT_BASE_URL?.trim() || APP_CONFIG.defaultHindsightBaseUrl,
    hindsightApiKey: process.env.HINDSIGHT_API_KEY?.trim() || "",
    groqApiKey: process.env.GROQ_API_KEY?.trim() || "",
    groqModel: process.env.GROQ_MODEL?.trim() || APP_CONFIG.defaultGroqModel,
    appUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
    demoMode: process.env.VENDORWISE_DEMO_MODE === "true",
  };
}

export function isSupabaseConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.supabaseUrl && env.supabaseAnonKey);
}

export function isHindsightConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.hindsightBaseUrl && env.hindsightApiKey);
}

export function isGroqConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.groqApiKey);
}

/**
 * Explicit Demo-First mode control.
 * - Enabled when NEXT_PUBLIC_ENABLE_DEMO_MODE=true or VENDORWISE_DEMO_MODE=true
 * - Also enabled automatically when Supabase credentials are not configured.
 * - Disabled strictly when NEXT_PUBLIC_ENABLE_DEMO_MODE=false AND Supabase is configured.
 *
 * NOTE: Demo mode uses an isolated synthetic workspace and NEVER bypasses
 * Supabase Row Level Security on real customer data.
 */
export function isDemoModeEnabled(): boolean {
  const publicFlag = process.env.NEXT_PUBLIC_ENABLE_DEMO_MODE?.trim().toLowerCase();
  const serverFlag = process.env.VENDORWISE_DEMO_MODE?.trim().toLowerCase();
  if (publicFlag === "false" || serverFlag === "false") {
    return !isSupabaseConfigured();
  }
  if (publicFlag === "true" || serverFlag === "true") {
    return true;
  }
  // Default to Demo-First for public demonstration workspaces
  return true;
}
