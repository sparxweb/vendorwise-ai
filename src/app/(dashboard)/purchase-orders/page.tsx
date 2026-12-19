"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, statusTone } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/financial/money";
import { formatDate } from "@/lib/utils/format";
import type { PurchaseOrder } from "@/types/domain";

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/purchase-orders")
      .then((r) => r.json())
      .then((d) => setOrders(d.purchase_orders ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Purchase Orders</h1>
        <p className="mt-1 text-sm text-slate-600">
          Authoritative approved purchase orders used as the source of truth during invoice matching.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading purchase orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No purchase orders found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">PO Number</th>
                  <th className="px-4 py-2.5 font-medium">Vendor</th>
                  <th className="px-4 py-2.5 font-medium">Line Items</th>
                  <th className="px-4 py-2.5 font-medium">Subtotal</th>
                  <th className="px-4 py-2.5 font-medium">Tax</th>
                  <th className="px-4 py-2.5 font-medium">Total</th>
                  <th className="px-4 py-2.5 font-medium">Terms</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {po.po_number}
                      <div className="text-[11px] font-normal text-slate-500">
                        {formatDate(po.order_date)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/vendors/${po.vendor_id}`}
                        className="font-medium text-slate-800 hover:underline"
                      >
                        {po.vendor?.vendor_name ?? "—"}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {(po.items ?? []).map((item, idx) => (
                        <div key={idx}>
                          {item.item_description} — {item.quantity} ×{" "}
                          {formatCurrency(item.unit_price, po.currency)}
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatCurrency(po.subtotal, po.currency)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatCurrency(po.tax_amount, po.currency)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {formatCurrency(po.total_amount, po.currency)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{po.payment_terms}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Badge tone={statusTone(po.status)}>{po.status}</Badge>
                        {po.is_synthetic && <Badge tone="sky">synthetic</Badge>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
