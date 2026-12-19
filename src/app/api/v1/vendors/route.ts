import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { createVendorSchema } from "@/lib/validations/schemas";
import { createVendor, listVendors } from "@/services/repository.service";

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const vendors = await listVendors(ctx);
    return NextResponse.json({ vendors, data_mode: ctx.mode });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = createVendorSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid vendor payload.",
        400,
        "VALIDATION_ERROR"
      );
    }
    const vendor = await createVendor(ctx, parsed.data);
    return NextResponse.json({ vendor }, { status: 201 });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
