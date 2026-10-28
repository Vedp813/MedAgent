import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

// getUser() asks the auth server (fresh plan, not a stale JWT). cache() = one round trip per request,
// shared by a layout and its page.
export const getUser = cache(async () => (await (await createClient()).auth.getUser()).data.user);

// Who is signed in, from the verified session token (no auth-server round trip). For display and UI choices only
// (navbar, "log in to search"); anything that reads data still runs as the user, so RLS decides access.
// undefined = signed out, "" = signed in without an email.
export const getClaims = cache(async () => (await (await createClient()).auth.getClaims()).data?.claims ?? null);
export const getSessionEmail = async (): Promise<string | undefined> => {
  const claims = await getClaims();
  if (!claims) return undefined;
  return typeof claims.email === "string" ? claims.email : "";
};

// Runs as the logged-in user, so RLS applies. Use this for all user data.
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Components can't set cookies; proxy.ts refreshes the session instead.
          }
        },
      },
    },
  );
}
