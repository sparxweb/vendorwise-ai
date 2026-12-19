import { NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponseJson } from "@/lib/security/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDemoStore } from "@/lib/supabase/demo-store";
import { listMemoryEvents } from "@/services/repository.service";
import {
  retainVendorResolution,
  type HindsightRetainInput,
} from "@/services/hindsight.service";

const RETRYABLE_STATUSES = new Set([
  "pending",
  "operation_failed",
  "bank_unavailable",
  "unconfigured",
]);

export async function POST() {
  try {
    const ctx = await requireAuthContext();
    const events = await listMemoryEvents(ctx);
    const pendingRetains = events.filter(
      (ev) =>
        ev.event_type === "retain" &&
        RETRYABLE_STATUSES.has(ev.retain_status) &&
        ev.payload_snapshot &&
        Object.keys(ev.payload_snapshot).length > 0
    );

    const results: Array<{ id: string; status: string; ok: boolean; error?: string }> = [];

    for (const ev of pendingRetains) {
      const payload = ev.payload_snapshot as unknown as HindsightRetainInput;
      const outcome = await retainVendorResolution({
        ...payload,
        bankId: ctx.hindsightBankId, // Always derive from trusted org context
        idempotencyKey: ev.idempotency_key,
      });

      const nextAttemptCount = (ev.attempt_count ?? 1) + 1;
      const now = new Date().toISOString();

      if (ctx.mode === "demo") {
        const target = getDemoStore().memoryEvents.find((m) => m.id === ev.id);
        if (target) {
          target.retain_status = outcome.status;
          target.hindsight_operation_reference = outcome.reference ?? target.hindsight_operation_reference;
          target.error_message = outcome.ok ? null : outcome.error ?? null;
          target.attempt_count = nextAttemptCount;
          target.last_attempted_at = now;
        }
      } else {
        const supabase = await createSupabaseServerClient();
        if (supabase) {
          await supabase
            .from("vendor_memory_events")
            .update({
              retain_status: outcome.status,
              hindsight_operation_reference: outcome.reference ?? ev.hindsight_operation_reference,
              error_message: outcome.ok ? null : outcome.error ?? null,
              attempt_count: nextAttemptCount,
              last_attempted_at: now,
            })
            .eq("id", ev.id)
            .eq("organization_id", ctx.organizationId);
        }
      }

      results.push({
        id: ev.id,
        status: outcome.status,
        ok: outcome.ok,
        error: outcome.error,
      });
    }

    return NextResponse.json({
      retried_count: results.length,
      succeeded_count: results.filter((r) => r.ok).length,
      results,
    });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
