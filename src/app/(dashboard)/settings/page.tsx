"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Badge, statusTone } from "@/components/ui/badge";

interface ProbeDetail {
  status: string;
  ok: boolean;
  error?: string;
  note?: string;
}

interface HealthPayload {
  status: string;
  timestamp: string;
  probe_executed?: boolean;
  integrations: {
    supabase: string;
    supabase_admin?: string;
    hindsight: string;
    groq: string;
  };
  live_probes?: {
    supabase?: ProbeDetail | null;
    hindsight?: ProbeDetail | null;
    groq?: ProbeDetail | null;
  } | null;
  configuration_issues?: string[];
}

export default function SettingsPage() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [probing, setProbing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  async function handleResetDemo() {
    setResetting(true);
    setResetMsg(null);
    try {
      const res = await fetch("/api/v1/demo/reset", { method: "POST" });
      const data = await res.json();
      setResetMsg(
        res.ok
          ? data.message ?? "Demo workspace restored to original synthetic records."
          : data?.error?.message ?? "Unable to reset demo data."
      );
      setConfirmReset(false);
    } catch {
      setResetMsg("Unexpected error resetting demo data.");
    } finally {
      setResetting(false);
    }
  }

  async function fetchHealth(runProbe: boolean) {
    setProbing(runProbe);
    try {
      const url = runProbe ? "/api/v1/health?probe=true" : "/api/v1/health";
      const r = await fetch(url);
      const d: HealthPayload = await r.json();
      setHealth(d);
    } finally {
      setProbing(false);
    }
  }

  useEffect(() => {
    void fetchHealth(false);
  }, []);

  function badgeTone(val?: string) {
    if (!val) return "neutral" as const;
    if (val === "configured" || val === "connected") return "emerald" as const;
    if (val === "missing_configuration" || val === "unconfigured") return "amber" as const;
    return statusTone(val);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Settings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Server-side integration status and live connectivity verification. Secret keys are never exposed to the browser.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchHealth(true)}
          disabled={probing}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${probing ? "animate-spin" : ""}`} />
          {probing ? "Probing Services..." : "Run Live Connectivity Probe"}
        </button>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Server Integration Health</h2>
          {health && (
            <span className="text-[11px] text-slate-400">
              Checked: {new Date(health.timestamp).toLocaleString()}
              {health.probe_executed ? " (live probe executed)" : " (config check only)"}
            </span>
          )}
        </div>

        {!health ? (
          <p className="mt-2 text-xs text-slate-500">Checking integrations...</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <div className="font-medium text-slate-900">Supabase PostgreSQL &amp; Storage</div>
                <div className="text-[11px] text-slate-500">
                  NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
                </div>
                {health.live_probes?.supabase?.error && (
                  <div className="mt-1 text-[11px] text-amber-700">
                    Probe: {health.live_probes.supabase.error}
                  </div>
                )}
              </div>
              <Badge tone={badgeTone(health.live_probes?.supabase?.status ?? health.integrations.supabase)}>
                {(health.live_probes?.supabase?.status ?? health.integrations.supabase).replace(/_/g, " ")}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <div className="font-medium text-slate-900">Hindsight Cloud Persistent Memory</div>
                <div className="text-[11px] text-slate-500">
                  HINDSIGHT_BASE_URL, HINDSIGHT_API_KEY
                </div>
                {health.live_probes?.hindsight?.error && (
                  <div className="mt-1 text-[11px] text-amber-700">
                    Probe: {health.live_probes.hindsight.error}
                  </div>
                )}
              </div>
              <Badge tone={badgeTone(health.live_probes?.hindsight?.status ?? health.integrations.hindsight)}>
                {(health.live_probes?.hindsight?.status ?? health.integrations.hindsight).replace(/_/g, " ")}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <div className="font-medium text-slate-900">Groq LLM Inference</div>
                <div className="text-[11px] text-slate-500">
                  GROQ_API_KEY, GROQ_MODEL
                </div>
                {health.live_probes?.groq?.note && (
                  <div className="mt-1 text-[11px] text-slate-500">
                    {health.live_probes.groq.note}
                  </div>
                )}
              </div>
              <Badge tone={badgeTone(health.integrations.groq)}>
                {health.integrations.groq.replace(/_/g, " ")}
              </Badge>
            </div>
          </div>
        )}

        {(health?.configuration_issues ?? []).length > 0 && (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <div className="font-semibold">Configuration Issues</div>
            <ul className="mt-1 list-disc pl-4 space-y-0.5">
              {health!.configuration_issues!.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 text-xs space-y-2">
        <h2 className="text-sm font-semibold text-slate-900">Environment Setup Guide (Server-Only)</h2>
        <p className="text-slate-600">
          Never paste API keys into browser forms or commit <code>.env.local</code> to Git. Configure these variables in your local <code>.env.local</code> or hosting provider environment settings:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-slate-600">
          <li><strong>Supabase</strong> — Project URL + modern <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> / <code>SUPABASE_SECRET_KEY</code> (or legacy <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> / <code>SUPABASE_SERVICE_ROLE_KEY</code>). Apply <code>supabase/migrations/0001_initial_schema.sql</code> and <code>0002_reliability_outbox.sql</code> in SQL Editor.</li>
          <li><strong>Hindsight Cloud</strong> — <code>HINDSIGHT_BASE_URL=https://api.hindsight.ai</code> and <code>HINDSIGHT_API_KEY</code> (server-only).</li>
          <li><strong>Groq</strong> — <code>GROQ_API_KEY</code> and an active model in <code>GROQ_MODEL</code> (e.g. <code>openai/gpt-oss-120b</code>).</li>
        </ul>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 text-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Demonstration Data Controls</h2>
            <p className="mt-0.5 text-slate-500">
              Restores the original synthetic dataset (Alpha Components PO-1021, INV-2041, INV-2042, and Beta Industrial Logistics PO-2040, INV-3001). Never touches real Supabase customer records.
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset Demo Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleResetDemo()}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {resetting ? "Resetting..." : "Confirm Reset"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
        {resetMsg && (
          <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sky-900">
            {resetMsg}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 text-xs space-y-2">
        <h2 className="text-sm font-semibold text-slate-900">Governance &amp; Matching Rules</h2>
        <p className="text-slate-600">
          • Default matching tolerance: <strong>0.00%</strong> unit price tolerance and <strong>INR 0.00</strong> amount tolerance.
        </p>
        <p className="text-slate-600">
          • Monetary calculations use <strong>decimal.js</strong> with currency-aware half-up rounding.
        </p>
        <p className="text-slate-600">
          • Payment execution: <strong>Disabled</strong>. VENDORWISE never authorizes or releases funds.
        </p>
      </section>
    </div>
  );
}
