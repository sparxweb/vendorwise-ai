import { randomUUID } from "crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDemoStore } from "@/lib/supabase/demo-store";
import Decimal from "decimal.js";
import { calculateDocumentTotals, calculateLineTotals, roundMoney } from "@/lib/financial/money";
import { AppError } from "@/lib/security/guards";
import { runDeterministicMatching } from "@/services/matching.service";
import { getHindsightConnectivityStatus } from "@/services/hindsight.service";
import type { AuthContext } from "@/lib/auth/context";
import type {
  AuditLog,
  DashboardMetrics,
  ExceptionResolution,
  Invoice,
  InvoiceException,
  LineItem,
  PurchaseOrder,
  ResolutionDecision,
  Vendor,
  VendorMemoryEvent,
} from "@/types/domain";

export async function writeAuditLog(
  ctx: AuthContext,
  entry: {
    action: string;
    entity_type: string;
    entity_id: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  if (ctx.mode === "demo") {
    const store = getDemoStore();
    store.auditLogs.unshift({
      id: randomUUID(),
      organization_id: ctx.organizationId,
      user_id: ctx.userId,
      action: entry.action,
      entity_type: entry.entity_type,
      entity_id: entry.entity_id,
      metadata: entry.metadata ?? {},
      created_at: new Date().toISOString(),
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  await supabase.from("audit_logs").insert({
    organization_id: ctx.organizationId,
    user_id: ctx.userId,
    action: entry.action,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    metadata: entry.metadata ?? {},
  });
}

export async function listVendors(ctx: AuthContext): Promise<Vendor[]> {
  if (ctx.mode === "demo") {
    return getDemoStore().vendors.filter((v) => v.organization_id === ctx.organizationId);
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  const { data, error } = await supabase
    .from("vendors")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .order("vendor_name", { ascending: true });
  if (error) throw new AppError(error.message, 500, "DB_ERROR");
  return (data ?? []) as Vendor[];
}

export async function getVendorById(ctx: AuthContext, vendorId: string): Promise<Vendor | null> {
  if (ctx.mode === "demo") {
    return (
      getDemoStore().vendors.find(
        (v) => v.id === vendorId && v.organization_id === ctx.organizationId
      ) ?? null
    );
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  const { data } = await supabase
    .from("vendors")
    .select("*")
    .eq("id", vendorId)
    .eq("organization_id", ctx.organizationId)
    .single();
  return (data as Vendor) ?? null;
}

export async function createVendor(
  ctx: AuthContext,
  input: {
    vendor_code: string;
    vendor_name: string;
    email?: string;
    tax_registration_number?: string;
    default_payment_terms: string;
    currency: string;
    status: Vendor["status"];
  }
): Promise<Vendor> {
  const now = new Date().toISOString();
  if (ctx.mode === "demo") {
    const store = getDemoStore();
    if (
      store.vendors.some(
        (v) =>
          v.organization_id === ctx.organizationId &&
          v.vendor_code.toLowerCase() === input.vendor_code.toLowerCase()
      )
    ) {
      throw new AppError(`Vendor code ${input.vendor_code} already exists.`, 409, "DUPLICATE_VENDOR");
    }
    const vendor: Vendor = {
      id: randomUUID(),
      organization_id: ctx.organizationId,
      vendor_code: input.vendor_code,
      vendor_name: input.vendor_name,
      email: input.email || null,
      tax_registration_number: input.tax_registration_number || null,
      default_payment_terms: input.default_payment_terms,
      currency: input.currency,
      status: input.status,
      is_synthetic: true,
      created_at: now,
      updated_at: now,
    };
    store.vendors.push(vendor);
    await writeAuditLog(ctx, {
      action: "vendor.created",
      entity_type: "vendor",
      entity_id: vendor.id,
      metadata: { vendor_code: vendor.vendor_code, vendor_name: vendor.vendor_name },
    });
    return vendor;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  const { data, error } = await supabase
    .from("vendors")
    .insert({
      organization_id: ctx.organizationId,
      vendor_code: input.vendor_code,
      vendor_name: input.vendor_name,
      email: input.email || null,
      tax_registration_number: input.tax_registration_number || null,
      default_payment_terms: input.default_payment_terms,
      currency: input.currency,
      status: input.status,
    })
    .select("*")
    .single();
  if (error) throw new AppError(error.message, 400, "DB_ERROR");
  await writeAuditLog(ctx, {
    action: "vendor.created",
    entity_type: "vendor",
    entity_id: data.id,
    metadata: { vendor_code: data.vendor_code, vendor_name: data.vendor_name },
  });
  return data as Vendor;
}

export async function listPurchaseOrders(
  ctx: AuthContext,
  vendorId?: string
): Promise<PurchaseOrder[]> {
  if (ctx.mode === "demo") {
    const store = getDemoStore();
    return store.purchaseOrders
      .filter(
        (po) =>
          po.organization_id === ctx.organizationId &&
          (!vendorId || po.vendor_id === vendorId)
      )
      .map((po) => {
        const vendor = store.vendors.find((v) => v.id === po.vendor_id);
        return {
          ...po,
          vendor: vendor
            ? { id: vendor.id, vendor_code: vendor.vendor_code, vendor_name: vendor.vendor_name }
            : undefined,
        };
      });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  let query = supabase
    .from("purchase_orders")
    .select("*, items:purchase_order_items(*), vendor:vendors(id, vendor_code, vendor_name)")
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false });
  if (vendorId) query = query.eq("vendor_id", vendorId);
  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, "DB_ERROR");
  return (data ?? []) as PurchaseOrder[];
}

export async function getPurchaseOrderById(
  ctx: AuthContext,
  poId: string
): Promise<(PurchaseOrder & { items: LineItem[] }) | null> {
  if (ctx.mode === "demo") {
    const po = getDemoStore().purchaseOrders.find(
      (p) => p.id === poId && p.organization_id === ctx.organizationId
    );
    return po ? { ...po, items: po.items ?? [] } : null;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  const { data } = await supabase
    .from("purchase_orders")
    .select("*, items:purchase_order_items(*)")
    .eq("id", poId)
    .eq("organization_id", ctx.organizationId)
    .single();
  return data ? ({ ...data, items: data.items ?? [] } as PurchaseOrder & { items: LineItem[] }) : null;
}

export async function createPurchaseOrder(
  ctx: AuthContext,
  input: {
    vendor_id: string;
    po_number: string;
    order_date: string;
    delivery_date?: string;
    payment_terms: string;
    currency: string;
    status: PurchaseOrder["status"];
    items: Array<{ item_description: string; quantity: number; unit_price: number; tax_rate: number }>;
  }
): Promise<PurchaseOrder> {
  const vendor = await getVendorById(ctx, input.vendor_id);
  if (!vendor) throw new AppError("Vendor not found in your organization.", 404, "VENDOR_NOT_FOUND");

  const totals = calculateDocumentTotals(input.items, input.currency);
  const itemsWithTotals: LineItem[] = input.items.map((item) => ({
    id: randomUUID(),
    ...item,
    line_total: calculateLineTotals(item.quantity, item.unit_price, item.tax_rate, input.currency)
      .lineSubtotal.toNumber(),
  }));

  if (ctx.mode === "demo") {
    const store = getDemoStore();
    if (
      store.purchaseOrders.some(
        (p) =>
          p.organization_id === ctx.organizationId &&
          p.po_number.toLowerCase() === input.po_number.toLowerCase()
      )
    ) {
      throw new AppError(`Purchase order ${input.po_number} already exists.`, 409, "DUPLICATE_PO");
    }
    const po: PurchaseOrder = {
      id: randomUUID(),
      organization_id: ctx.organizationId,
      vendor_id: input.vendor_id,
      po_number: input.po_number,
      order_date: input.order_date,
      delivery_date: input.delivery_date || null,
      payment_terms: input.payment_terms,
      currency: input.currency,
      subtotal: totals.subtotal,
      tax_amount: totals.taxAmount,
      total_amount: totals.totalAmount,
      status: input.status,
      is_synthetic: true,
      created_at: new Date().toISOString(),
      items: itemsWithTotals,
    };
    store.purchaseOrders.unshift(po);
    await writeAuditLog(ctx, {
      action: "purchase_order.created",
      entity_type: "purchase_order",
      entity_id: po.id,
      metadata: { po_number: po.po_number, total_amount: po.total_amount, currency: po.currency },
    });
    return po;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  const { data: po, error } = await supabase
    .from("purchase_orders")
    .insert({
      organization_id: ctx.organizationId,
      vendor_id: input.vendor_id,
      po_number: input.po_number,
      order_date: input.order_date,
      delivery_date: input.delivery_date || null,
      payment_terms: input.payment_terms,
      currency: input.currency,
      subtotal: totals.subtotal,
      tax_amount: totals.taxAmount,
      total_amount: totals.totalAmount,
      status: input.status,
    })
    .select("*")
    .single();
  if (error) throw new AppError(error.message, 400, "DB_ERROR");

  const { error: itemsError } = await supabase.from("purchase_order_items").insert(
    itemsWithTotals.map((item) => ({
      purchase_order_id: po.id,
      item_description: item.item_description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      tax_rate: item.tax_rate,
      line_total: item.line_total,
    }))
  );
  if (itemsError) {
    await supabase.from("purchase_orders").delete().eq("id", po.id);
    throw new AppError(itemsError.message, 500, "DB_ERROR");
  }

  await writeAuditLog(ctx, {
    action: "purchase_order.created",
    entity_type: "purchase_order",
    entity_id: po.id,
    metadata: { po_number: po.po_number, total_amount: po.total_amount, currency: po.currency },
  });

  return { ...(po as PurchaseOrder), items: itemsWithTotals };
}

export async function listInvoices(ctx: AuthContext, vendorId?: string): Promise<Invoice[]> {
  if (ctx.mode === "demo") {
    const store = getDemoStore();
    return store.invoices
      .filter(
        (inv) =>
          inv.organization_id === ctx.organizationId &&
          (!vendorId || inv.vendor_id === vendorId)
      )
      .map((inv) => {
        const vendor = store.vendors.find((v) => v.id === inv.vendor_id);
        const po = inv.purchase_order_id
          ? store.purchaseOrders.find((p) => p.id === inv.purchase_order_id)
          : null;
        const excCount = store.exceptions.filter((e) => e.invoice_id === inv.id).length;
        return {
          ...inv,
          vendor: vendor
            ? { id: vendor.id, vendor_code: vendor.vendor_code, vendor_name: vendor.vendor_name }
            : undefined,
          purchase_order: po
            ? {
                id: po.id,
                po_number: po.po_number,
                total_amount: po.total_amount,
                currency: po.currency,
              }
            : null,
          exceptions_count: excCount,
        };
      });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  let query = supabase
    .from("invoices")
    .select(
      "*, items:invoice_items(*), vendor:vendors(id, vendor_code, vendor_name), purchase_order:purchase_orders(id, po_number, total_amount, currency), invoice_exceptions(id)"
    )
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false });
  if (vendorId) query = query.eq("vendor_id", vendorId);
  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, "DB_ERROR");
  return (data ?? []).map((row) => ({
    ...(row as Invoice),
    exceptions_count: Array.isArray((row as { invoice_exceptions?: unknown[] }).invoice_exceptions)
      ? (row as { invoice_exceptions: unknown[] }).invoice_exceptions.length
      : 0,
  }));
}

export async function getInvoiceById(ctx: AuthContext, invoiceId: string): Promise<{
  invoice: Invoice;
  purchaseOrder: PurchaseOrder | null;
  exceptions: InvoiceException[];
} | null> {
  if (ctx.mode === "demo") {
    const store = getDemoStore();
    const inv = store.invoices.find(
      (i) => i.id === invoiceId && i.organization_id === ctx.organizationId
    );
    if (!inv) return null;
    const vendor = store.vendors.find((v) => v.id === inv.vendor_id);
    const po = inv.purchase_order_id
      ? store.purchaseOrders.find((p) => p.id === inv.purchase_order_id) ?? null
      : null;
    const exceptions = store.exceptions
      .filter((e) => e.invoice_id === inv.id)
      .map((exc) => ({
        ...exc,
        resolutions: store.resolutions.filter((r) => r.exception_id === exc.id),
      }));
    return {
      invoice: {
        ...inv,
        vendor: vendor
          ? { id: vendor.id, vendor_code: vendor.vendor_code, vendor_name: vendor.vendor_name }
          : undefined,
      },
      purchaseOrder: po,
      exceptions,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  const { data: inv } = await supabase
    .from("invoices")
    .select("*, items:invoice_items(*), vendor:vendors(id, vendor_code, vendor_name)")
    .eq("id", invoiceId)
    .eq("organization_id", ctx.organizationId)
    .single();
  if (!inv) return null;
  const po = inv.purchase_order_id ? await getPurchaseOrderById(ctx, inv.purchase_order_id) : null;
  const { data: exceptions } = await supabase
    .from("invoice_exceptions")
    .select("*, resolutions:exception_resolutions(*)")
    .eq("invoice_id", invoiceId)
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false });

  return {
    invoice: inv as Invoice,
    purchaseOrder: po,
    exceptions: (exceptions ?? []) as InvoiceException[],
  };
}

export async function createInvoiceAndMatch(
  ctx: AuthContext,
  input: {
    vendor_id: string;
    purchase_order_id?: string | null;
    po_number_raw?: string | null;
    invoice_number: string;
    invoice_date: string;
    due_date?: string | null;
    payment_terms?: string | null;
    currency: string;
    subtotal?: number;
    tax_amount?: number;
    total_amount?: number;
    extraction_status: Invoice["extraction_status"];
    allow_duplicate_override?: boolean;
    original_file_path?: string | null;
    items: Array<{ item_description: string; quantity: number; unit_price: number; tax_rate: number }>;
  }
): Promise<{ invoice: Invoice; exceptions: InvoiceException[] }> {
  const vendor = await getVendorById(ctx, input.vendor_id);
  if (!vendor) throw new AppError("Vendor not found in your organization.", 404, "VENDOR_NOT_FOUND");

  // Resolve PO by ID or raw PO number within the same org + vendor
  let po: (PurchaseOrder & { items: LineItem[] }) | null = null;
  if (input.purchase_order_id) {
    po = await getPurchaseOrderById(ctx, input.purchase_order_id);
    if (po && po.vendor_id !== vendor.id) {
      throw new AppError("Selected purchase order belongs to a different vendor.", 400, "PO_VENDOR_MISMATCH");
    }
  } else if (input.po_number_raw) {
    const vendorPos = await listPurchaseOrders(ctx, vendor.id);
    const match = vendorPos.find(
      (p) => p.po_number.toLowerCase() === input.po_number_raw!.trim().toLowerCase()
    );
    if (match) po = { ...match, items: match.items ?? [] };
  }

  const computed = calculateDocumentTotals(input.items, input.currency);
  const subtotal = input.subtotal ?? computed.subtotal;
  const taxAmount = input.tax_amount ?? computed.taxAmount;
  const totalAmount = input.total_amount ?? computed.totalAmount;

  const itemsWithTotals: LineItem[] = input.items.map((item) => ({
    id: randomUUID(),
    ...item,
    line_total: calculateLineTotals(item.quantity, item.unit_price, item.tax_rate, input.currency)
      .lineSubtotal.toNumber(),
  }));

  const existingInvoices = await listInvoices(ctx, vendor.id);
  const existingNumbers = existingInvoices.map((i) => i.invoice_number);

  const generatedExceptions = runDeterministicMatching({
    invoice: {
      invoice_number: input.invoice_number,
      vendor_id: vendor.id,
      currency: input.currency,
      subtotal,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      payment_terms: input.payment_terms ?? null,
      po_number_raw: input.po_number_raw ?? po?.po_number ?? null,
      items: itemsWithTotals,
    },
    purchaseOrder: po,
    existingInvoiceNumbersForVendor: existingNumbers,
    tolerances: {
      priceTolerancePct: Number(ctx.organization.matching_price_tolerance_pct || 0),
      amountTolerance: Number(ctx.organization.matching_amount_tolerance || 0),
    },
  });

  const processingStatus: Invoice["processing_status"] =
    generatedExceptions.length > 0 ? "exception_open" : "matched";

  const now = new Date().toISOString();

  if (ctx.mode === "demo") {
    const store = getDemoStore();
    const invoice: Invoice = {
      id: randomUUID(),
      organization_id: ctx.organizationId,
      vendor_id: vendor.id,
      purchase_order_id: po?.id ?? null,
      po_number_raw: input.po_number_raw ?? po?.po_number ?? null,
      invoice_number: input.invoice_number,
      invoice_date: input.invoice_date,
      due_date: input.due_date || null,
      payment_terms: input.payment_terms || vendor.default_payment_terms,
      currency: input.currency,
      subtotal,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      original_file_path: input.original_file_path ?? null,
      extraction_status: input.extraction_status,
      processing_status: processingStatus,
      allow_duplicate_override: Boolean(input.allow_duplicate_override),
      is_synthetic: true,
      created_at: now,
      items: itemsWithTotals,
    };
    store.invoices.unshift(invoice);

    const storedExceptions: InvoiceException[] = generatedExceptions.map((exc) => ({
      id: randomUUID(),
      organization_id: ctx.organizationId,
      invoice_id: invoice.id,
      ...exc,
      status: "open",
      created_at: now,
    }));
    store.exceptions.unshift(...storedExceptions);

    await writeAuditLog(ctx, {
      action: "invoice.created",
      entity_type: "invoice",
      entity_id: invoice.id,
      metadata: {
        invoice_number: invoice.invoice_number,
        po_number: po?.po_number ?? null,
        processing_status: processingStatus,
        exceptions_generated: storedExceptions.length,
      },
    });

    return { invoice, exceptions: storedExceptions };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");

  const { data: inv, error: invError } = await supabase
    .from("invoices")
    .insert({
      organization_id: ctx.organizationId,
      vendor_id: vendor.id,
      purchase_order_id: po?.id ?? null,
      po_number_raw: input.po_number_raw ?? po?.po_number ?? null,
      invoice_number: input.invoice_number,
      invoice_date: input.invoice_date,
      due_date: input.due_date || null,
      payment_terms: input.payment_terms || vendor.default_payment_terms,
      currency: input.currency,
      subtotal,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      original_file_path: input.original_file_path ?? null,
      extraction_status: input.extraction_status,
      processing_status: processingStatus,
      allow_duplicate_override: Boolean(input.allow_duplicate_override),
    })
    .select("*")
    .single();
  if (invError) throw new AppError(invError.message, 400, "DB_ERROR");

  await supabase.from("invoice_items").insert(
    itemsWithTotals.map((item) => ({
      invoice_id: inv.id,
      item_description: item.item_description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      tax_rate: item.tax_rate,
      line_total: item.line_total,
    }))
  );

  let storedExceptions: InvoiceException[] = [];
  if (generatedExceptions.length > 0) {
    const { data: excRows, error: excError } = await supabase
      .from("invoice_exceptions")
      .insert(
        generatedExceptions.map((exc) => ({
          organization_id: ctx.organizationId,
          invoice_id: inv.id,
          ...exc,
          status: "open",
        }))
      )
      .select("*");
    if (excError) throw new AppError(excError.message, 500, "DB_ERROR");
    storedExceptions = (excRows ?? []) as InvoiceException[];
  }

  await writeAuditLog(ctx, {
    action: "invoice.created",
    entity_type: "invoice",
    entity_id: inv.id,
    metadata: {
      invoice_number: inv.invoice_number,
      po_number: po?.po_number ?? null,
      processing_status: processingStatus,
      exceptions_generated: storedExceptions.length,
    },
  });

  return {
    invoice: { ...(inv as Invoice), items: itemsWithTotals },
    exceptions: storedExceptions,
  };
}

export async function listExceptions(
  ctx: AuthContext,
  filters?: { status?: string; vendorId?: string }
): Promise<InvoiceException[]> {
  if (ctx.mode === "demo") {
    const store = getDemoStore();
    return store.exceptions
      .filter((e) => {
        if (e.organization_id !== ctx.organizationId) return false;
        if (filters?.status && e.status !== filters.status) return false;
        if (filters?.vendorId) {
          const inv = store.invoices.find((i) => i.id === e.invoice_id);
          if (!inv || inv.vendor_id !== filters.vendorId) return false;
        }
        return true;
      })
      .map((exc) => {
        const inv = store.invoices.find((i) => i.id === exc.invoice_id);
        const vendor = inv ? store.vendors.find((v) => v.id === inv.vendor_id) : undefined;
        const po = inv?.purchase_order_id
          ? store.purchaseOrders.find((p) => p.id === inv.purchase_order_id) ?? null
          : null;
        return {
          ...exc,
          invoice: inv
            ? {
                id: inv.id,
                invoice_number: inv.invoice_number,
                vendor_id: inv.vendor_id,
                currency: inv.currency,
                total_amount: inv.total_amount,
                subtotal: inv.subtotal,
                vendor: vendor
                  ? { id: vendor.id, vendor_name: vendor.vendor_name, vendor_code: vendor.vendor_code }
                  : undefined,
                purchase_order: po
                  ? {
                      id: po.id,
                      po_number: po.po_number,
                      total_amount: po.total_amount,
                      subtotal: po.subtotal,
                    }
                  : null,
              }
            : undefined,
          resolutions: store.resolutions.filter((r) => r.exception_id === exc.id),
        };
      });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  let query = supabase
    .from("invoice_exceptions")
    .select(
      "*, invoice:invoices(id, invoice_number, vendor_id, currency, total_amount, subtotal, vendor:vendors(id, vendor_name, vendor_code), purchase_order:purchase_orders(id, po_number, total_amount, subtotal)), resolutions:exception_resolutions(*)"
    )
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false });
  if (filters?.status) query = query.eq("status", filters.status);
  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, "DB_ERROR");
  const rows = (data ?? []) as InvoiceException[];
  if (filters?.vendorId) {
    return rows.filter((r) => r.invoice?.vendor_id === filters.vendorId);
  }
  return rows;
}

export async function getExceptionById(
  ctx: AuthContext,
  exceptionId: string
): Promise<InvoiceException | null> {
  const all = await listExceptions(ctx);
  return all.find((e) => e.id === exceptionId) ?? null;
}

export async function recordResolution(
  ctx: AuthContext,
  exceptionId: string,
  input: { decision: ResolutionDecision; explanation: string }
): Promise<{ resolution: ExceptionResolution; exception: InvoiceException }> {
  const exc = await getExceptionById(ctx, exceptionId);
  if (!exc) throw new AppError("Exception not found in your organization.", 404, "EXCEPTION_NOT_FOUND");

  const now = new Date().toISOString();

  if (ctx.mode === "demo") {
    const store = getDemoStore();
    const resolution: ExceptionResolution = {
      id: randomUUID(),
      organization_id: ctx.organizationId,
      exception_id: exceptionId,
      decision: input.decision,
      explanation: input.explanation,
      resolved_by: ctx.userId,
      resolved_by_name: ctx.profile.full_name,
      created_at: now,
    };
    store.resolutions.unshift(resolution);
    const targetExc = store.exceptions.find((e) => e.id === exceptionId);
    if (targetExc) {
      targetExc.status = input.decision === "false_positive" ? "dismissed" : "resolved";
      // Update invoice processing status if all exceptions are resolved
      const invExceptions = store.exceptions.filter((e) => e.invoice_id === targetExc.invoice_id);
      const anyOpen = invExceptions.some((e) => e.status === "open" || e.status === "in_review");
      const targetInv = store.invoices.find((i) => i.id === targetExc.invoice_id);
      if (targetInv && !anyOpen) {
        targetInv.processing_status = "resolved";
      }
    }
    await writeAuditLog(ctx, {
      action: "exception.resolved",
      entity_type: "invoice_exception",
      entity_id: exceptionId,
      metadata: { decision: input.decision, resolution_id: resolution.id },
    });
    return { resolution, exception: exc };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");

  const { data: resolution, error } = await supabase
    .from("exception_resolutions")
    .insert({
      organization_id: ctx.organizationId,
      exception_id: exceptionId,
      decision: input.decision,
      explanation: input.explanation,
      resolved_by: ctx.userId,
    })
    .select("*")
    .single();
  if (error) throw new AppError(error.message, 400, "DB_ERROR");

  const newStatus = input.decision === "false_positive" ? "dismissed" : "resolved";
  await supabase
    .from("invoice_exceptions")
    .update({ status: newStatus })
    .eq("id", exceptionId)
    .eq("organization_id", ctx.organizationId);

  const { data: remaining } = await supabase
    .from("invoice_exceptions")
    .select("id")
    .eq("invoice_id", exc.invoice_id)
    .in("status", ["open", "in_review"]);
  if (!remaining || remaining.length === 0) {
    await supabase
      .from("invoices")
      .update({ processing_status: "resolved" })
      .eq("id", exc.invoice_id)
      .eq("organization_id", ctx.organizationId);
  }

  await writeAuditLog(ctx, {
    action: "exception.resolved",
    entity_type: "invoice_exception",
    entity_id: exceptionId,
    metadata: { decision: input.decision, resolution_id: resolution.id },
  });

  return { resolution: resolution as ExceptionResolution, exception: exc };
}

export async function recordMemoryEvent(
  ctx: AuthContext,
  event: Omit<VendorMemoryEvent, "id" | "organization_id" | "created_at">
): Promise<VendorMemoryEvent> {
  const now = new Date().toISOString();
  if (ctx.mode === "demo") {
    const store = getDemoStore();
    const existing = store.memoryEvents.find((m) => m.idempotency_key === event.idempotency_key);
    if (existing) return existing;

    const record: VendorMemoryEvent = {
      id: randomUUID(),
      organization_id: ctx.organizationId,
      ...event,
      created_at: now,
    };
    store.memoryEvents.unshift(record);
    return record;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");

  const { data: existing } = await supabase
    .from("vendor_memory_events")
    .select("*")
    .eq("idempotency_key", event.idempotency_key)
    .maybeSingle();
  if (existing) return existing as VendorMemoryEvent;

  const { data, error } = await supabase
    .from("vendor_memory_events")
    .insert({
      organization_id: ctx.organizationId,
      ...event,
    })
    .select("*")
    .single();
  if (error) throw new AppError(error.message, 400, "DB_ERROR");
  return data as VendorMemoryEvent;
}

export async function listMemoryEvents(
  ctx: AuthContext,
  vendorId?: string
): Promise<VendorMemoryEvent[]> {
  if (ctx.mode === "demo") {
    const store = getDemoStore();
    return store.memoryEvents
      .filter(
        (m) =>
          m.organization_id === ctx.organizationId &&
          (!vendorId || m.vendor_id === vendorId)
      )
      .map((m) => {
        const vendor = store.vendors.find((v) => v.id === m.vendor_id);
        const inv = m.source_invoice_id
          ? store.invoices.find((i) => i.id === m.source_invoice_id)
          : null;
        return {
          ...m,
          vendor: vendor
            ? { id: vendor.id, vendor_name: vendor.vendor_name, vendor_code: vendor.vendor_code }
            : undefined,
          source_invoice: inv ? { id: inv.id, invoice_number: inv.invoice_number } : null,
        };
      });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  let query = supabase
    .from("vendor_memory_events")
    .select("*, vendor:vendors(id, vendor_name, vendor_code), source_invoice:invoices(id, invoice_number)")
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false });
  if (vendorId) query = query.eq("vendor_id", vendorId);
  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, "DB_ERROR");
  return (data ?? []) as VendorMemoryEvent[];
}

export async function listAuditLogs(ctx: AuthContext): Promise<AuditLog[]> {
  if (ctx.mode === "demo") {
    return getDemoStore().auditLogs.slice(0, 50);
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  const { data } = await supabase
    .from("audit_logs")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data ?? []) as AuditLog[];
}

export async function deleteInvoice(
  ctx: AuthContext,
  invoiceId: string
): Promise<boolean> {
  if (ctx.mode === "demo") {
    const store = getDemoStore();
    const idx = store.invoices.findIndex(
      (i) => i.id === invoiceId && i.organization_id === ctx.organizationId
    );
    if (idx === -1) return false;
    store.invoices.splice(idx, 1);
    const removedExcIds = new Set(
      store.exceptions.filter((e) => e.invoice_id === invoiceId).map((e) => e.id)
    );
    store.exceptions = store.exceptions.filter((e) => e.invoice_id !== invoiceId);
    store.resolutions = store.resolutions.filter((r) => !removedExcIds.has(r.exception_id));
    await writeAuditLog(ctx, {
      action: "invoice.deleted",
      entity_type: "invoice",
      entity_id: invoiceId,
      metadata: { mode: "demo" },
    });
    return true;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new AppError("Database unavailable", 500, "DB_UNAVAILABLE");
  const { error } = await supabase
    .from("invoices")
    .delete()
    .eq("id", invoiceId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new AppError(error.message, 400, "DB_ERROR");
  await writeAuditLog(ctx, {
    action: "invoice.deleted",
    entity_type: "invoice",
    entity_id: invoiceId,
    metadata: { mode: "supabase" },
  });
  return true;
}

export async function getDashboardMetrics(ctx: AuthContext): Promise<DashboardMetrics> {
  const [vendors, purchaseOrders, invoices, exceptions] = await Promise.all([
    listVendors(ctx),
    listPurchaseOrders(ctx),
    listInvoices(ctx),
    listExceptions(ctx),
  ]);

  const defaultCurrency = ctx.organization.default_currency || "INR";
  const pendingExceptions = exceptions.filter(
    (e) => e.status === "open" || e.status === "in_review"
  ).length;
  const resolvedExceptions = exceptions.filter(
    (e) => e.status === "resolved" || e.status === "dismissed"
  ).length;
  const duplicateCandidates = exceptions.filter(
    (e) => e.exception_type === "duplicate_invoice"
  ).length;
  const vendorsUnderReview = vendors.filter((v) => v.status === "under_review").length;
  const activeVendors = vendors.filter((v) => v.status === "active").length;

  let totalInvoiceVal = new Decimal(0);
  let amountUnderReview = new Decimal(0);
  for (const inv of invoices) {
    totalInvoiceVal = totalInvoiceVal.add(inv.total_amount || 0);
    if (inv.processing_status === "exception_open" || inv.processing_status === "pending_review") {
      amountUnderReview = amountUnderReview.add(inv.total_amount || 0);
    }
  }

  return {
    total_invoices: invoices.length,
    pending_exceptions: pendingExceptions,
    resolved_exceptions: resolvedExceptions,
    duplicate_candidates: duplicateCandidates,
    vendors_under_review: vendorsUnderReview,
    total_purchase_orders: purchaseOrders.length,
    active_vendors: activeVendors,
    total_invoice_value: roundMoney(totalInvoiceVal, defaultCurrency).toNumber(),
    amount_under_review: roundMoney(amountUnderReview, defaultCurrency).toNumber(),
    default_currency: defaultCurrency,
    data_mode: ctx.mode,
    hindsight_status: getHindsightConnectivityStatus(),
    recent_invoices: invoices.slice(0, 6),
    recent_exceptions: exceptions.slice(0, 6),
  };
}
