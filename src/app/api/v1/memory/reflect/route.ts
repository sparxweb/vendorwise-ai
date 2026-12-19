import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { memoryReflectRequestSchema } from "@/lib/validations/schemas";
import { reflectOnVendorHistory } from "@/services/hindsight.service";
import { getVendorById } from "@/services/repository.service";

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = memoryReflectRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid reflect request.",
        400,
        "VALIDATION_ERROR"
      );
    }

    let vendorFilter: { vendorId: string; vendorName: string } | undefined;
    if (parsed.data.vendor_id) {
      const vendor = await getVendorById(ctx, parsed.data.vendor_id);
      if (vendor) {
        vendorFilter = { vendorId: vendor.id, vendorName: vendor.vendor_name };
      }
    }

    const result = await reflectOnVendorHistory(
      ctx.hindsightBankId,
      parsed.data.query,
      vendorFilter
    );
    return NextResponse.json(result);
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
