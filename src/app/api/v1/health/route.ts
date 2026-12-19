import { NextResponse } from "next/server";
import {
  isGroqConfigured,
  isHindsightConfigured,
  isSupabaseConfigured,
} from "@/config/app";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "VENDORWISE",
    timestamp: new Date().toISOString(),
    integrations: {
      supabase: isSupabaseConfigured() ? "configured" : "unconfigured",
      hindsight: isHindsightConfigured() ? "configured" : "unconfigured",
      groq: isGroqConfigured() ? "configured" : "unconfigured",
    },
  });
}
