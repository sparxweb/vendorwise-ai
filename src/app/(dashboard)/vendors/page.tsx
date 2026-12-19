"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, CheckCircle2, AlertTriangle } from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";
import type { Vendor } from "@/types/domain";

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);
  const [form, setForm] = useState({
    vendor_code: "",
    vendor_name: "",
    email: "",
    tax_registration_number: "",
    default_payment_terms: "Net 30",
    currency: "INR",
    status: "active" as Vendor["status"],
  });

  async function loadVendors() {
    setLoading(true);
    try {
      const r = await fetch("/api/v1/vendors");
      const d = await r.json();
      setVendors(d.vendors ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadVendors();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "red", text: data?.error?.message ?? "Failed to create vendor." });
        return;
      }
      setFeedback({ tone: "emerald", text: `Vendor "${data.vendor.vendor_name}" registered.` });
      setForm({
        vendor_code: "",
        vendor_name: "",
        email: "",
        tax_registration_number: "",
        default_payment_terms: "Net 30",
        currency: "INR",
        status: "active",
      });
      setShowForm(false);
      await loadVendors();
    } catch {
      setFeedback({ tone: "red", text: "Unexpected error creating vendor." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Vendors</h1>
          <p className="mt-1 text-sm text-slate-600">
            Supplier master records scoped strictly to your organization. Click any vendor to inspect POs, invoices, and isolated memory history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm ? "Cancel" : "Register Vendor"}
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
          <h2 className="text-sm font-semibold text-slate-900">Register New Vendor</h2>
          <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Vendor Code</label>
              <input
                required
                value={form.vendor_code}
                onChange={(e) => setForm({ ...form, vendor_code: e.target.value })}
                placeholder="VENDOR-GAMMA-003"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Vendor Name</label>
              <input
                required
                value={form.vendor_name}
                onChange={(e) => setForm({ ...form, vendor_name: e.target.value })}
                placeholder="Gamma Precision Tools"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Billing Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="ap@vendor.example"
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Tax ID / GSTIN</label>
              <input
                value={form.tax_registration_number}
                onChange={(e) => setForm({ ...form, tax_registration_number: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Payment Terms</label>
              <input
                required
                value={form.default_payment_terms}
                onChange={(e) => setForm({ ...form, default_payment_terms: e.target.value })}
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
            <div className="sm:col-span-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Save Vendor"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading vendors...</div>
        ) : vendors.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No vendors found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Vendor</th>
                  <th className="px-4 py-2.5 font-medium">Code</th>
                  <th className="px-4 py-2.5 font-medium">Tax ID</th>
                  <th className="px-4 py-2.5 font-medium">Payment Terms</th>
                  <th className="px-4 py-2.5 font-medium">Currency</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {v.vendor_name}
                      <div className="text-[11px] font-normal text-slate-500">
                        {v.email ?? "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                      {v.vendor_code}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                      {v.tax_registration_number ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{v.default_payment_terms}</td>
                    <td className="px-4 py-3 text-slate-700">{v.currency}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Badge tone={statusTone(v.status)}>{v.status.replace(/_/g, " ")}</Badge>
                        {v.is_synthetic && <Badge tone="sky">synthetic</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/vendors/${v.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-800 hover:underline"
                      >
                        Inspect
                        <ArrowRight className="h-3 w-3" />
                      </Link>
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
