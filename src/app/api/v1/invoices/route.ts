import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { createInvoiceSchema } from "@/lib/validations/schemas";
import { createInvoiceAndMatch, listInvoices } from "@/services/repository.service";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const vendorId = req.nextUrl.searchParams.get("vendor_id") || undefined;
    const invoices = await listInvoices(ctx, vendorId);
    return NextResponse.json({ invoices, data_mode: ctx.mode });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = createInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid invoice payload.",
        400,
        "VALIDATION_ERROR"
      );
    }
    const result = await createInvoiceAndMatch(ctx, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
