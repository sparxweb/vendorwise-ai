import { NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponseJson } from "@/lib/security/guards";
import { logServerEvent } from "@/lib/security/logger";
import { getDashboardMetrics } from "@/services/repository.service";

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const metrics = await getDashboardMetrics(ctx);
    return NextResponse.json(metrics);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isSchemaMissing =
      /schema cache|relation .* does not exist|could not find the table/i.test(message);

    if (isSchemaMissing) {
      logServerEvent("warn", "dashboard.schema_missing", { error: message });
      return NextResponse.json(
        {
          error: {
            code: "DB_SCHEMA_MISSING",
            message:
              "Database migrations have not been applied yet. Run supabase/migrations/0001_initial_schema.sql and 0002_reliability_outbox.sql in your Supabase SQL Editor.",
          },
        },
        { status: 503 }
      );
    }

    const res = errorResponseJson(err);
    logServerEvent("error", "dashboard.load_failed", {
      code: res.body.error.code,
      status: res.status,
      error: res.body.error.message,
    });
    return NextResponse.json(res.body, { status: res.status });
  }
}
