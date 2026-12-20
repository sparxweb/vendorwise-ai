import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { deleteInvoice, getInvoiceById } from "@/services/repository.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ctx = await requireAuthContext();
    const result = await getInvoiceById(ctx, id);
    if (!result) {
      throw new AppError("Invoice not found.", 404, "NOT_FOUND");
    }
    return NextResponse.json(result);
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ctx = await requireAuthContext();
    const deleted = await deleteInvoice(ctx, id);
    if (!deleted) {
      throw new AppError("Invoice not found.", 404, "NOT_FOUND");
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
