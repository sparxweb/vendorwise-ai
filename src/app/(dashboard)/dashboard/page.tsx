"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Copy,
  FileText,
  Building2,
} from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";
import { EXCEPTION_TYPE_LABELS, MEMORY_STATUS_LABELS } from "@/config/app";
import { formatCurrency } from "@/lib/financial/money";
import { formatDate } from "@/lib/utils/format";
import type { DashboardMetrics } from "@/types/domain";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  async function loadDashboard() {
    try {
      const res = await fetch("/api/v1/dashboard");
      if (!res.ok) throw new Error("Failed to load dashboard metrics");
      const json: DashboardMetrics = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard metrics");
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  async function handleResetDemo() {
    setResetting(true);
    setResetMsg(null);
    try {
      const res = await fetch("/api/v1/demo/reset", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setResetMsg(json?.error?.message ?? "Failed to reset demo data.");
        return;
      }
      setResetMsg(json.message);
      await loadDashboard();
    } catch {
      setResetMsg("Unexpected error resetting demo scenario.");
    } finally {
      setResetting(false);
    }
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-slate-500">Loading workspace metrics...</div>;
  }

  const kpis = [
    {
      label: "Processed Invoices",
      value: data.total_invoices,
      icon: FileText,
      href: "/invoices",
      accent: "text-slate-900",
    },
    {
      label: "Pending Exceptions",
      value: data.pending_exceptions,
      icon: AlertTriangle,
      href: "/exceptions",
      accent: data.pending_exceptions > 0 ? "text-red-700" : "text-slate-900",
    },
    {
      label: "Resolved Exceptions",
      value: data.resolved_exceptions,
      icon: CheckCircle2,
      href: "/exceptions",
      accent: "text-emerald-700",
    },
    {
      label: "Duplicate Candidates",
      value: data.duplicate_candidates,
      icon: Copy,
      href: "/exceptions",
      accent: data.duplicate_candidates > 0 ? "text-amber-700" : "text-slate-900",
    },
    {
      label: "Vendors Under Review",
      value: data.vendors_under_review,
      icon: Building2,
      href: "/vendors",
      accent: data.vendors_under_review > 0 ? "text-amber-700" : "text-slate-900",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Accounts Payable Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live invoice matching, open financial exceptions, and persistent Hindsight vendor memory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.data_mode === "demo" && (
            <>
              <Badge tone="sky">DEMO DATA (Synthetic)</Badge>
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={resetting}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {resetting ? "Resetting..." : "Reset Demo"}
              </button>
            </>
          )}
          <Badge tone={statusTone(data.hindsight_status)}>
            <Brain className="mr-1 h-3 w-3" />
            Hindsight: {MEMORY_STATUS_LABELS[data.hindsight_status] ?? data.hindsight_status}
          </Badge>
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Process Invoice
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {resetMsg && (
        <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
          {resetMsg}
        </div>
      )}

      {data.data_mode === "demo" && (
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <strong className="text-slate-900">Synthetic Demonstration Mode:</strong> Supabase credentials are not configured, so this workspace runs on reproducible synthetic records (<em>Alpha Components / PO-1021</em> and <em>Beta Industrial Logistics / PO-2040</em>). Hindsight and Groq are never simulated—check{" "}
          <Link href="/settings" className="font-medium text-slate-900 underline">
            Settings
          </Link>{" "}
          for live integration status.
        </div>
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>{kpi.label}</span>
                <Icon className="h-4 w-4 text-slate-400" />
              </div>
              <div className={`mt-2 text-2xl font-bold tracking-tight ${kpi.accent}`}>
                {kpi.value}
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Invoices */}
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Recent Invoice Activity</h2>
            <Link href="/invoices" className="text-xs font-medium text-slate-600 hover:text-slate-900">
              View all
            </Link>
          </div>
          {data.recent_invoices.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-slate-700">No invoices processed yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Upload a PDF invoice or submit INV-2041 against PO-1021 to run the matching engine.
              </p>
              <Link
                href="/invoices"
                className="mt-3 inline-flex rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Go to Invoices
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-2 font-medium">Invoice</th>
                    <th className="px-4 py-2 font-medium">Vendor</th>
                    <th className="px-4 py-2 font-medium">Total</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {inv.invoice_number}
                        <div className="text-[11px] font-normal text-slate-500">
                          {formatDate(inv.invoice_date)}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {inv.vendor?.vendor_name ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {formatCurrency(inv.total_amount, inv.currency)}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={statusTone(inv.processing_status)}>
                          {inv.processing_status.replace(/_/g, " ")}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Exceptions */}
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Recent Exceptions</h2>
            <Link href="/exceptions" className="text-xs font-medium text-slate-600 hover:text-slate-900">
              Open Exception Center
            </Link>
          </div>
          {data.recent_exceptions.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-slate-700">No exceptions detected</p>
              <p className="mt-1 text-xs text-slate-500">
                Discrepancies found by the deterministic matching engine appear here for human review.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recent_exceptions.map((exc) => (
                <div key={exc.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {EXCEPTION_TYPE_LABELS[exc.exception_type] ?? exc.exception_type}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={statusTone(exc.severity)}>{exc.severity}</Badge>
                      <Badge tone={statusTone(exc.status)}>{exc.status}</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{exc.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
