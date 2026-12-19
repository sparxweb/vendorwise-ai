import { z } from "zod";
import { APP_CONFIG } from "@/config/app";

export type ConfigState = "configured" | "missing_configuration" | "invalid_configuration";

const urlSchema = z.string().url();

export interface ValidatedEnvStatus {
  supabase: ConfigState;
  supabaseAdmin: ConfigState;
  hindsight: ConfigState;
  groq: ConfigState;
  issues: string[];
}

export function validateServerEnv(): ValidatedEnvStatus {
  const issues: string[] = [];

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const supabasePublicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";
  const supabaseSecretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "";
  const hindsightBaseUrl =
    process.env.HINDSIGHT_BASE_URL?.trim() || APP_CONFIG.defaultHindsightBaseUrl;
  const hindsightApiKey = process.env.HINDSIGHT_API_KEY?.trim() || "";
  const groqApiKey = process.env.GROQ_API_KEY?.trim() || "";

  let supabase: ConfigState = "missing_configuration";
  if (supabaseUrl || supabasePublicKey) {
    if (!supabaseUrl || !supabasePublicKey) {
      supabase = "invalid_configuration";
      issues.push(
        "Supabase requires NEXT_PUBLIC_SUPABASE_URL plus either NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY."
      );
    } else if (!urlSchema.safeParse(supabaseUrl).success) {
      supabase = "invalid_configuration";
      issues.push("NEXT_PUBLIC_SUPABASE_URL is not a valid URL.");
    } else {
      supabase = "configured";
    }
  }

  let supabaseAdmin: ConfigState = "missing_configuration";
  if (supabaseSecretKey) {
    supabaseAdmin = supabase === "configured" ? "configured" : "invalid_configuration";
    if (supabase !== "configured") {
      issues.push(
        "SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY is set without valid Supabase public configuration."
      );
    }
  }

  let hindsight: ConfigState = "missing_configuration";
  if (hindsightApiKey) {
    if (!urlSchema.safeParse(hindsightBaseUrl).success) {
      hindsight = "invalid_configuration";
      issues.push("HINDSIGHT_BASE_URL is not a valid URL.");
    } else {
      hindsight = "configured";
    }
  }

  let groq: ConfigState = "missing_configuration";
  if (groqApiKey) {
    if (groqApiKey.length < 10) {
      groq = "invalid_configuration";
      issues.push("GROQ_API_KEY appears malformed (too short).");
    } else {
      groq = "configured";
    }
  }

  return { supabase, supabaseAdmin, hindsight, groq, issues };
}
