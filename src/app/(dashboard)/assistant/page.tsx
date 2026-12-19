"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Bot, Brain, ShieldAlert } from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";
import { MEMORY_STATUS_LABELS } from "@/config/app";
import type { AgentStructuredResponse, RecalledMemory, Vendor } from "@/types/domain";

const SUGGESTED_QUERIES = [
  "Has this vendor previously submitted a similar pricing discrepancy?",
  "What happened the previous time we reported this issue?",
  "Which invoice exceptions keep recurring for this supplier?",
  "What should the finance team investigate before resolving this exception?",
];

interface AgentApiResult {
  response: AgentStructuredResponse;
  recalled_memories: RecalledMemory[];
  bank_id: string;
  error_detail?: string;
}

function AssistantContent() {
  const searchParams = useSearchParams();
  const initialVendorId = searchParams.get("vendor_id") || "";
  const invoiceId = searchParams.get("invoice_id") || null;
  const exceptionId = searchParams.get("exception_id") || null;

  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [vendorId, setVendorId] = useState(initialVendorId);
  const [query, setQuery] = useState(SUGGESTED_QUERIES[0]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AgentApiResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/vendors")
      .then((r) => r.json())
      .then((d) => {
        const list: Vendor[] = d.vendors ?? [];
        setVendors(list);
        if (!initialVendorId) {
          const alpha = list.find((v) => v.vendor_code === "VENDOR-ALPHA-001");
          if (alpha) setVendorId(alpha.id);
        }
      });
  }, [initialVendorId]);

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/v1/agent/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          vendor_id: vendorId || null,
          invoice_id: invoiceId,
          exception_id: exceptionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Agent query failed.");
        return;
      }
      setResult(data as AgentApiResult);
    } catch {
      setError("Failed to contact Vendor Intelligence Agent.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Vendor Intelligence Agent
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Combines deterministic invoice/PO evidence with live Hindsight vendor memory recall and Zod-validated Groq reasoning. Never approves or releases payments.
        </p>
      </div>

      {(invoiceId || exceptionId) && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
          <span className="font-semibold">Attached Evidence Context:</span>
          {invoiceId && <Badge tone="neutral">Invoice ID: {invoiceId.slice(0, 8)}…</Badge>}
          {exceptionId && <Badge tone="amber">Exception ID: {exceptionId.slice(0, 8)}…</Badge>}
        </div>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <form onSubmit={handleAsk} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Vendor Context</label>
              <select
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="">Organization-wide</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vendor_name} ({v.vendor_code})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Question</label>
              <input
                required
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUERIES.map((sq) => (
              <button
                key={sq}
                type="button"
                onClick={() => setQuery(sq)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
              >
                {sq}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Bot className="h-3.5 w-3.5" />
            {loading ? "Investigating Evidence & Memory..." : "Run Intelligence Query"}
          </button>
        </form>
      </section>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(result.response.memory_status)}>
              <Brain className="mr-1 h-3 w-3" />
              Memory: {MEMORY_STATUS_LABELS[result.response.memory_status] ?? result.response.memory_status}
            </Badge>
            <Badge tone={statusTone(result.response.llm_status)}>
              Groq LLM: {result.response.llm_status}
            </Badge>
            <Badge tone="navy">Human Approval Required</Badge>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Current Authoritative Findings
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-700">
                {result.response.current_findings.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Recalled Historical Evidence (Hindsight)
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-700">
                {result.response.historical_evidence.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 text-xs">
            <div>
              <span className="font-semibold text-slate-900">Possible Interpretation: </span>
              <span className="text-slate-700">{result.response.possible_interpretation}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-900">Recommended Action: </span>
              <span className="text-slate-700">{result.response.recommended_action}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-900">Uncertainty &amp; Limits: </span>
              <span className="text-slate-600">{result.response.uncertainty}</span>
            </div>
            {result.response.source_references.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="font-semibold text-slate-700">Sources:</span>
                {result.response.source_references.map((ref, idx) => (
                  <Badge key={idx} tone="neutral">
                    {ref}
                  </Badge>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                This agent cannot approve, release, or execute payments. Record final decisions in the Exception Center.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading assistant...</div>}>
      <AssistantContent />
    </Suspense>
  );
}
