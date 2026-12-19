import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { extractInvoiceFromPdfBuffer } from "@/services/extraction.service";

export async function POST(req: NextRequest) {
  try {
    await requireAuthContext();
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      throw new AppError("Please upload a PDF file using the 'file' field.", 400, "MISSING_FILE");
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const draft = await extractInvoiceFromPdfBuffer(buffer, {
      name: file.name,
      type: file.type,
      size: file.size,
    });

    const status = draft.extraction_status === "failed" ? 400 : 200;
    return NextResponse.json(draft, { status });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
