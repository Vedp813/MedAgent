import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { diagnose, type DrugInfo, type PharmacyPrice } from "@/core/diagnose";
import { copayCardFor } from "@/core/knowledge";
import { coverageFor, emptyPlan, type Plan } from "@/core/plan";
import { strengthOf } from "@/lib/drugs";
import type { DrugLookup, DrugProduct } from "@/lib/services/DrugPricingService";

// Glue between the data sources and core/diagnose, shared by the /results page and the chat tools.
// No rules live here — the diagnosis itself is core/diagnose.ts.

export type EobPlan = {
  id: string;
  planName: string | null;
  planYear: number | null;
  deductibleTotal: number | null;
  deductibleMet: number | null;
  oopMax: number | null;
  oopMet: number | null;
};

// The latest EOB numbers from the Phase 2-era upload flow (eob_documents). RLS: own rows only.
export async function latestPlan(supabase: SupabaseClient): Promise<EobPlan | null> {
  const { data } = await supabase
    .from("eob_documents")
    .select("id, plan_name, plan_year, deductible_total, deductible_met, oop_max, oop_met")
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
  };
}

export function drugInfoFor(lookup: DrugLookup, product: DrugProduct, plan: Plan | null = null): DrugInfo {
  const brand = product.isBrand ? (lookup.brandNames.find((b) => product.description.toUpperCase().startsWith(b.toUpperCase())) ?? lookup.brandNames[0] ?? null) : null;
  return {
    name: product.description,
    brand,
    isBrand: product.isBrand,
    genericExists: lookup.products.some((p) => !p.isBrand && strengthOf(p.description) === strengthOf(product.description)),
    isSpecialty: product.isSpecialty,
    fairPrice: product.estimatedCashPrice, // NADAC + typical fee: a fair-price reference, never "what you pay"
    copayCard: product.isBrand ? copayCardFor([...(brand ? [brand] : []), product.description]) : null,
    coverage: coverageFor(plan, lookup.genericName, product.isBrand), // from the plan's drug list, if the user added it
  };
}

// The copay the user typed on the home form ("copay on your card") fills in the plan's cost for this drug when the
// saved plan doesn't have one. It never overrides what the plan says.
export function withFormCopay(plan: Plan | null, drug: DrugInfo, copay: number | undefined): Plan | null {
  if (copay === undefined) return plan;
  const p = plan ?? emptyPlan("manual");
  const tier = drug.coverage?.tier ?? (drug.isSpecialty ? "specialty" : drug.isBrand ? "preferredBrand" : "generic");
  if (p.tiers[tier]) return p;
  return { ...p, tiers: { ...p.tiers, [tier]: { kind: "copay", amount: copay } } };
}

export function checkPrice(
  lookup: DrugLookup,
  product: DrugProduct,
  plan: Plan | null,
  check: { quoted: number; copay?: number; pharmacy?: string | null },
  prices: PharmacyPrice[] = [],
) {
  const drug = drugInfoFor(lookup, product, plan);
  const effective = withFormCopay(plan, drug, check.copay);
  return { drug, plan: effective, d: diagnose(effective, drug, { amount: check.quoted, pharmacy: check.pharmacy ?? null }, prices) };
}
