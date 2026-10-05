import { createBrowserClient } from "@supabase/ssr";

// Browser client: runs as the logged-in user, RLS applies. Used for direct-to-Storage uploads.
export const createClient = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
