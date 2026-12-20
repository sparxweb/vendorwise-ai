import type {
  AuditLog,
  ExceptionResolution,
  Invoice,
  InvoiceException,
  Organization,
  Profile,
  PurchaseOrder,
  Vendor,
  VendorMemoryEvent,
} from "@/types/domain";

/**
 * Clearly labeled SYNTHETIC demonstration store for the public Demo-First workspace.
 * Isolated from real Supabase customer records and NEVER bypasses RLS.
 *
 * Pre-seeded so visitors immediately see realistic populated data on first load:
 * - Alpha Components (PO-1021: 100 × ₹120 = ₹12,000 + 18% GST = ₹14,160)
 * - INV-2041 (100 × ₹125 = ₹12,500 + 18% GST = ₹14,750) -> resolved (vendor_clarification_requested)
 * - INV-2042 (100 × ₹125 = ₹12,500 + 18% GST = ₹14,750) -> open unit_price_mismatch ready to review
 * - Beta Industrial Logistics (PO-2040 + clean matched INV-3001) -> separate isolated vendor
 */
export interface DemoStore {
  organization: Organization;
  profile: Profile;
  vendors: Vendor[];
  purchaseOrders: PurchaseOrder[];
  invoices: Invoice[];
  exceptions: InvoiceException[];
  resolutions: ExceptionResolution[];
  memoryEvents: VendorMemoryEvent[];
  auditLogs: AuditLog[];
}

export const DEMO_ORG_ID = "00000000-0000-0000-0000-000000000001";
export const DEMO_USER_ID = "00000000-0000-0000-0000-000000000099";
export const ALPHA_VENDOR_ID = "00000000-0000-0000-0000-000000000101";
export const BETA_VENDOR_ID = "00000000-0000-0000-0000-000000000102";
export const PO_1021_ID = "00000000-0000-0000-0000-000000000201";
export const PO_2040_ID = "00000000-0000-0000-0000-000000000202";
export const INV_2041_ID = "00000000-0000-0000-0000-000000000401";
export const INV_2042_ID = "00000000-0000-0000-0000-000000000402";
export const INV_3001_ID = "00000000-0000-0000-0000-000000000403";
export const EXC_2041_ID = "00000000-0000-0000-0000-000000000501";
export const EXC_2042_ID = "00000000-0000-0000-0000-000000000502";
export const RES_2041_ID = "00000000-0000-0000-0000-000000000601";

function buildInitialStore(): DemoStore {
  const poDate = "2026-11-01T09:00:00.000Z";
  const inv1Date = "2026-11-18T10:30:00.000Z";
  const res1Date = "2026-11-19T14:15:00.000Z";
  const inv2Date = "2026-12-12T09:45:00.000Z";
  const inv3Date = "2026-12-05T11:20:00.000Z";

  return {
    organization: {
      id: DEMO_ORG_ID,
      name: "Starkven Demonstration Finance",
      default_currency: "INR",
      hindsight_bank_id: "vendorwise-org-starkven-demo",
      matching_price_tolerance_pct: 0,
      matching_amount_tolerance: 0,
      created_at: poDate,
    },
    profile: {
      id: DEMO_USER_ID,
      organization_id: DEMO_ORG_ID,
      full_name: "VENDORWISE Demo Manager",
      email: "demo@starkven-demo.example",
      role: "admin",
      created_at: poDate,
    },
    vendors: [
      {
        id: ALPHA_VENDOR_ID,
        organization_id: DEMO_ORG_ID,
        vendor_code: "VENDOR-ALPHA-001",
        vendor_name: "Alpha Components",
        email: "billing@alpha-components.example",
        tax_registration_number: "27AABCA1234F1Z5",
        default_payment_terms: "Net 30",
        currency: "INR",
        status: "under_review",
        is_synthetic: true,
        created_at: poDate,
        updated_at: inv2Date,
      },
      {
        id: BETA_VENDOR_ID,
        organization_id: DEMO_ORG_ID,
        vendor_code: "VENDOR-BETA-002",
        vendor_name: "Beta Industrial Logistics",
        email: "accounts@beta-logistics.example",
        tax_registration_number: "29AABCB5678G1Z9",
        default_payment_terms: "Net 45",
        currency: "INR",
        status: "active",
        is_synthetic: true,
        created_at: poDate,
        updated_at: inv3Date,
      },
    ],
    purchaseOrders: [
      {
        id: PO_1021_ID,
        organization_id: DEMO_ORG_ID,
        vendor_id: ALPHA_VENDOR_ID,
        po_number: "PO-1021",
        order_date: "2026-11-01",
        delivery_date: "2026-11-15",
        payment_terms: "Net 30",
        currency: "INR",
        subtotal: 12000,
        tax_amount: 2160,
        total_amount: 14160,
        status: "approved",
        is_synthetic: true,
        created_at: poDate,
        items: [
          {
            id: "00000000-0000-0000-0000-000000000301",
            item_description: "Precision Aluminum Bracket",
            quantity: 100,
            unit_price: 120,
            tax_rate: 18,
            line_total: 12000,
          },
        ],
      },
      {
        id: PO_2040_ID,
        organization_id: DEMO_ORG_ID,
        vendor_id: BETA_VENDOR_ID,
        po_number: "PO-2040",
        order_date: "2026-11-10",
        delivery_date: "2026-11-20",
        payment_terms: "Net 45",
        currency: "INR",
        subtotal: 25000,
        tax_amount: 4500,
        total_amount: 29500,
        status: "approved",
        is_synthetic: true,
        created_at: poDate,
        items: [
          {
            id: "00000000-0000-0000-0000-000000000302",
            item_description: "Regional Freight Pallet Service",
            quantity: 10,
            unit_price: 2500,
            tax_rate: 18,
            line_total: 25000,
          },
        ],
      },
    ],
    invoices: [
      {
        id: INV_2042_ID,
        organization_id: DEMO_ORG_ID,
        vendor_id: ALPHA_VENDOR_ID,
        purchase_order_id: PO_1021_ID,
        po_number_raw: "PO-1021",
        invoice_number: "INV-2042",
        invoice_date: "2026-12-12",
        due_date: "2027-01-11",
        payment_terms: "Net 30",
        currency: "INR",
        subtotal: 12500,
        tax_amount: 2250,
        total_amount: 14750,
        original_file_path: null,
        extraction_status: "extracted",
        processing_status: "exception_open",
        allow_duplicate_override: false,
        is_synthetic: true,
        created_at: inv2Date,
        items: [
          {
            id: "00000000-0000-0000-0000-000000000412",
            item_description: "Precision Aluminum Bracket",
            quantity: 100,
            unit_price: 125,
            tax_rate: 18,
            line_total: 12500,
          },
        ],
      },
      {
        id: INV_3001_ID,
        organization_id: DEMO_ORG_ID,
        vendor_id: BETA_VENDOR_ID,
        purchase_order_id: PO_2040_ID,
        po_number_raw: "PO-2040",
        invoice_number: "INV-3001",
        invoice_date: "2026-12-05",
        due_date: "2027-01-19",
        payment_terms: "Net 45",
        currency: "INR",
        subtotal: 25000,
        tax_amount: 4500,
        total_amount: 29500,
        original_file_path: null,
        extraction_status: "extracted",
        processing_status: "matched",
        allow_duplicate_override: false,
        is_synthetic: true,
        created_at: inv3Date,
        items: [
          {
            id: "00000000-0000-0000-0000-000000000413",
            item_description: "Regional Freight Pallet Service",
            quantity: 10,
            unit_price: 2500,
            tax_rate: 18,
            line_total: 25000,
          },
        ],
      },
      {
        id: INV_2041_ID,
        organization_id: DEMO_ORG_ID,
        vendor_id: ALPHA_VENDOR_ID,
        purchase_order_id: PO_1021_ID,
        po_number_raw: "PO-1021",
        invoice_number: "INV-2041",
        invoice_date: "2026-11-18",
        due_date: "2026-12-18",
        payment_terms: "Net 30",
        currency: "INR",
        subtotal: 12500,
        tax_amount: 2250,
        total_amount: 14750,
        original_file_path: null,
        extraction_status: "extracted",
        processing_status: "resolved",
        allow_duplicate_override: false,
        is_synthetic: true,
        created_at: inv1Date,
        items: [
          {
            id: "00000000-0000-0000-0000-000000000411",
            item_description: "Precision Aluminum Bracket",
            quantity: 100,
            unit_price: 125,
            tax_rate: 18,
            line_total: 12500,
          },
        ],
      },
    ],
    exceptions: [
      {
        id: EXC_2042_ID,
        organization_id: DEMO_ORG_ID,
        invoice_id: INV_2042_ID,
        exception_type: "unit_price_mismatch",
        severity: "medium",
        description:
          'Unit price for "Precision Aluminum Bracket" (₹125.00) exceeds approved PO PO-1021 unit price (₹120.00). Difference: ₹5.00/unit (₹500.00 merchandise variance, ₹590.00 including 18% GST).',
        expected_value: "₹120.00 / unit",
        observed_value: "₹125.00 / unit",
        variance: 500,
        source_evidence: {
          currency: "INR",
          po_number: "PO-1021",
          item_description: "Precision Aluminum Bracket",
          expected_unit_price: 120,
          observed_unit_price: 125,
          unit_variance: 5,
          quantity: 100,
          merchandise_variance: 500,
          gst_inclusive_variance: 590,
        },
        status: "open",
        created_at: inv2Date,
      },
      {
        id: EXC_2041_ID,
        organization_id: DEMO_ORG_ID,
        invoice_id: INV_2041_ID,
        exception_type: "unit_price_mismatch",
        severity: "medium",
        description:
          'Unit price for "Precision Aluminum Bracket" (₹125.00) exceeds approved PO PO-1021 unit price (₹120.00). Difference: ₹5.00/unit (₹500.00 merchandise variance, ₹590.00 including 18% GST).',
        expected_value: "₹120.00 / unit",
        observed_value: "₹125.00 / unit",
        variance: 500,
        source_evidence: {
          currency: "INR",
          po_number: "PO-1021",
          item_description: "Precision Aluminum Bracket",
          expected_unit_price: 120,
          observed_unit_price: 125,
          unit_variance: 5,
          quantity: 100,
          merchandise_variance: 500,
          gst_inclusive_variance: 590,
        },
        status: "resolved",
        created_at: inv1Date,
      },
    ],
    resolutions: [
      {
        id: RES_2041_ID,
        organization_id: DEMO_ORG_ID,
        exception_id: EXC_2041_ID,
        decision: "vendor_clarification_requested",
        explanation:
          "Requested written pricing verification from Alpha Components regarding the ₹5/unit increase versus approved PO-1021 (₹120/unit) before releasing payment.",
        resolved_by: DEMO_USER_ID,
        resolved_by_name: "VENDORWISE Demo Manager",
        created_at: res1Date,
      },
    ],
    memoryEvents: [],
    auditLogs: [
      {
        id: "00000000-0000-0000-0000-000000000701",
        organization_id: DEMO_ORG_ID,
        user_id: DEMO_USER_ID,
        action: "exception.resolved",
        entity_type: "invoice_exception",
        entity_id: EXC_2041_ID,
        metadata: {
          decision: "vendor_clarification_requested",
          invoice_number: "INV-2041",
          synthetic_seed: true,
        },
        created_at: res1Date,
      },
    ],
  };
}

const globalForDemo = globalThis as unknown as { __vendorwiseDemoStore?: DemoStore };

export function getDemoStore(): DemoStore {
  if (!globalForDemo.__vendorwiseDemoStore) {
    globalForDemo.__vendorwiseDemoStore = buildInitialStore();
  }
  return globalForDemo.__vendorwiseDemoStore;
}

export function resetDemoStore(): void {
  globalForDemo.__vendorwiseDemoStore = buildInitialStore();
}
