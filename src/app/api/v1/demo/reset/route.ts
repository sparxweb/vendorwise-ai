import { NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { resetDemoStore } from "@/lib/supabase/demo-store";

/**
 * Resets ONLY the synthetic in-memory demonstration dataset.
 * Strictly forbidden when connected to a real Supabase database.
 */
export async function POST() {
  try {
    const ctx = await requireAuthContext();
    if (ctx.mode !== "demo") {
      throw new AppError(
        "Demo reset is disabled when connected to a live Supabase database.",
        403,
        "FORBIDDEN_IN_LIVE_MODE"
      );
    }

    resetDemoStore();
    return NextResponse.json({
      ok: true,
      mode: "demo",
      message:
        "Synthetic demonstration scenario reset to clean state (Alpha Components PO-1021 and Beta Industrial Logistics PO-2040).",
    });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
