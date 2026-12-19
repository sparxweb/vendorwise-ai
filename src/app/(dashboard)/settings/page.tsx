"use client";

import { useEffect, useState } from "react";
import { Badge, statusTone } from "@/components/ui/badge";

interface HealthPayload {
  status: string;
  timestamp: string;
  integrations: {
    supabase: string;
    hindsight: string;
    groq: string;
  };
}

export default function SettingsPage() {
  const [health, setHealth] = useState<HealthPayload | null>(null);

  useEffect(() => {
    fetch("/api/v1/health")
      .then((r) => r.json())
      .then((d: HealthPayload) => setHealth(d));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Server-side integration status and matching engine policy overview. Secret keys are never exposed to the browser.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Server Integration Health</h2>
        {!health ? (
          <p className="mt-2 text-xs text-slate-500">Checking integrations...</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <div>
                <div className="font-medium text-slate-900">Supabase PostgreSQL &amp; Storage</div>
                <div className="text-[11px] text-slate-500">
                  NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
                </div>
              </div>
              <Badge tone={statusTone(health.integrations.supabase === "configured" ? "connected" : "unconfigured")}>
                {health.integrations.supabase}
              </Badge>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <div>
                <div className="font-medium text-slate-900">Hindsight Cloud Persistent Memory</div>
                <div className="text-[11px] text-slate-500">
                  HINDSIGHT_BASE_URL, HINDSIGHT_API_KEY
                </div>
              </div>
              <Badge tone={statusTone(health.integrations.hindsight === "configured" ? "connected" : "unconfigured")}>
                {health.integrations.hindsight}
              </Badge>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <div>
                <div className="font-medium text-slate-900">Groq LLM Inference</div>
                <div className="text-[11px] text-slate-500">
                  GROQ_API_KEY, GROQ_MODEL
                </div>
              </div>
              <Badge tone={statusTone(health.integrations.groq === "configured" ? "connected" : "unconfigured")}>
                {health.integrations.groq}
              </Badge>
            </div>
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
