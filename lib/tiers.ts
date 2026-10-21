import type { SupabaseClient, User } from "@supabase/supabase-js";

// Tier 1 (Free) vs Tier 2 (Plus), from the business model in CLAUDE.md. No payments yet: Plus is granted
// with `npm run plan -- <email> plus`. The tier lives in app_metadata, which only the secret key can change.

export type Tier = "free" | "plus";

// ponytail: plans are switched off for now (decided 2026-10-21) — every user gets every feature. Set to true to
// bring Free vs Plus back (and re-add the plan/waitlist card from git history + the Storage rule from the hardening migration).
export const PLANS_ENABLED = false;

export const tierOf = (user: Pick<User, "app_metadata"> | null | undefined): Tier =>
  !PLANS_ENABLED || user?.app_metadata?.plan === "plus" ? "plus" : "free";

// getUser() asks the auth server, so a plan change applies on the next request (a JWT would lag up to an hour).
export async function currentTier(supabase: SupabaseClient): Promise<Tier> {
  const { data } = await supabase.auth.getUser();
  return tierOf(data.user);
}

export const FREE_PHARMACY_LIMIT = 3;
export const limitPharmacies = <T>(pharmacies: T[], tier: Tier) => (tier === "plus" ? pharmacies : pharmacies.slice(0, FREE_PHARMACY_LIMIT));
