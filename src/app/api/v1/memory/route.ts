import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponseJson } from "@/lib/security/guards";
import { getHindsightConnectivityStatus } from "@/services/hindsight.service";
import { listAuditLogs, listMemoryEvents } from "@/services/repository.service";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const vendorId = req.nextUrl.searchParams.get("vendor_id") || undefined;
    const [events, auditLogs] = await Promise.all([
      listMemoryEvents(ctx, vendorId),
      listAuditLogs(ctx),
    ]);

    return NextResponse.json({
      connectivity_status: getHindsightConnectivityStatus(),
      organization_name: ctx.organization.name,
      bank_id: ctx.hindsightBankId,
      app_event_count: events.length,
      events,
      audit_logs: auditLogs,
      data_mode: ctx.mode,
    });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
