import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { strengthOf } from "@/lib/drugs";
import { diagnose, type DiagnosisInput } from "@/lib/services/DiagnosisEngine";
import type { DrugLookup, DrugProduct } from "@/lib/services/DrugPricingService";

// Glue between the data sources and DiagnosisEngine, shared by the /results page and the chat tools.
// No rules live here — the diagnosis itself is DiagnosisEngine's job.

export type Plan = DiagnosisInput["eob"] & { id: string; planYear: number | null };

// The user's latest saved plan details. `supabase` must be the user's session client, so RLS limits it to their rows.
export async function latestPlan(supabase: SupabaseClient): Promise<Plan | null> {
  const { data } = await supabase
    .from("eob_documents")
    .select("id, plan_name, plan_year, deductible_total, deductible_met, oop_max, oop_met, formulary_tier")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  await supabase.from("audit_log").insert({ action: "EOB_READ", resource_id: data.id });
  return {
    id: data.id,
    planName: data.plan_name,
    planYear: data.plan_year,
    deductibleTotal: data.deductible_total,
    deductibleMet: data.deductible_met,
    oopMax: data.oop_max,
    oopMet: data.oop_met,
    formularyTier: data.formulary_tier,
  };
}

export function diagnoseProduct(
  lookup: DrugLookup,
  product: DrugProduct,
  plan: Plan | null,
  check: { quoted: number; copay?: number | null },
) {
  const generic = product.isBrand
    ? lookup.products.find((p) => !p.isBrand && strengthOf(p.description) === strengthOf(product.description))
    : undefined;

  return diagnose({
    eob: {
      deductibleTotal: plan?.deductibleTotal ?? null,
      deductibleMet: plan?.deductibleMet ?? null,
      oopMax: plan?.oopMax ?? null,
      oopMet: plan?.oopMet ?? null,
      formularyTier: plan?.formularyTier ?? null,
      planName: plan?.planName ?? null,
    },
    drug: {
      name: product.description,
      rxcui: lookup.rxcui,
      cashPrice: product.estimatedCashPrice,
      isBrand: product.isBrand,
      genericCashPrice: generic?.estimatedCashPrice ?? null,
      isSpecialty: product.isSpecialty,
    },
    pharmacy: { name: "this pharmacy", inNetwork: null }, // network status isn't known yet (see CLAUDE.md)
    copay: check.copay ?? null,
    quotedPrice: check.quoted,
  });
}
