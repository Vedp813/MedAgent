import "server-only";
import { cookies } from "next/headers";
import { combinePlan, EobStatement, latestEob, Plan, type StoredEob } from "@/core/plan";
import { latestPlan } from "@/lib/services/PriceCheck";
import { createClient, getClaims } from "@/lib/supabase/server";
import { decrypt, encrypt } from "./crypto";

// Two separate things per user, both encrypted (AES-256-GCM):
// - the insurance card / manually entered plan → `plans` (one row), anonymous: cookie `ma_plan`
// - EOB statements → `eob_statements` (one row each), anonymous: cookie `ma_eob` (latest only)
// getPlan() combines them for the engine. The user id comes from the verified session token (no auth round trip);
// every query runs as that user, so RLS still decides what can be read or written.
// Plan fields are never logged — errors are logged without them.
const sessionUser = async () => {
  const claims = await getClaims();
  return claims ? { id: claims.sub } : null;
};

const PLAN_COOKIE = "ma_plan";
const EOB_COOKIE = "ma_eob";
const COOKIE_AAD = "cookie";
const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

// A missing table (PGRST205) means its migration hasn't been run: say which file, once per server start.
const warned = new Set<string>();
function logDbError(table: string, op: string, error: { code: string; message: string }) {
  if (error.code === "PGRST205") {
    const file = table === "plans" ? "20261023000000_plans.sql" : "20261026000000_eob_statements.sql";
    if (!warned.has(table)) console.warn(`Table "${table}" doesn't exist yet: run supabase/migrations/${file} in the Supabase SQL Editor. Using the session cookie meanwhile.`);
    warned.add(table);
    return;
  }
  console.error(`${table} ${op} failed`, error.code, error.message);
}

function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }, json: string | null): T | null {
  if (!json) return null;
  const r = schema.safeParse(JSON.parse(json));
  return r.success ? r.data : null;
}

// ---- insurance card / plan ---------------------------------------------------------------------------------------

export async function getCard(): Promise<Plan | null> {
  const user = await sessionUser();
  if (user) {
    const { data, error } = await (await createClient()).from("plans").select("ciphertext").maybeSingle();
    if (error) logDbError("plans", "read", error);
    const saved = data ? parse(Plan, decrypt(data.ciphertext, user.id)) : null;
    if (saved) return saved;
  }
  return parse(Plan, decrypt((await cookies()).get(PLAN_COOKIE)?.value ?? "", COOKIE_AAD));
}

// Call from a route handler or server action (cookies can only be set there).
export async function saveCard(plan: Plan): Promise<{ stored: "account" | "session" }> {
  const json = JSON.stringify(Plan.parse(plan));
  const user = await sessionUser();
  const jar = await cookies();
  if (user) {
    const supabase = await createClient();
    const { error } = await supabase.from("plans").upsert({ user_id: user.id, ciphertext: encrypt(json, user.id), updated_at: new Date().toISOString() });
    if (!error) {
      jar.delete(PLAN_COOKIE);
      await supabase.from("audit_log").insert({ action: "PLAN_WRITE" });
      return { stored: "account" };
    }
    logDbError("plans", "write", error); // kept in the session cookie below instead of losing it
  }
  jar.set(PLAN_COOKIE, encrypt(json, COOKIE_AAD), cookieOptions);
  return { stored: "session" };
}

export async function clearCard() {
  const user = await sessionUser();
  if (user) await (await createClient()).from("plans").delete().eq("user_id", user.id);
  (await cookies()).delete(PLAN_COOKIE);
}

// ---- EOB statements --------------------------------------------------------------------------------------------

export async function listEobs(): Promise<StoredEob[]> {
  const user = await sessionUser();
  const out: StoredEob[] = [];
  if (user) {
    const { data, error } = await (await createClient())
      .from("eob_statements")
      .select("id, ciphertext, created_at")
      .order("statement_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) logDbError("eob_statements", "read", error);
    for (const row of data ?? []) {
      const eob = parse(EobStatement, decrypt(row.ciphertext, user.id));
      if (eob) out.push({ id: row.id, createdAt: row.created_at, eob });
    }
  }
  const fromCookie = parse(EobStatement, decrypt((await cookies()).get(EOB_COOKIE)?.value ?? "", COOKIE_AAD));
  if (fromCookie) out.push({ id: "session", createdAt: new Date(0).toISOString(), eob: fromCookie });
  return out;
}

export async function saveEob(eob: EobStatement): Promise<{ stored: "account" | "session"; id: string }> {
  const json = JSON.stringify(EobStatement.parse(eob));
  const user = await sessionUser();
  const jar = await cookies();
  if (user) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("eob_statements")
      .insert({ statement_date: eob.statementDate, ciphertext: encrypt(json, user.id) })
      .select("id")
      .single();
    if (!error) {
      jar.delete(EOB_COOKIE);
      await supabase.from("audit_log").insert({ action: "EOB_WRITE", resource_id: data.id });
      return { stored: "account", id: data.id };
    }
    logDbError("eob_statements", "write", error); // kept in the session cookie below
  }
  // Anonymous (or no table yet): keep the latest statement for this session.
  jar.set(EOB_COOKIE, encrypt(json, COOKIE_AAD), cookieOptions);
  return { stored: "session", id: "session" };
}

export async function deleteEob(id: string) {
  if (id === "session") return void (await cookies()).delete(EOB_COOKIE);
  const user = await sessionUser();
  if (!user) return;
  const supabase = await createClient();
  await supabase.from("eob_statements").delete().eq("id", id); // RLS: own rows only
  await supabase.from("audit_log").insert({ action: "EOB_DELETE", resource_id: id });
}

// ---- what the engine uses ----------------------------------------------------------------------------------------

export async function getPlan(): Promise<Plan | null> {
  // All three reads at once (one round trip of waiting, not three). Before EOB statements existed, EOB numbers came
  // from the PDF upload flow (eob_documents) — still used when nothing newer is saved.
  const [card, eobs, legacy] = await Promise.all([
    getCard(),
    listEobs(),
    sessionUser().then(async (user) => (user ? latestPlan(await createClient()) : null)),
  ]);
  const combined = combinePlan(card, latestEob(eobs));
  if (combined) return combined;
  if (!legacy) return null;
  return combinePlan(null, {
    statementDate: null,
    planName: legacy.planName,
    deductibleTotal: legacy.deductibleTotal,
    deductibleMet: legacy.deductibleMet,
    oopMax: legacy.oopMax,
    oopMet: legacy.oopMet,
  });
}
