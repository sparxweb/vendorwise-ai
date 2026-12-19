import { NextRequest, NextResponse } from "next/server";
import { validateServerEnv } from "@/lib/config/env";
import { checkBankConnectivity } from "@/services/hindsight.service";
import { deriveOrganizationBankId } from "@/lib/security/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/app";
import { requireAuthContext } from "@/lib/auth/context";

export async function GET(req: NextRequest) {
  const probe = req.nextUrl.searchParams.get("probe") === "true";
  const status = validateServerEnv();

  let hindsightProbe: {
    status: string;
    ok: boolean;
    error?: string;
  } | null = null;
  let supabaseProbe: {
    status: string;
    ok: boolean;
    error?: string;
  } | null = null;

  if (probe) {
    // Live Hindsight probe (real getBankProfile call, never fake)
    if (status.hindsight === "configured") {
      try {
        const ctx = await requireAuthContext();
        const result = await checkBankConnectivity(ctx.hindsightBankId);
        hindsightProbe = {
          status: result.status,
          ok: result.ok,
          error: result.error,
        };
      } catch {
        const fallbackBankId = deriveOrganizationBankId("health-probe");
        const result = await checkBankConnectivity(fallbackBankId);
        hindsightProbe = {
          status: result.status,
          ok: result.ok,
          error: result.error,
        };
      }
    } else {
      hindsightProbe = {
        status: status.hindsight,
        ok: false,
        error: "Hindsight credentials are not configured on this server.",
      };
    }

    // Live Supabase probe (lightweight select, never leaks credentials)
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createSupabaseServerClient();
        if (!supabase) {
          supabaseProbe = {
            status: "operation_failed",
            ok: false,
            error: "Supabase client could not be initialized.",
          };
        } else {
          const { error } = await supabase.from("organizations").select("id").limit(1);
          supabaseProbe = error
            ? { status: "operation_failed", ok: false, error: error.message }
            : { status: "connected", ok: true };
        }
      } catch (err) {
        supabaseProbe = {
          status: "operation_failed",
          ok: false,
          error: err instanceof Error ? err.message : "Supabase probe failed.",
        };
      }
    } else {
      supabaseProbe = {
        status: status.supabase,
        ok: false,
        error: "Supabase credentials are not configured on this server.",
      };
    }
  }

  return NextResponse.json({
    status: "ok",
    service: "VENDORWISE",
    timestamp: new Date().toISOString(),
    probe_executed: probe,
    integrations: {
      supabase: status.supabase,
      supabase_admin: status.supabaseAdmin,
      hindsight: status.hindsight,
      groq: status.groq,
    },
    live_probes: probe
      ? {
          supabase: supabaseProbe,
          hindsight: hindsightProbe,
          groq: {
            status: status.groq,
            ok: false,
            note: "Groq live inference is verified via /api/v1/agent/query when GROQ_API_KEY is configured.",
          },
        }
      : null,
    configuration_issues: status.issues,
  });
}
