import { z } from "zod";

// The user's insurance plan. Every field is nullable: null = "I don't know" (never guessed).

export const PlanType = z.enum(["commercial", "medicare_d", "medicaid", "none"]);
export type PlanType = z.infer<typeof PlanType>;

export const PLAN_TYPE_LABEL: Record<PlanType, string> = {
  commercial: "Job or marketplace plan",
  medicare_d: "Medicare Part D",
  medicaid: "Medicaid",
  none: "No insurance",
};

const Money = z.number().min(0).max(1_000_000);
const Id = z.string().trim().min(1).max(40);

// What the plan charges for one fill at a tier: a flat copay ($) or coinsurance (% of the drug's price).
export const TierCost = z.object({ kind: z.enum(["copay", "coinsurance"]), amount: z.number().min(0).max(100_000) });
export type TierCost = z.infer<typeof TierCost>;

export const TIERS = ["generic", "preferredBrand", "nonPreferredBrand", "specialty"] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_LABEL: Record<Tier, string> = {
  generic: "Generic",
  preferredBrand: "Preferred brand",
  nonPreferredBrand: "Non-preferred brand",
  specialty: "Specialty",
};

export const Plan = z.object({
  planType: PlanType.nullable(),
  planName: z.string().trim().min(1).max(120).nullable(),
  // Card identifiers. Stored encrypted, shown only on the plan page, never sent to an LLM.
  memberId: Id.nullable(),
  groupNumber: Id.nullable(),
  rxBin: z.string().regex(/^\d{6}$/).nullable(),
  rxPcn: Id.nullable(),
  rxGroup: Id.nullable(),
  deductibleTotal: Money.nullable(),
  deductibleMet: Money.nullable(),
  oopMax: Money.nullable(),
  oopMet: Money.nullable(),
  tiers: z.object({ generic: TierCost.nullable(), preferredBrand: TierCost.nullable(), nonPreferredBrand: TierCost.nullable(), specialty: TierCost.nullable() }),
  preferredPharmacy: z.string().trim().min(1).max(60).nullable(),
  source: z.enum(["scan", "manual", "none"]),
});
export type Plan = z.infer<typeof Plan>;

export const EMPTY_TIERS: Plan["tiers"] = { generic: null, preferredBrand: null, nonPreferredBrand: null, specialty: null };

export const emptyPlan = (source: Plan["source"] = "manual"): Plan => ({
  planType: null,
  planName: null,
  memberId: null,
  groupNumber: null,
  rxBin: null,
  rxPcn: null,
  rxGroup: null,
  deductibleTotal: null,
  deductibleMet: null,
  oopMax: null,
  oopMet: null,
  tiers: EMPTY_TIERS,
  preferredPharmacy: null,
  source,
});

export const NO_INSURANCE: Plan = { ...emptyPlan("none"), planType: "none" };

// What the LLM / chat may see: plan numbers only — no member, group or Rx identifiers.
export function planForModel(plan: Plan) {
  const rest: Partial<Plan> = { ...plan };
  for (const k of ["memberId", "groupNumber", "rxBin", "rxPcn", "rxGroup"] as const) delete rest[k];
  return rest as Omit<Plan, "memberId" | "groupNumber" | "rxBin" | "rxPcn" | "rxGroup">;
}

// Common pharmacy chains, for matching a scanned "preferred pharmacy" and the pharmacy the user filled at.
// PBM names (CVS Caremark, Express Scripts, OptumRx) are not pharmacies and are deliberately absent.
export const CHAINS = ["CVS", "Walgreens", "Rite Aid", "Walmart", "Kroger", "Costco", "Safeway", "Albertsons", "Publix", "H-E-B", "Sam's Club", "Target", "Wegmans", "Meijer", "Duane Reade"] as const;

export function chainOf(name: string | null | undefined): string | null {
  if (!name) return null;
  const n = name.toLowerCase().replace(/[^a-z0-9' -]/g, " ");
  return CHAINS.find((c) => n.includes(c.toLowerCase())) ?? null;
}

// ---- EOBs ------------------------------------------------------------------------------------------------------
// An Explanation of Benefits is a statement, not the plan: it says how much of the deductible and out-of-pocket
// max you've USED so far this year. Saved separately (one per statement); the newest one is combined with the card.

export const EobStatement = z.object({
  statementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), // ISO date printed on the EOB, if found
  planName: z.string().trim().min(1).max(120).nullable(),
  deductibleTotal: Money.nullable(),
  deductibleMet: Money.nullable(),
  oopMax: Money.nullable(),
  oopMet: Money.nullable(),
});
export type EobStatement = z.infer<typeof EobStatement>;
export type StoredEob = { id: string; createdAt: string; eob: EobStatement };

export const emptyEob = (): EobStatement => ({ statementDate: null, planName: null, deductibleTotal: null, deductibleMet: null, oopMax: null, oopMet: null });

// Newest first: by the date printed on the statement, then by when it was saved.
export const latestEob = (eobs: StoredEob[]): EobStatement | null =>
  [...eobs].sort((a, b) => (b.eob.statementDate ?? "").localeCompare(a.eob.statementDate ?? "") || b.createdAt.localeCompare(a.createdAt))[0]?.eob ?? null;

// The plan the engine uses: everything from the insurance card / manual entry, plus this year's progress from the
// newest EOB. An EOB's numbers win (they're for the current year; a card can be out of date).
export function combinePlan(card: Plan | null, eob: EobStatement | null): Plan | null {
  if (card?.planType === "none") return card; // no insurance: EOB numbers don't apply
  if (!card && !eob) return null;
  const base = card ?? emptyPlan("scan");
  if (!eob) return base;
  return {
    ...base,
    planName: base.planName ?? eob.planName,
    deductibleTotal: eob.deductibleTotal ?? base.deductibleTotal,
    deductibleMet: eob.deductibleMet ?? base.deductibleMet,
    oopMax: eob.oopMax ?? base.oopMax,
    oopMet: eob.oopMet ?? base.oopMet,
  };
}
