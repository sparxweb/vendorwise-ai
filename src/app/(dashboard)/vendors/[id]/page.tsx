"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Brain, Bot } from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";
import { EXCEPTION_TYPE_LABELS, MEMORY_STATUS_LABELS } from "@/config/app";
import { formatCurrency } from "@/lib/financial/money";
import { formatDate, formatDateTime } from "@/lib/utils/format";
import type {
  Invoice,
  InvoiceException,
  PurchaseOrder,
  Vendor,
  VendorMemoryEvent,
} from "@/types/domain";

interface VendorDetailPayload {
  vendor: Vendor;
  purchase_orders: PurchaseOrder[];
  invoices: Invoice[];
  exceptions: InvoiceException[];
  memory_events: VendorMemoryEvent[];
}

export default function VendorDetailPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<VendorDetailPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.id) return;
    fetch(`/api/v1/vendors/${params.id}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Vendor not found"))))
      .then((json: VendorDetailPayload) => setData(json))
      .catch((err: Error) => setError(err.message));
  }, [params?.id]);

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-slate-500">Loading vendor record...</div>;
  }

  const { vendor, purchase_orders, invoices, exceptions, memory_events } = data;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/vendors"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Vendors
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {vendor.vendor_name}
            </h1>
            <p className="mt-0.5 font-mono text-xs text-slate-500">
              {vendor.vendor_code} · Tax ID: {vendor.tax_registration_number ?? "—"} · Terms:{" "}
              {vendor.default_payment_terms} · Currency: {vendor.currency}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={statusTone(vendor.status)}>{vendor.status.replace(/_/g, " ")}</Badge>
            {vendor.is_synthetic && <Badge tone="sky">synthetic</Badge>}
            <Link
              href={`/assistant?vendor_id=${vendor.id}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Bot className="h-3.5 w-3.5" />
              Ask AI About Vendor
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Purchase Orders */}
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Purchase Orders ({purchase_orders.length})
            </h2>
          </div>
          {purchase_orders.length === 0 ? (
            <div className="p-4 text-xs text-slate-500">No purchase orders linked.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {purchase_orders.map((po) => (
                <div key={po.id} className="px-4 py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{po.po_number}</span>
                    <Badge tone={statusTone(po.status)}>{po.status}</Badge>
                  </div>
                  <div className="mt-1 text-slate-600">
                    Subtotal: {formatCurrency(po.subtotal, po.currency)} · Total:{" "}
                    {formatCurrency(po.total_amount, po.currency)} · {formatDate(po.order_date)}
                  </div>
                  {(po.items ?? []).map((item, idx) => (
                    <div key={idx} className="mt-1 text-[11px] text-slate-500">
                      {item.item_description}: {item.quantity} units @{" "}
                      {formatCurrency(item.unit_price, po.currency)}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Invoices */}
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Invoices ({invoices.length})
            </h2>
          </div>
          {invoices.length === 0 ? (
            <div className="p-4 text-xs text-slate-500">No invoices processed for this vendor yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between px-4 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{inv.invoice_number}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatDate(inv.invoice_date)} · Subtotal:{" "}
                      {formatCurrency(inv.subtotal, inv.currency)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {formatCurrency(inv.total_amount, inv.currency)}
                    </span>
                    <Badge tone={statusTone(inv.processing_status)}>
                      {inv.processing_status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Exceptions */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Vendor Exceptions ({exceptions.length})
          </h2>
        </div>
        {exceptions.length === 0 ? (
          <div className="p-4 text-xs text-slate-500">No exceptions recorded for this vendor.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {exceptions.map((exc) => (
              <div key={exc.id} className="px-4 py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {EXCEPTION_TYPE_LABELS[exc.exception_type] ?? exc.exception_type}
                  </span>
                  <div className="flex gap-1.5">
                    <Badge tone={statusTone(exc.severity)}>{exc.severity}</Badge>
                    <Badge tone={statusTone(exc.status)}>{exc.status}</Badge>
                  </div>
                </div>
                <p className="mt-1 text-slate-600">{exc.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Memory Events */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
          <Brain className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">
            Isolated Memory Event Ledger ({memory_events.length})
          </h2>
        </div>
        {memory_events.length === 0 ? (
          <div className="p-4 text-xs text-slate-500">
            No Hindsight memory events recorded for {vendor.vendor_name} yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {memory_events.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold uppercase text-slate-700">{ev.event_type}</span>{" "}
                  <span className="text-slate-600">{ev.summary}</span>
                  <div className="text-[11px] text-slate-400">
                    Bank: {ev.hindsight_bank_id} · {formatDateTime(ev.created_at)}
                  </div>
                </div>
                <Badge tone={statusTone(ev.retain_status)}>
                  {MEMORY_STATUS_LABELS[ev.retain_status] ?? ev.retain_status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
