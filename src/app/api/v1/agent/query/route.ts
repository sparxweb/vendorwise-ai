import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { agentQuerySchema } from "@/lib/validations/schemas";
import { runVendorIntelligenceAgent } from "@/services/agent.service";

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = agentQuerySchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid agent query payload.",
        400,
        "VALIDATION_ERROR"
      );
    }

    const result = await runVendorIntelligenceAgent(ctx, parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
