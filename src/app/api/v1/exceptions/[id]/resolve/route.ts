import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { resolveExceptionSchema } from "@/lib/validations/schemas";
import { resolveExceptionAndRetainMemory } from "@/services/exception.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = resolveExceptionSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid resolution payload.",
        400,
        "VALIDATION_ERROR"
      );
    }

    const result = await resolveExceptionAndRetainMemory(ctx, id, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
