import { z } from "zod";

export const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code (e.g., INR, USD)");

export const lineItemInputSchema = z.object({
  item_description: z.string().trim().min(1, "Item description is required").max(300),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unit_price: z.coerce.number().nonnegative("Unit price cannot be negative"),
  tax_rate: z.coerce.number().min(0).max(100).default(0),
});

export const createVendorSchema = z.object({
  vendor_code: z.string().trim().min(2).max(50),
  vendor_name: z.string().trim().min(2).max(200),
  email: z.string().trim().email().optional().or(z.literal("")),
  tax_registration_number: z.string().trim().max(64).optional().or(z.literal("")),
  default_payment_terms: z.string().trim().min(1).max(60).default("Net 30"),
  currency: currencyCodeSchema.default("INR"),
  status: z.enum(["active", "under_review", "suspended"]).default("active"),
});

export const createPurchaseOrderSchema = z.object({
  vendor_id: z.string().uuid("Valid vendor ID is required"),
  po_number: z.string().trim().min(2).max(60),
  order_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  delivery_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
  payment_terms: z.string().trim().min(1).max(60).default("Net 30"),
  currency: currencyCodeSchema.default("INR"),
  status: z
    .enum(["draft", "approved", "partially_invoiced", "closed", "cancelled"])
    .default("approved"),
  items: z.array(lineItemInputSchema).min(1, "At least one line item is required"),
});

export const createInvoiceSchema = z.object({
  vendor_id: z.string().uuid("Valid vendor ID is required"),
  purchase_order_id: z.string().uuid().optional().nullable(),
  po_number_raw: z.string().trim().max(60).optional().nullable(),
  invoice_number: z.string().trim().min(1, "Invoice number is required").max(80),
  invoice_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  payment_terms: z.string().trim().max(60).optional().nullable(),
  currency: currencyCodeSchema.default("INR"),
  subtotal: z.coerce.number().nonnegative().optional(),
  tax_amount: z.coerce.number().nonnegative().optional(),
  total_amount: z.coerce.number().nonnegative().optional(),
  extraction_status: z
    .enum(["extracted", "manual", "ocr_required", "failed"])
    .default("manual"),
  allow_duplicate_override: z.boolean().default(false),
  original_file_path: z.string().trim().max(500).optional().nullable(),
  items: z.array(lineItemInputSchema).min(1, "At least one invoice line item is required"),
});

export const resolveExceptionSchema = z.object({
  decision: z.enum([
    "confirmed_vendor_error",
    "approved_contractual_variation",
    "vendor_clarification_requested",
    "duplicate_invoice_confirmed",
    "false_positive",
    "other_reviewed_outcome",
  ]),
  explanation: z
    .string()
    .trim()
    .min(10, "Provide a clear explanation (at least 10 characters) for auditability")
    .max(2000),
});

export const agentQuerySchema = z.object({
  query: z.string().trim().min(3, "Enter a question for the agent").max(1000),
  vendor_id: z.string().uuid().optional().nullable(),
  invoice_id: z.string().uuid().optional().nullable(),
  exception_id: z.string().uuid().optional().nullable(),
});

export const agentStructuredOutputSchema = z.object({
  current_findings: z.array(z.string()).min(1),
  historical_evidence: z.array(z.string()),
  source_references: z.array(z.string()),
  possible_interpretation: z.string().min(1),
  recommended_action: z.string().min(1),
  uncertainty: z.string().min(1),
  human_approval_required: z.literal(true),
});

export const memoryRecallRequestSchema = z.object({
  query: z.string().trim().min(2).max(500),
  vendor_id: z.string().uuid().optional().nullable(),
});

export const memoryReflectRequestSchema = z.object({
  query: z.string().trim().min(2).max(500),
  vendor_id: z.string().uuid().optional().nullable(),
});
