"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { NEXT_COOKIE, safeNext } from "@/lib/safeNext";
import { createClient } from "@/lib/supabase/server";

const Credentials = z.object({
  email: z.email(),
  password: z.string().min(8),
});

// Where to go after login (e.g. the user's filled-in /results check). Every redirect back to /login keeps it,
// so a typo in the password doesn't lose the check.
const nextOf = (formData: FormData) => safeNext(formData.get("next"));
const backToLogin = (formData: FormData, query: Record<string, string>) =>
  `/login?${new URLSearchParams({ ...query, next: nextOf(formData) })}`;

function parse(formData: FormData) {
  const parsed = Credentials.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(backToLogin(formData, { error: "Enter a valid email and a password of 8+ characters" }));
  return parsed.data;
}

// Google and email confirmation leave the site and come back to /auth/callback. `next` travels in a short-lived
// cookie, not in the callback URL: Supabase only redirects to allow-listed URLs and falls back to the Site URL
// (dropping the check) when an extra ?next=… doesn't match. Same browser only — elsewhere it falls back to /dashboard.
async function rememberNext(formData: FormData) {
  (await cookies()).set(NEXT_COOKIE, nextOf(formData), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 });
  return `${(await headers()).get("origin")}/auth/callback`;
}

export async function login(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parse(formData));
  if (error) redirect(backToLogin(formData, { error: error.message }));
  redirect(nextOf(formData));
}

export async function signup(formData: FormData) {
  const supabase = await createClient();
  const credentials = parse(formData);
  const { error } = await supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: await rememberNext(formData) } });
  if (error) redirect(backToLogin(formData, { error: error.message }));
  redirect(backToLogin(formData, { message: "Check your email to confirm your account" }));
}

export async function loginWithGoogle(formData: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: await rememberNext(formData) } });
  if (error) redirect(backToLogin(formData, { error: error.message }));
  redirect(data.url);
}

export async function signout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
