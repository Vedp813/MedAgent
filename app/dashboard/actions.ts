"use server";

import { redirect } from "next/navigation";
import { admin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// No payments yet (Phase 10): users can only ask to be told when Plus is available.
// user_metadata is user-writable — fine for a waitlist flag, never used for the plan itself (that's app_metadata).
export async function joinWaitlist() {
  const supabase = await createClient();
  await supabase.auth.updateUser({ data: { plus_waitlist_at: new Date().toISOString() } });
  redirect("/dashboard?message=You're on the MedAgent Plus waitlist#plan");
}

// Delete everything we hold about the user, then the account itself.
export async function deleteAccount(formData: FormData) {
  if (formData.get("confirm") !== "DELETE") redirect("/dashboard?error=Type DELETE to confirm#account");

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) redirect("/login");

  // The user's own data, deleted with their own session (RLS). Chat messages cascade from sessions.
  const { data: files } = await supabase.storage.from("eobs").list(user.id);
  if (files?.length) await supabase.storage.from("eobs").remove(files.map((f) => `${user.id}/${f.name}`));
  await supabase.from("chat_sessions").delete().eq("user_id", user.id);
  await supabase.from("eob_documents").delete().eq("user_id", user.id);
  await supabase.from("drug_searches").delete().eq("user_id", user.id);
  await supabase.from("audit_log").insert({ action: "ACCOUNT_DELETE" });

  // Removing the login itself needs the secret key (Supabase admin API) — the one user-related use of it.
  // Audit rows are kept (user_id set to null) — requires migration 20261011000000_hardening.sql.
  const { error } = await admin().auth.admin.deleteUser(user.id);
  if (error) {
    console.error("account delete failed", error);
    redirect("/dashboard?error=Your data was deleted, but the account itself could not be removed. Please try again later.#account");
  }
  await supabase.auth.signOut();
  redirect("/?message=Your account and data were deleted");
}
