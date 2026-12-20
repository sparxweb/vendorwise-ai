export type UserRole = "admin" | "finance_manager" | "ap_analyst" | "viewer";

export type VendorStatus = "active" | "under_review" | "suspended";

export type PurchaseOrderStatus =
  | "draft"
  | "approved"
  | "partially_invoiced"
  | "closed"
  | "cancelled";

export type ExtractionStatus = "extracted" | "manual" | "ocr_required" | "failed";

export type ProcessingStatus =
  | "matched"
  | "exception_open"
  | "pending_review"
  | "resolved"
  | "rejected";

export type ExceptionType =
  | "unit_price_mismatch"
  | "quantity_mismatch"
  | "unexpected_line_item"
  | "missing_po_reference"
  | "duplicate_invoice"
  | "currency_mismatch"
  | "tax_calculation_mismatch"
  | "subtotal_mismatch"
  | "total_amount_mismatch"
  | "payment_terms_mismatch";

export type ExceptionSeverity = "low" | "medium" | "high" | "critical";

export type ExceptionStatus = "open" | "in_review" | "resolved" | "dismissed";

export type ResolutionDecision =
  | "confirmed_vendor_error"
  | "approved_contractual_variation"
  | "vendor_clarification_requested"
  | "duplicate_invoice_confirmed"
  | "false_positive"
  | "other_reviewed_outcome";

export type HindsightOperationStatus =
  | "connected"
  | "unconfigured"
  | "authentication_failed"
  | "bank_unavailable"
  | "no_relevant_memories"
  | "retain_successful"
  | "recall_successful"
  | "operation_failed";

export type MemoryEventStatus =
  | "pending"
  | "connected"
  | "retain_successful"
  | "recall_successful"
  | "unconfigured"
  | "authentication_failed"
  | "bank_unavailable"
  | "no_relevant_memories"
  | "operation_failed";

export interface Organization {
  id: string;
  name: string;
  default_currency: string;
  hindsight_bank_id: string | null;
  matching_price_tolerance_pct: number;
  matching_amount_tolerance: number;
  created_at: string;
}

export interface Profile {
  id: string;
  organization_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Vendor {
  id: string;
  organization_id: string;
  vendor_code: string;
  vendor_name: string;
  email: string | null;
  tax_registration_number: string | null;
  default_payment_terms: string;
  currency: string;
  status: VendorStatus;
  is_synthetic: boolean;
  created_at: string;
  updated_at: string;
}

export interface LineItem {
  id?: string;
  item_description: string;
  quantity: number;
  unit_price: number;
  tax_rate: number;
  line_total: number;
}

export interface PurchaseOrder {
  id: string;
  organization_id: string;
  vendor_id: string;
  po_number: string;
  order_date: string;
  delivery_date: string | null;
  payment_terms: string;
  currency: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  status: PurchaseOrderStatus;
  is_synthetic: boolean;
  created_at: string;
  items?: LineItem[];
  vendor?: Pick<Vendor, "id" | "vendor_code" | "vendor_name">;
}

export interface Invoice {
  id: string;
  organization_id: string;
  vendor_id: string;
  purchase_order_id: string | null;
  po_number_raw: string | null;
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  payment_terms: string | null;
  currency: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  original_file_path: string | null;
  extraction_status: ExtractionStatus;
  processing_status: ProcessingStatus;
  allow_duplicate_override: boolean;
  is_synthetic: boolean;
  created_at: string;
  items?: LineItem[];
  vendor?: Pick<Vendor, "id" | "vendor_code" | "vendor_name">;
  purchase_order?: Pick<PurchaseOrder, "id" | "po_number" | "total_amount" | "currency"> | null;
  exceptions_count?: number;
}

export interface InvoiceException {
  id: string;
  organization_id: string;
  invoice_id: string;
  exception_type: ExceptionType;
  severity: ExceptionSeverity;
  description: string;
  expected_value: string | null;
  observed_value: string | null;
  variance: number | null;
  source_evidence: Record<string, unknown>;
  status: ExceptionStatus;
  created_at: string;
  invoice?: Pick<
    Invoice,
    "id" | "invoice_number" | "vendor_id" | "currency" | "total_amount" | "subtotal"
  > & {
    vendor?: Pick<Vendor, "id" | "vendor_name" | "vendor_code">;
    purchase_order?: Pick<PurchaseOrder, "id" | "po_number" | "total_amount" | "subtotal"> | null;
  };
  resolutions?: ExceptionResolution[];
}

export interface ExceptionResolution {
  id: string;
  organization_id: string;
  exception_id: string;
  decision: ResolutionDecision;
  explanation: string;
  resolved_by: string;
  resolved_by_name?: string;
  created_at: string;
}

export interface VendorMemoryEvent {
  id: string;
  organization_id: string;
  vendor_id: string;
  source_invoice_id: string | null;
  source_exception_id: string | null;
  source_resolution_id: string | null;
  hindsight_bank_id: string;
  hindsight_operation_reference: string | null;
  idempotency_key: string;
  event_type: "retain" | "recall" | "reflect";
  retain_status: MemoryEventStatus;
  summary: string | null;
  error_message: string | null;
  attempt_count?: number;
  last_attempted_at?: string;
  payload_snapshot?: Record<string, unknown>;
  created_at: string;
  vendor?: Pick<Vendor, "id" | "vendor_name" | "vendor_code">;
  source_invoice?: Pick<Invoice, "id" | "invoice_number"> | null;
}

export interface AuditLog {
  id: string;
  organization_id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface RecalledMemory {
  text: string;
  type?: string;
  timestamp?: string | null;
  context?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AgentStructuredResponse {
  current_findings: string[];
  historical_evidence: string[];
  source_references: string[];
  possible_interpretation: string;
  recommended_action: string;
  uncertainty: string;
  human_approval_required: true;
  memory_status: HindsightOperationStatus;
  llm_status: "completed" | "unconfigured" | "failed";
}

export interface DashboardMetrics {
  total_invoices: number;
  pending_exceptions: number;
  resolved_exceptions: number;
  duplicate_candidates: number;
  vendors_under_review: number;
  total_purchase_orders: number;
  active_vendors: number;
  total_invoice_value: number;
  amount_under_review: number;
  default_currency: string;
  data_mode: "supabase" | "demo";
  hindsight_status: HindsightOperationStatus;
  recent_invoices: Invoice[];
  recent_exceptions: InvoiceException[];
}
