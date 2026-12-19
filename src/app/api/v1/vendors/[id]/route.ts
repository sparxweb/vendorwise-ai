import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import {
  getVendorById,
  listExceptions,
  listInvoices,
  listMemoryEvents,
  listPurchaseOrders,
} from "@/services/repository.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ctx = await requireAuthContext();
    const vendor = await getVendorById(ctx, id);
    if (!vendor) {
      throw new AppError("Vendor not found.", 404, "NOT_FOUND");
    }

    const [purchaseOrders, invoices, exceptions, memoryEvents] = await Promise.all([
      listPurchaseOrders(ctx, vendor.id),
      listInvoices(ctx, vendor.id),
      listExceptions(ctx, { vendorId: vendor.id }),
      listMemoryEvents(ctx, vendor.id),
    ]);

    return NextResponse.json({
      vendor,
      purchase_orders: purchaseOrders,
      invoices,
      exceptions,
      memory_events: memoryEvents,
      data_mode: ctx.mode,
    });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
