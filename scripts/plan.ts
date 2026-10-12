// Set a user's MedAgent plan (no payments yet, so this is how Plus is granted).
//   npm run plan -- someone@example.com plus
//   npm run plan -- someone@example.com free
//   npm run plan -- --waitlist           # list users waiting for Plus

import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const [arg, plan] = process.argv.slice(2);

async function allUsers() {
  const users = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) return users;
  }
}

if (arg === "--waitlist") {
  const waiting = (await allUsers()).filter((u) => u.user_metadata?.plus_waitlist_at);
  for (const u of waiting) console.log(u.user_metadata.plus_waitlist_at, u.email, u.app_metadata?.plan ?? "free");
  console.log(`${waiting.length} on the Plus waitlist`);
} else if (arg && (plan === "plus" || plan === "free")) {
  const user = (await allUsers()).find((u) => u.email?.toLowerCase() === arg.toLowerCase());
  if (!user) throw new Error(`No user with email ${arg}`);
  // app_metadata (not user_metadata): users cannot change it themselves.
  const { error } = await db.auth.admin.updateUserById(user.id, { app_metadata: { ...user.app_metadata, plan } });
  if (error) throw error;
  console.log(`${arg} is now on ${plan}. Takes effect on their next page load.`);
} else {
  console.log("Usage: npm run plan -- <email> plus|free   or   npm run plan -- --waitlist");
  process.exitCode = 1;
}
