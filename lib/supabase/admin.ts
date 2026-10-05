import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Secret key: bypasses RLS. Only for server-only tables (api_cache, insurance_knowledge) — never user data.
let client: SupabaseClient | undefined;
export const admin = () =>
  (client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));

// Read-through cache in the api_cache table. Cache failures never break the caller.
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const { data } = await admin().from("api_cache").select("data, expires_at").eq("key", key).maybeSingle();
  if (data && new Date(data.expires_at) > new Date()) return data.data as T;

  const fresh = await load();
  await admin().from("api_cache").upsert({ key, data: fresh, expires_at: new Date(Date.now() + ttlMs).toISOString() });
  return fresh;
}
