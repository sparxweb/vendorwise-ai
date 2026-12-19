"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, CheckCircle2, AlertTriangle } from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/financial/money";
import { formatDate } from "@/lib/utils/format";
import type { PurchaseOrder, Vendor } from "@/types/domain";

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);
  const [form, setForm] = useState({
    vendor_id: "",
    po_number: "",
    order_date: "2026-12-19",
    payment_terms: "Net 30",
    currency: "INR",
    item_description: "",
    quantity: "100",
    unit_price: "120",
    tax_rate: "18",
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [poRes, vRes] = await Promise.all([
        fetch("/api/v1/purchase-orders"),
        fetch("/api/v1/vendors"),
      ]);
      const poData = await poRes.json();
      const vData = await vRes.json();
      setOrders(poData.purchase_orders ?? []);
      const vList: Vendor[] = vData.vendors ?? [];
      setVendors(vList);
      if (vList.length > 0 && !form.vendor_id) {
        setForm((prev) => ({ ...prev, vendor_id: vList[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendor_id: form.vendor_id,
          po_number: form.po_number,
          order_date: form.order_date,
          payment_terms: form.payment_terms,
          currency: form.currency,
          status: "approved",
          items: [
            {
              item_description: form.item_description,
              quantity: Number(form.quantity),
              unit_price: Number(form.unit_price),
              tax_rate: Number(form.tax_rate),
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "red", text: data?.error?.message ?? "Failed to create purchase order." });
        return;
      }
      setFeedback({
        tone: "emerald",
        text: `Purchase order ${data.purchase_order.po_number} created (${formatCurrency(
          data.purchase_order.total_amount,
          data.purchase_order.currency
        )}).`,
      });
      setForm((prev) => ({ ...prev, po_number: "", item_description: "" }));
      setShowForm(false);
      await loadAll();
    } catch {
      setFeedback({ tone: "red", text: "Unexpected error creating purchase order." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Purchase Orders</h1>
          <p className="mt-1 text-sm text-slate-600">
            Authoritative approved purchase orders used as the source of truth during invoice matching.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm ? "Cancel" : "Create Purchase Order"}
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-md border p-3 text-xs ${
            feedback.tone === "emerald"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.tone === "emerald" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {showForm && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Create Approved Purchase Order</h2>
          <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Vendor</label>
              <select
                required
                value={form.vendor_id}
                onChange={(e) => setForm({ ...form, vendor_id: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vendor_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">PO Number</label>
              <input
                required
                value={form.po_number}
                onChange={(e) => setForm({ ...form, po_number: e.target.value })}
                placeholder="PO-3001"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Order Date</label>
              <input
                required
                type="date"
                value={form.order_date}
                onChange={(e) => setForm({ ...form, order_date: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Line Item Description</label>
              <input
                required
                value={form.item_description}
                onChange={(e) => setForm({ ...form, item_description: e.target.value })}
                placeholder="Industrial Sensor Assembly"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Currency</label>
              <input
                required
                maxLength={3}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Quantity</label>
              <input
                required
                type="number"
                step="any"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Unit Price</label>
              <input
                required
                type="number"
                step="0.01"
                value={form.unit_price}
                onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Tax Rate (%)</label>
              <input
                required
                type="number"
                step="0.01"
                value={form.tax_rate}
                onChange={(e) => setForm({ ...form, tax_rate: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="sm:col-span-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create Purchase Order"}
              </button>
            </div>
          </form>
        </section>
      )}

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
