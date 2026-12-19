import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { getExceptionById } from "@/services/repository.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ctx = await requireAuthContext();
    const exception = await getExceptionById(ctx, id);
    if (!exception) {
      throw new AppError("Exception not found.", 404, "NOT_FOUND");
    }
    return NextResponse.json({ exception });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
