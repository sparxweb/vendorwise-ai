import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponseJson } from "@/lib/security/guards";
import { listExceptions } from "@/services/repository.service";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const status = req.nextUrl.searchParams.get("status") || undefined;
    const vendorId = req.nextUrl.searchParams.get("vendor_id") || undefined;
    const exceptions = await listExceptions(ctx, { status, vendorId });
    return NextResponse.json({ exceptions, data_mode: ctx.mode });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
