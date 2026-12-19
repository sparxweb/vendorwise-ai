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
 * Clearly labeled SYNTHETIC demonstration store used ONLY when Supabase
 * credentials are not configured and VENDORWISE_DEMO_MODE=true (or local fallback).
 *
 * IMPORTANT: This store NEVER fabricates Hindsight memories. All Hindsight
 * retain/recall/reflect calls go strictly through hindsight.service.ts.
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

function buildInitialStore(): DemoStore {
  const now = "2026-11-20T09:00:00.000Z";

  return {
    organization: {
      id: DEMO_ORG_ID,
      name: "Starkven Demonstration Finance",
      default_currency: "INR",
      hindsight_bank_id: "vendorwise-org-starkven-demo",
      matching_price_tolerance_pct: 0,
      matching_amount_tolerance: 0,
      created_at: now,
    },
    profile: {
      id: DEMO_USER_ID,
      organization_id: DEMO_ORG_ID,
      full_name: "Priya Nair (Demo Analyst)",
      email: "analyst@starkven-demo.example",
      role: "finance_manager",
      created_at: now,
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
        created_at: now,
        updated_at: now,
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
        created_at: now,
        updated_at: now,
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
        created_at: now,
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
        created_at: now,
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
    invoices: [],
    exceptions: [],
    resolutions: [],
    memoryEvents: [],
    auditLogs: [],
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
