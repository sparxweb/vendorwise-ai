"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";
import type { Vendor } from "@/types/domain";

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/vendors")
      .then((r) => r.json())
      .then((d) => setVendors(d.vendors ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Vendors</h1>
        <p className="mt-1 text-sm text-slate-600">
          Supplier master records scoped strictly to your organization. Click any vendor to inspect POs, invoices, and isolated memory history.
        </p>
      </div>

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
