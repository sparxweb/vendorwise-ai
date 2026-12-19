import { NextResponse } from "next/server";
import { validateServerEnv } from "@/lib/config/env";

export async function GET() {
  const status = validateServerEnv();
  return NextResponse.json({
    status: "ok",
    service: "VENDORWISE",
    timestamp: new Date().toISOString(),
    integrations: {
      supabase: status.supabase,
      supabase_admin: status.supabaseAdmin,
      hindsight: status.hindsight,
      groq: status.groq,
    },
    configuration_issues: status.issues,
  });
}
