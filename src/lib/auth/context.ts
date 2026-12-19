import { isSupabaseConfigured } from "@/config/app";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDemoStore } from "@/lib/supabase/demo-store";
import { AppError } from "@/lib/security/guards";
import { deriveOrganizationBankId } from "@/lib/security/guards";
import type { Organization, Profile } from "@/types/domain";

export interface AuthContext {
  mode: "supabase" | "demo";
  userId: string;
  organizationId: string;
  organization: Organization;
  profile: Profile;
  hindsightBankId: string;
}

/**
 * Resolves the trusted authenticated user and organization context strictly on the server.
 * Never accepts an organizationId or hindsightBankId from client request bodies.
 */
export async function requireAuthContext(): Promise<AuthContext> {
  if (!isSupabaseConfigured()) {
    const store = getDemoStore();
    return {
      mode: "demo",
      userId: store.profile.id,
      organizationId: store.organization.id,
      organization: store.organization,
      profile: store.profile,
      hindsightBankId: deriveOrganizationBankId(
        store.organization.id,
        store.organization.hindsight_bank_id
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    throw new AppError("Database client could not be initialized.", 500, "DB_UNAVAILABLE");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AppError("Authentication required.", 401, "UNAUTHORIZED");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (profileError || !profile) {
    throw new AppError("Authenticated user profile not found.", 403, "PROFILE_NOT_FOUND");
  }

  const { data: organization, error: orgError } = await supabase
    .from("organizations")
    .select("*")
    .eq("id", profile.organization_id)
    .single<Organization>();

  if (orgError || !organization) {
    throw new AppError("Organization record not found.", 403, "ORGANIZATION_NOT_FOUND");
  }

  return {
    mode: "supabase",
    userId: user.id,
    organizationId: organization.id,
    organization,
    profile,
    hindsightBankId: deriveOrganizationBankId(
      organization.id,
      organization.hindsight_bank_id
    ),
  };
}
