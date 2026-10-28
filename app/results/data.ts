import "server-only";
import { cache } from "react";
import type { Diagnosis } from "@/core/diagnose";
import { retrieveForDiagnosis, type ScriptEntry, type TermEntry } from "@/core/knowledge";
import type { Plan } from "@/core/plan";
import { knowledgeStore } from "@/lib/knowledge/store";
import { getPlan } from "@/lib/plan/store";
import { lookupDrug, type DrugLookup, type DrugProduct } from "@/lib/services/DrugPricingService";
import { checkPrice } from "@/lib/services/PriceCheck";
import { createClient } from "@/lib/supabase/server";
import { currentTier } from "@/lib/tiers";
import type { CheckParams } from "./params";

export type CheckResult =
  | { kind: "unavailable" }
  | { kind: "notfound" }
  | { kind: "nodata"; lookup: DrugLookup }
  | { kind: "pick"; lookup: DrugLookup }
  | {
      kind: "ok";
      lookup: DrugLookup;
      product: DrugProduct;
      plan: Plan | null; // the plan the engine used (saved plan + the copay typed on the form)
      savedPlan: boolean;
      d: Diagnosis;
      explain: { terms: TermEntry[]; scripts: ScriptEntry[] };
    };

// Everything the results page shows about the price, loaded once per request: the verdict and the reasons stream
// in as separate components (separate <Suspense>), and cache() makes them share this one lookup + diagnosis.
export const getCheckResult = cache(async (check: CheckParams): Promise<CheckResult> => {
  let lookup: DrugLookup | null;
  try {
    lookup = await lookupDrug(check.drug, check.qty);
  } catch {
    return { kind: "unavailable" };
  }
  if (!lookup) return { kind: "notfound" };
  if (!lookup.products.length) return { kind: "nodata", lookup };
  const product = lookup.products.find((p) => p.description === check.product);
  if (!product) return { kind: "pick", lookup };

  const supabase = await createClient();
  const tier = await currentTier(supabase);
  const saved = tier === "plus" ? await getPlan() : null; // the deductible engine is a Plus feature (plans are off: everyone)
  await supabase.from("audit_log").insert({ action: "DRUG_SEARCH" });

  // ponytail: no per-pharmacy prices yet (Phase 3: Cost Plus + copay table + labeled mock provider).
  const { d, plan } = checkPrice(lookup, product, saved, check, []);
  const fired = (s: "Likely" | "Possible") => d.reasons.filter((r) => r.status === s).map((r) => r.id);
  const explain = await retrieveForDiagnosis(knowledgeStore, {
    likely: fired("Likely"),
    possible: fired("Possible"),
    planType: plan?.planType ?? null,
    brand: product.isBrand,
  });
  return { kind: "ok", lookup, product, plan, savedPlan: saved !== null, d, explain };
});
