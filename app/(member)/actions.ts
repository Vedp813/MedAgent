"use server";

import { redirect } from "next/navigation";
import { admin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Delete everything we hold about the user, then the account itself.
export async function deleteAccount(formData: FormData) {
  if (formData.get("confirm") !== "DELETE") redirect("/account?error=Type DELETE to confirm");

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) redirect("/login");

  // The user's own data, deleted with their own session (RLS). Chat messages cascade from sessions.
  const { data: files } = await supabase.storage.from("eobs").list(user.id);
  if (files?.length) await supabase.storage.from("eobs").remove(files.map((f) => `${user.id}/${f.name}`));
  await supabase.from("chat_sessions").delete().eq("user_id", user.id);
  await supabase.from("eob_documents").delete().eq("user_id", user.id);
  await supabase.from("eob_statements").delete().eq("user_id", user.id);
  await supabase.from("plans").delete().eq("user_id", user.id);
  await supabase.from("drug_searches").delete().eq("user_id", user.id);
  await supabase.from("audit_log").insert({ action: "ACCOUNT_DELETE" });

  // Removing the login itself needs the secret key (Supabase admin API) — the one user-related use of it.
  // Audit rows are kept (user_id set to null) — requires migration 20261011000000_hardening.sql.
  const { error } = await admin().auth.admin.deleteUser(user.id);
  if (error) {
    console.error("account delete failed", error);
    redirect("/account?error=Your data was deleted, but the account itself could not be removed. Please try again later.");
  }
  await supabase.auth.signOut();
  redirect("/?message=Your account and data were deleted");
}
