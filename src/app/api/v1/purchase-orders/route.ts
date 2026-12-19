import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { createPurchaseOrderSchema } from "@/lib/validations/schemas";
import { createPurchaseOrder, listPurchaseOrders } from "@/services/repository.service";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const vendorId = req.nextUrl.searchParams.get("vendor_id") || undefined;
    const purchaseOrders = await listPurchaseOrders(ctx, vendorId);
    return NextResponse.json({ purchase_orders: purchaseOrders, data_mode: ctx.mode });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = createPurchaseOrderSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid purchase order payload.",
        400,
        "VALIDATION_ERROR"
      );
    }
    const purchaseOrder = await createPurchaseOrder(ctx, parsed.data);
    return NextResponse.json({ purchase_order: purchaseOrder }, { status: 201 });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
