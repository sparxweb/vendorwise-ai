"use client";

import { useEffect, useState } from "react";
import { Brain, RefreshCw, Search, Sparkles } from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";
import { MEMORY_STATUS_LABELS } from "@/config/app";
import { formatDateTime } from "@/lib/utils/format";
import type { RecalledMemory, Vendor, VendorMemoryEvent } from "@/types/domain";

interface MemoryOverview {
  connectivity_status: string;
  organization_name: string;
  bank_id: string;
  app_event_count: number;
  events: VendorMemoryEvent[];
}

export default function MemoryPage() {
  const [overview, setOverview] = useState<MemoryOverview | null>(null);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [query, setQuery] = useState("pricing discrepancy unit price mismatch");
  const [vendorId, setVendorId] = useState("");
  const [recallStatus, setRecallStatus] = useState<string | null>(null);
  const [recallResults, setRecallResults] = useState<RecalledMemory[]>([]);
  const [reflectText, setReflectText] = useState<string | null>(null);
  const [recallError, setRecallError] = useState<string | null>(null);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);
  const [recalling, setRecalling] = useState(false);
  const [reflecting, setReflecting] = useState(false);
  const [retrying, setRetrying] = useState(false);

  async function loadData() {
    const [mRes, vRes] = await Promise.all([
      fetch("/api/v1/memory"),
      fetch("/api/v1/vendors"),
    ]);
    const mData = await mRes.json();
    const vData = await vRes.json();
    setOverview(mData);
    setVendors(vData.vendors ?? []);
  }

  useEffect(() => {
    void loadData();
  }, []);

  async function handleRecallTest(e: React.FormEvent) {
    e.preventDefault();
    setRecalling(true);
    setRecallError(null);
    setReflectText(null);
    setRecallResults([]);
    try {
      const res = await fetch("/api/v1/memory/recall", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, vendor_id: vendorId || null }),
      });
      const data = await res.json();
      setRecallStatus(data.status ?? "operation_failed");
      setRecallResults(data.data ?? []);
      if (!data.ok && data.error) {
        setRecallError(data.error);
      }
    } catch {
      setRecallError("Failed to execute recall request.");
    } finally {
      setRecalling(false);
    }
  }

  async function handleReflect() {
    setReflecting(true);
    setRecallError(null);
    setReflectText(null);
    try {
      const res = await fetch("/api/v1/memory/reflect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, vendor_id: vendorId || null }),
      });
      const data = await res.json();
      setRecallStatus(data.status ?? "operation_failed");
      if (data.data?.text) setReflectText(data.data.text);
      if (!data.ok && data.error) setRecallError(data.error);
    } catch {
      setRecallError("Failed to execute reflect request.");
    } finally {
      setReflecting(false);
    }
  }

  async function handleRetryFailed() {
    setRetrying(true);
    setRetryFeedback(null);
    try {
      const res = await fetch("/api/v1/memory/retry", { method: "POST" });
      const data = await res.json();
      setRetryFeedback(
        `Retried ${data.retried_count ?? 0} pending/failed retain event(s): ${data.succeeded_count ?? 0} succeeded.`
      );
      await loadData();
    } catch {
      setRetryFeedback("Failed to retry pending memory events.");
    } finally {
      setRetrying(false);
    }
  }

  const retryableCount = (overview?.events ?? []).filter(
    (e) =>
      e.event_type === "retain" &&
      ["pending", "operation_failed", "bank_unavailable", "unconfigured"].includes(e.retain_status)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Vendor Memory</h1>
          <p className="mt-1 text-sm text-slate-600">
            Real Hindsight connectivity, organization memory bank isolation, and idempotent retryable event ledger.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRetryFailed}
          disabled={retrying || retryableCount === 0}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`} />
          Retry Failed Retains ({retryableCount})
        </button>
      </div>

      {retryFeedback && (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
          {retryFeedback}
        </div>
      )}

      {overview && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Hindsight Connectivity</div>
            <div className="mt-2">
              <Badge tone={statusTone(overview.connectivity_status)}>
                <Brain className="mr-1 h-3 w-3" />
                {MEMORY_STATUS_LABELS[overview.connectivity_status] ?? overview.connectivity_status}
              </Badge>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">Organization Memory Bank</div>
            <div className="mt-2 font-mono text-xs font-semibold text-slate-900">
              {overview.bank_id}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">
              Recorded App Ledger Events
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {overview.app_event_count}
            </div>
            <div className="text-[11px] text-slate-400">
              Application-side ledger count (distinct from Hindsight internal store)
            </div>
          </div>
        </div>
      )}

      {/* Live Recall / Reflect Tester */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Live Hindsight Recall &amp; Reflect</h2>
        <p className="mt-1 text-xs text-slate-500">
          Executes a server-side recall or reflect against the authenticated organization bank. Never returns simulated results.
        </p>
        <form onSubmit={handleRecallTest} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <select
            value={vendorId}
            onChange={(e) => setVendorId(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs sm:w-56"
          >
            <option value="">All vendors in org</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.vendor_name}
              </option>
            ))}
          </select>
          <input
            required
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Recall query..."
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={recalling}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            {recalling ? "Recalling..." : "Run Recall"}
          </button>
          <button
            type="button"
            onClick={handleReflect}
            disabled={reflecting}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {reflecting ? "Reflecting..." : "Reflect"}
          </button>
        </form>

        {recallStatus && (
          <div className="mt-4 space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-800">Operation Status:</span>
              <Badge tone={statusTone(recallStatus)}>
                {MEMORY_STATUS_LABELS[recallStatus] ?? recallStatus}
              </Badge>
            </div>
            {recallError && <p className="text-red-700">{recallError}</p>}
            {reflectText && (
              <div className="rounded border border-slate-200 bg-white p-2.5">
                <div className="text-[11px] font-semibold text-slate-500">Hindsight Reflect Output</div>
                <p className="mt-1 whitespace-pre-wrap text-slate-800">{reflectText}</p>
              </div>
            )}
            {recallResults.length > 0 && (
              <div className="space-y-2 pt-1">
                {recallResults.map((mem, idx) => (
                  <div key={idx} className="rounded border border-slate-200 bg-white p-2.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {mem.type ? `Type: ${mem.type}` : "Memory"}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-slate-800">{mem.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Memory Timeline */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Memory Event Timeline</h2>
        </div>
        {!overview || overview.events.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No memory events recorded yet. Resolve an exception in the Exception Center or run an agent query to log real operations.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {overview.events.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold uppercase text-slate-800">{ev.event_type}</span>{" "}
                  <span className="text-slate-600">{ev.summary}</span>
                  <div className="text-[11px] text-slate-400">
                    {ev.vendor?.vendor_name ?? ev.vendor_id} · Bank: {ev.hindsight_bank_id} · Attempts:{" "}
                    {ev.attempt_count ?? 1} · {formatDateTime(ev.created_at)}
                  </div>
                  {ev.error_message && (
                    <div className="mt-0.5 text-[11px] text-red-600">{ev.error_message}</div>
                  )}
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
