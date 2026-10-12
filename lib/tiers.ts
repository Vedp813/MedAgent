import type { SupabaseClient, User } from "@supabase/supabase-js";

// Tier 1 (Free) vs Tier 2 (Plus), from the business model in CLAUDE.md. No payments yet: Plus is granted
// with `npm run plan -- <email> plus`. The tier lives in app_metadata, which only the secret key can change.

export type Tier = "free" | "plus";

export const tierOf = (user: Pick<User, "app_metadata"> | null | undefined): Tier =>
  user?.app_metadata?.plan === "plus" ? "plus" : "free";

// getUser() asks the auth server, so a plan change applies on the next request (a JWT would lag up to an hour).
export async function currentTier(supabase: SupabaseClient): Promise<Tier> {
  const { data } = await supabase.auth.getUser();
  return tierOf(data.user);
}

export const FREE_PHARMACY_LIMIT = 3;
export const limitPharmacies = <T>(pharmacies: T[], tier: Tier) => (tier === "plus" ? pharmacies : pharmacies.slice(0, FREE_PHARMACY_LIMIT));

export const PLUS_FEATURES = [
  "Upload your EOB so every check uses your real deductible and out-of-pocket numbers",
  "Diagnosis that knows whether your deductible is met",
  "Every pharmacy nearby on the map, not just the closest 3",
];
