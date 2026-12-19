import { NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponseJson } from "@/lib/security/guards";
import { getDashboardMetrics } from "@/services/repository.service";

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const metrics = await getDashboardMetrics(ctx);
    return NextResponse.json(metrics);
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
