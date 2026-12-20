import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthContext } from "@/lib/auth/context";
import { AppError, errorResponseJson } from "@/lib/security/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDemoStore } from "@/lib/supabase/demo-store";

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
});

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Finance Administrator",
  finance_manager: "Finance Manager",
  ap_analyst: "AP Analyst",
  viewer: "Viewer",
};

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    return NextResponse.json({
      profile: {
        id: ctx.profile.id,
        full_name: ctx.profile.full_name,
        email: ctx.profile.email,
        role: ctx.profile.role,
        role_label: ROLE_LABELS[ctx.profile.role] ?? ctx.profile.role,
        initials: getInitials(ctx.profile.full_name),
        organization_name: ctx.organization.name,
        data_mode: ctx.mode,
      },
    });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid profile update.",
        400,
        "VALIDATION_ERROR"
      );
    }

    // Users can ONLY update their own full_name — never role or organization_id.
    if (ctx.mode === "demo") {
      const store = getDemoStore();
      store.profile.full_name = parsed.data.full_name;
      return NextResponse.json({
        profile: {
          id: store.profile.id,
          full_name: store.profile.full_name,
          email: store.profile.email,
          role: store.profile.role,
          role_label: ROLE_LABELS[store.profile.role] ?? store.profile.role,
          initials: getInitials(store.profile.full_name),
          organization_name: store.organization.name,
          data_mode: "demo",
        },
      });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      throw new AppError("Database unavailable.", 500, "DB_UNAVAILABLE");
    }

    const { data, error } = await supabase
      .from("profiles")
      .update({ full_name: parsed.data.full_name })
      .eq("id", ctx.userId)
      .select("id, full_name, email, role")
      .single();

    if (error || !data) {
      throw new AppError(error?.message || "Failed to update profile.", 400, "DB_ERROR");
    }

    return NextResponse.json({
      profile: {
        ...data,
        role_label: ROLE_LABELS[data.role] ?? data.role,
        initials: getInitials(data.full_name),
        organization_name: ctx.organization.name,
        data_mode: "supabase",
      },
    });
  } catch (err) {
    const res = errorResponseJson(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
