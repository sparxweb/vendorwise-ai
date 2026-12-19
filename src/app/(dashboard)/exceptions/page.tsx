"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Brain } from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";
import {
  EXCEPTION_TYPE_LABELS,
  MEMORY_STATUS_LABELS,
  RESOLUTION_DECISION_LABELS,
} from "@/config/app";
import { formatDateTime } from "@/lib/utils/format";
import type { InvoiceException, ResolutionDecision } from "@/types/domain";

export default function ExceptionsPage() {
  const [exceptions, setExceptions] = useState<InvoiceException[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [decision, setDecision] = useState<ResolutionDecision>("vendor_clarification_requested");
  const [explanation, setExplanation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "emerald" | "amber" | "red"; text: string } | null>(null);

  async function loadExceptions() {
    const res = await fetch("/api/v1/exceptions");
    const data = await res.json();
    const list: InvoiceException[] = data.exceptions ?? [];
    setExceptions(list);
    if (!selectedId && list.length > 0) {
      setSelectedId(list[0].id);
    }
  }

  useEffect(() => {
    void loadExceptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = exceptions.find((e) => e.id === selectedId) ?? null;

  async function handleResolve(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/exceptions/${selected.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, explanation }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "red", text: data?.error?.message ?? "Failed to record resolution." });
        return;
      }
      const memStatus = data?.memory?.status ?? "unconfigured";
      setFeedback({
        tone: memStatus === "retain_successful" ? "emerald" : "amber",
        text: `Human resolution recorded and audit logged. Hindsight memory status: ${MEMORY_STATUS_LABELS[memStatus] ?? memStatus}.`,
      });
      setExplanation("");
      await loadExceptions();
    } catch {
      setFeedback({ tone: "red", text: "Unexpected error while recording resolution." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Exception Center</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review deterministic invoice mismatches and record human-confirmed resolutions. Only human-confirmed resolutions are retained in Hindsight memory.
        </p>
      </div>

      {exceptions.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">No exceptions in queue</p>
          <p className="mt-1 text-xs text-slate-500">
            Submit an invoice with a price, quantity, or duplicate mismatch to review it here.
          </p>
          <Link
            href="/invoices"
            className="mt-3 inline-flex rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Go to Invoices
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Exception Queue */}
          <div className="space-y-2 lg:col-span-2">
            {exceptions.map((exc) => {
              const isSelected = exc.id === selected?.id;
              return (
                <button
                  key={exc.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(exc.id);
                    setFeedback(null);
                  }}
                  className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
                    isSelected
                      ? "border-slate-900 bg-white ring-1 ring-slate-900"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {EXCEPTION_TYPE_LABELS[exc.exception_type] ?? exc.exception_type}
                    </span>
                    <div className="flex gap-1">
                      <Badge tone={statusTone(exc.severity)}>{exc.severity}</Badge>
                      <Badge tone={statusTone(exc.status)}>{exc.status}</Badge>
                    </div>
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-slate-600">
                    {exc.invoice?.vendor?.vendor_name ?? "Vendor"} ·{" "}
                    {exc.invoice?.invoice_number ?? "Invoice"}
                    {exc.invoice?.purchase_order?.po_number
                      ? ` vs ${exc.invoice.purchase_order.po_number}`
                      : ""}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 line-clamp-2">{exc.description}</p>
                </button>
              );
            })}
          </div>

          {/* Detail & Human Resolution Panel */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-3">
            {selected && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {EXCEPTION_TYPE_LABELS[selected.exception_type] ?? selected.exception_type}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {selected.invoice?.vendor?.vendor_name} · Invoice{" "}
                      {selected.invoice?.invoice_number} · Detected{" "}
                      {formatDateTime(selected.created_at)}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <Badge tone={statusTone(selected.severity)}>{selected.severity}</Badge>
                    <Badge tone={statusTone(selected.status)}>{selected.status}</Badge>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">Expected (PO)</div>
                    <div className="mt-1 text-xs font-semibold text-slate-900">
                      {selected.expected_value ?? "—"}
                    </div>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">Observed (Invoice)</div>
                    <div className="mt-1 text-xs font-semibold text-slate-900">
                      {selected.observed_value ?? "—"}
                    </div>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">Variance</div>
                    <div className="mt-1 text-xs font-semibold text-red-700">
                      {selected.variance !== null ? selected.variance : "—"}
                    </div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-700">{selected.description}</p>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/assistant?exception_id=${selected.id}&vendor_id=${selected.invoice?.vendor_id ?? ""}&invoice_id=${selected.invoice_id}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Brain className="h-3.5 w-3.5" />
                    Investigate with AI + Hindsight Memory
                  </Link>
                </div>

                {/* Human Resolution Form */}
                <form onSubmit={handleResolve} className="space-y-3 border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    Record Human Resolution
                  </h3>
                  {feedback && (
                    <div
                      className={`flex items-start gap-2 rounded-md border p-3 text-xs ${
                        feedback.tone === "emerald"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : feedback.tone === "amber"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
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
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Decision</label>
                    <select
                      value={decision}
                      onChange={(e) => setDecision(e.target.value as ResolutionDecision)}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-slate-900 focus:outline-none"
                    >
                      {Object.entries(RESOLUTION_DECISION_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Explanation (required for audit trail &amp; memory retention)
                    </label>
                    <textarea
                      required
                      minLength={10}
                      rows={3}
                      value={explanation}
                      onChange={(e) => setExplanation(e.target.value)}
                      placeholder="Explain why this resolution was chosen (e.g., Requested vendor verification for INR 5/unit increase vs PO-1021 before approving payment)."
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {submitting
                      ? "Saving Resolution & Retaining Memory..."
                      : "Confirm Human Resolution & Retain in Hindsight"}
                  </button>
                </form>

                {/* Resolution History */}
                {(selected.resolutions ?? []).length > 0 && (
                  <div className="space-y-2 border-t border-slate-100 pt-4">
                    <h3 className="text-xs font-semibold text-slate-700">Resolution History</h3>
                    {selected.resolutions!.map((res) => (
                      <div
                        key={res.id}
                        className="rounded-md border border-emerald-200 bg-emerald-50/60 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-emerald-900">
                            {RESOLUTION_DECISION_LABELS[res.decision] ?? res.decision}
                          </span>
                          <span className="text-[11px] text-emerald-700">
                            {formatDateTime(res.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 text-emerald-900/90">{res.explanation}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
