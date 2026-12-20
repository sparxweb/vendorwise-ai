"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Upload, FileText, CheckCircle2, AlertTriangle } from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/financial/money";
import { formatDate } from "@/lib/utils/format";
import type { Invoice, PurchaseOrder, Vendor } from "@/types/domain";

interface ExtractionResponse {
  extraction_status: "extracted" | "ocr_required" | "failed" | "manual";
  message: string;
  raw_text_preview: string;
  fields: {
    vendor_name: string | null;
    tax_registration_number: string | null;
    invoice_number: string | null;
    invoice_date: string | null;
    due_date: string | null;
    po_number: string | null;
    currency: string | null;
    subtotal: number | null;
    tax_amount: number | null;
    total_amount: number | null;
  };
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [extractResult, setExtractResult] = useState<ExtractionResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);

  const [form, setForm] = useState({
    vendor_id: "",
    purchase_order_id: "",
    po_number_raw: "",
    invoice_number: "",
    invoice_date: "2026-12-19",
    payment_terms: "Net 30",
    currency: "INR",
    extraction_status: "manual" as "manual" | "extracted" | "ocr_required",
    item_description: "Precision Aluminum Bracket",
    quantity: "100",
    unit_price: "125",
    tax_rate: "18",
  });

  async function loadAll() {
    const [invRes, vRes, poRes] = await Promise.all([
      fetch("/api/v1/invoices"),
      fetch("/api/v1/vendors"),
      fetch("/api/v1/purchase-orders"),
    ]);
    const invData = await invRes.json();
    const vData = await vRes.json();
    const poData = await poRes.json();
    setInvoices(invData.invoices ?? []);
    const vendorList: Vendor[] = vData.vendors ?? [];
    setVendors(vendorList);
    setPurchaseOrders(poData.purchase_orders ?? []);

    if (vendorList.length > 0 && !form.vendor_id) {
      const alpha = vendorList.find((v) => v.vendor_code === "VENDOR-ALPHA-001") ?? vendorList[0];
      const po1021 = (poData.purchase_orders ?? []).find(
        (p: PurchaseOrder) => p.vendor_id === alpha.id
      );
      setForm((prev) => ({
        ...prev,
        vendor_id: alpha.id,
        purchase_order_id: po1021?.id ?? "",
        po_number_raw: po1021?.po_number ?? "",
      }));
    }
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/invoices/extract", { method: "POST", body: fd });
      const data: ExtractionResponse = await res.json();
      setExtractResult(data);
      if (data.extraction_status === "extracted") {
        setForm((prev) => ({
          ...prev,
          invoice_number: data.fields.invoice_number || prev.invoice_number,
          invoice_date: data.fields.invoice_date || prev.invoice_date,
          po_number_raw: data.fields.po_number || prev.po_number_raw,
          currency: data.fields.currency || prev.currency,
          extraction_status: "extracted",
        }));
      } else if (data.extraction_status === "ocr_required") {
        setForm((prev) => ({ ...prev, extraction_status: "ocr_required" }));
      }
    } catch {
      setFeedback({ tone: "red", text: "PDF upload failed. Please try again." });
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendor_id: form.vendor_id,
          purchase_order_id: form.purchase_order_id || null,
          po_number_raw: form.po_number_raw || null,
          invoice_number: form.invoice_number,
          invoice_date: form.invoice_date,
          payment_terms: form.payment_terms,
          currency: form.currency,
          extraction_status: form.extraction_status,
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
        setFeedback({ tone: "red", text: data?.error?.message ?? "Failed to create invoice." });
        return;
      }
      const excCount = data.exceptions?.length ?? 0;
      setFeedback({
        tone: "emerald",
        text:
          excCount > 0
            ? `Invoice ${data.invoice.invoice_number} saved. Deterministic matching detected ${excCount} exception(s). Open Exception Center to review.`
            : `Invoice ${data.invoice.invoice_number} saved and matched cleanly against its PO.`,
      });
      await loadAll();
    } catch {
      setFeedback({ tone: "red", text: "Unexpected error submitting invoice." });
    } finally {
      setSubmitting(false);
    }
  }

  function prefillSyntheticDemo(invNum: string) {
    const alpha = vendors.find((v) => v.vendor_code === "VENDOR-ALPHA-001");
    const po1021 = purchaseOrders.find((p) => p.po_number === "PO-1021");
    if (!alpha) return;
    setForm({
      vendor_id: alpha.id,
      purchase_order_id: po1021?.id ?? "",
      po_number_raw: "PO-1021",
      invoice_number: invNum,
      invoice_date: "2026-12-19",
      payment_terms: "Net 30",
      currency: "INR",
      extraction_status: "manual",
      item_description: "Precision Aluminum Bracket",
      quantity: "100",
      unit_price: "125",
      tax_rate: "18",
    });
  }

  async function handleDeleteInvoice(id: string, invoiceNumber: string) {
    if (!window.confirm(`Delete invoice ${invoiceNumber}? This removes it from the active workspace.`)) {
      return;
    }
    setDeletingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/invoices/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        setFeedback({ tone: "red", text: data?.error?.message ?? "Failed to delete invoice." });
        return;
      }
      setFeedback({ tone: "emerald", text: `Invoice ${invoiceNumber} deleted.` });
      await loadAll();
    } catch {
      setFeedback({ tone: "red", text: "Unexpected error deleting invoice." });
    } finally {
      setDeletingId(null);
    }
  }

  const vendorPos = purchaseOrders.filter((p) => p.vendor_id === form.vendor_id);
  const filteredInvoices = invoices.filter((inv) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      inv.invoice_number.toLowerCase().includes(q) ||
      (inv.vendor?.vendor_name ?? "").toLowerCase().includes(q) ||
      (inv.purchase_order?.po_number ?? inv.po_number_raw ?? "").toLowerCase().includes(q);
    const matchesStatus = statusFilter === "all" || inv.processing_status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Invoices</h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload selectable-text PDF invoices, review extracted fields, and run deterministic PO matching.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => prefillSyntheticDemo("INV-2041")}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Load Synthetic INV-2041
          </button>
          <button
            type="button"
            onClick={() => prefillSyntheticDemo("INV-2042")}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Load Synthetic INV-2042
          </button>
        </div>
      </div>

      {/* Upload & Extraction Review */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Upload className="h-4 w-4 text-slate-500" />
            PDF Invoice Extraction
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Accepts selectable-text PDFs up to 10 MB. Scanned PDFs are flagged explicitly as OCR Required.
          </p>
          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center hover:bg-slate-100">
            <FileText className="h-6 w-6 text-slate-400" />
            <span className="mt-2 text-xs font-medium text-slate-700">
              {uploading ? "Extracting text..." : "Choose PDF invoice to extract"}
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handlePdfUpload}
              className="hidden"
            />
          </label>

          {extractResult && (
            <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">Extraction Result</span>
                <Badge tone={statusTone(extractResult.extraction_status)}>
                  {extractResult.extraction_status.replace(/_/g, " ")}
                </Badge>
              </div>
              <p className="mt-1.5 text-slate-600">{extractResult.message}</p>
            </div>
          )}
        </section>

        {/* Review & Submit Form */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Review &amp; Match Invoice
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Confirm every extracted or entered field before running deterministic matching against the approved PO.
          </p>

          {feedback && (
            <div
              className={`mt-3 flex items-start gap-2 rounded-md border p-3 text-xs ${
                feedback.tone === "emerald"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {feedback.tone === "emerald" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Vendor</label>
              <select
                required
                value={form.vendor_id}
                onChange={(e) => setForm({ ...form, vendor_id: e.target.value, purchase_order_id: "" })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vendor_name} ({v.vendor_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Purchase Order</label>
              <select
                value={form.purchase_order_id}
                onChange={(e) => {
                  const po = vendorPos.find((p) => p.id === e.target.value);
                  setForm({
                    ...form,
                    purchase_order_id: e.target.value,
                    po_number_raw: po?.po_number ?? "",
                  });
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              >
                <option value="">No linked PO</option>
                {vendorPos.map((po) => (
                  <option key={po.id} value={po.id}>
                    {po.po_number} ({formatCurrency(po.subtotal, po.currency)} subtotal)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Invoice Number</label>
              <input
                required
                value={form.invoice_number}
                onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
                placeholder="INV-2041"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Invoice Date</label>
              <input
                required
                type="date"
                value={form.invoice_date}
                onChange={(e) => setForm({ ...form, invoice_date: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Line Item Description</label>
              <input
                required
                value={form.item_description}
                onChange={(e) => setForm({ ...form, item_description: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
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
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Unit Price ({form.currency})
              </label>
              <input
                required
                type="number"
                step="0.01"
                value={form.unit_price}
                onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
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
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Payment Terms</label>
              <input
                value={form.payment_terms}
                onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? "Matching..." : "Save Invoice & Run Matching Engine"}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Invoices Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Processed Invoices ({filteredInvoices.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice, vendor, PO..."
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs focus:border-slate-900 focus:outline-none"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter invoices by status"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs focus:border-slate-900 focus:outline-none"
            >
              <option value="all">All statuses</option>
              <option value="exception_open">Exception open</option>
              <option value="matched">Matched</option>
              <option value="resolved">Resolved</option>
              <option value="pending_review">Pending review</option>
            </select>
          </div>
        </div>
        {filteredInvoices.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No matching invoices found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Invoice #</th>
                  <th className="px-4 py-2.5 font-medium">Vendor</th>
                  <th className="px-4 py-2.5 font-medium">PO #</th>
                  <th className="px-4 py-2.5 font-medium">Subtotal</th>
                  <th className="px-4 py-2.5 font-medium">Total</th>
                  <th className="px-4 py-2.5 font-medium">Exceptions</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {inv.invoice_number}
                      <div className="text-[11px] font-normal text-slate-500">
                        {formatDate(inv.invoice_date)}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/vendors/${inv.vendor_id}`}
                        className="font-medium text-slate-800 hover:underline"
                      >
                        {inv.vendor?.vendor_name ?? "—"}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {inv.purchase_order?.po_number ?? inv.po_number_raw ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {formatCurrency(inv.subtotal, inv.currency)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {formatCurrency(inv.total_amount, inv.currency)}
                    </td>
                    <td className="px-4 py-2.5">
                      {(inv.exceptions_count ?? 0) > 0 ? (
                        <Link href="/exceptions" className="font-medium text-red-700 hover:underline">
                          {inv.exceptions_count} exception(s)
                        </Link>
                      ) : (
                        <span className="text-emerald-700">0</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={statusTone(inv.processing_status)}>
                        {inv.processing_status.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={deletingId === inv.id}
                        onClick={() => void handleDeleteInvoice(inv.id, inv.invoice_number)}
                        className="text-[11px] font-medium text-red-600 hover:underline disabled:opacity-50"
                      >
                        {deletingId === inv.id ? "Deleting..." : "Delete"}
                      </button>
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
