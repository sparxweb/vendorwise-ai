import { isDemoModeEnabled, isSupabaseConfigured } from "@/config/app";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDemoStore } from "@/lib/supabase/demo-store";
import { AppError, deriveOrganizationBankId } from "@/lib/security/guards";
import type { Organization, Profile } from "@/types/domain";

export interface AuthContext {
  mode: "supabase" | "demo";
  userId: string;
  organizationId: string;
  organization: Organization;
  profile: Profile;
  hindsightBankId: string;
}

function getDemoContext(): AuthContext {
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

/**
 * Resolves the active workspace context strictly on the server.
 *
 * 1. If Supabase is configured AND a real user session exists, use the
 *    authenticated user's profile & organization (full RLS enforcement).
 * 2. Otherwise, if Demo-First mode is enabled, return the isolated synthetic
 *    demonstration workspace (Starkven Demonstration Finance / Demo Finance Admin).
 *    This NEVER accesses or bypasses RLS on real customer Supabase tables.
 * 3. Only when Demo-First mode is explicitly disabled AND Supabase is configured
 *    does an unauthenticated request return 401 UNAUTHORIZED.
 */
export async function requireAuthContext(): Promise<AuthContext> {
  const demoEnabled = isDemoModeEnabled();

  if (!isSupabaseConfigured()) {
    return getDemoContext();
  }

  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (!authError && user) {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single<Profile>();

        if (!profileError && profile) {
          const { data: organization, error: orgError } = await supabase
            .from("organizations")
            .select("*")
            .eq("id", profile.organization_id)
            .single<Organization>();

          if (!orgError && organization) {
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
        }
      }
    }
  } catch {
    // If Supabase auth lookup fails while demo mode is enabled, fall through to isolated demo workspace.
    if (!demoEnabled) {
      throw new AppError("Authentication service unavailable.", 503, "AUTH_UNAVAILABLE");
    }
  }

  if (demoEnabled) {
    return getDemoContext();
  }

  throw new AppError("Authentication required.", 401, "UNAUTHORIZED");
}
