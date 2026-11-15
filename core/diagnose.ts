import { fill, REASON_IDS, REASONS, VERDICTS, type CopayCardEntry, type ReasonId } from "./knowledge.ts";
import { chainOf, PLAN_TYPE_LABEL, TIER_LABEL, type Plan, type Tier, type TierCost } from "./plan.ts";

// Why does this prescription cost what it costs, and what should the user pay?
// Pure, deterministic rules — no AI, no I/O. Every sentence comes from core/knowledge templates filled with numbers.

export type DrugInfo = {
  name: string; // the product as on the label, e.g. "ELIQUIS 5 MG TABLET"
  brand: string | null; // brand name for copay-card text, e.g. "Eliquis"
  isBrand: boolean;
  genericExists: boolean; // a same-strength generic exists
  isSpecialty: boolean;
  fairPrice: number | null; // NADAC-based reference for this quantity — shown as a reference, never as what the user pays
  copayCard: CopayCardEntry | null;
  coverage?: { tier: Tier; priorAuth: boolean | null; stepTherapy: boolean | null } | null; // from the plan's drug list
};

export type Quote = { amount: number; pharmacy?: string | null } | null;

// Real prices someone publishes or quotes for this drug and quantity. `sample` = mock data: shown, labeled, never recommended.
export type PharmacyPrice = { source: "cost_plus" | "discount" | "mail_order" | "published"; label: string; price: number; pharmacy?: string | null; sample?: boolean };

export type Status = "Likely" | "Possible" | "Ruled out";
export type ReasonResult = { id: ReasonId; title: string; status: Status; text: string; script: string };

export type VerdictKind =
  | "copay_card"
  | "cheaper_price"
  | "plan_cost"
  | "plan_cost_ok"
  | "preferred_pharmacy"
  | "deductible_stage"
  | "deductible_stage_capped"
  | "oop_met"
  | "depends_on_deductible"
  | "need_plan"
  | "no_insurance_no_price";

// ONE object for the answer: the headline, the "should pay" amount and the action are all derived from `kind` and
// `shouldPay` here, so they can never disagree (tested for every fixture).
export type Verdict = {
  kind: VerdictKind;
  shouldPay: number | null;
  source: "Plan data" | "Copay card program" | "Published price" | null;
  savings: number | null; // quote − shouldPay, when both are known
  ifMet: number | null; // depends_on_deductible: what the user pays once the deductible is met
  headline: string;
  action: string;
  link: string | null; // e.g. the copay card program page
};

export type Diagnosis = { verdict: Verdict; reasons: ReasonResult[] };

const round = (n: number) => Math.round(n * 100) / 100;
export const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
const tierText = (c: TierCost) => (c.kind === "copay" ? `${usd(c.amount)} copay` : `${c.amount}% coinsurance`);
// "Above" only beyond max($1, 5%), so cents of rounding never trigger a finding.
const tolerance = (price: number) => Math.max(1, price * 0.05);

// Which tier this fill lands on. The plan's drug list (if the user added this drug from it) decides; otherwise
// ponytail: we assume a brand is "preferred". Part D formulary files from CMS would remove the guess for Medicare.
function tierFor(plan: Plan, drug: DrugInfo): { tier: Tier; cost: TierCost } | null {
  const t = plan.tiers;
  if (drug.coverage) {
    const cost = t[drug.coverage.tier];
    return cost ? { tier: drug.coverage.tier, cost } : null; // known tier, unknown cost for it: can't price
  }
  if (drug.isSpecialty && t.specialty) return { tier: "specialty", cost: t.specialty };
  if (!drug.isBrand) return t.generic ? { tier: "generic", cost: t.generic } : null;
  if (t.preferredBrand) return { tier: "preferredBrand", cost: t.preferredBrand };
  if (t.nonPreferredBrand) return { tier: "nonPreferredBrand", cost: t.nonPreferredBrand };
  return null;
}

// What the plan charges at a tier; coinsurance needs a price to take a percentage of (the quote is the best proxy
// for the plan's negotiated price we have).
function costAt(cost: TierCost, priceBasis: number | null): number | null {
  if (cost.kind === "copay") return priceBasis === null ? cost.amount : Math.min(cost.amount, priceBasis);
  return priceBasis === null ? null : round((cost.amount / 100) * priceBasis);
}

export function diagnose(plan: Plan | null, drug: DrugInfo, quote: Quote, pharmacyPrices: PharmacyPrice[] = []): Diagnosis {
  const quoted = quote?.amount ?? null;
  const type = plan?.planType ?? null;
  const noInsurance = type === "none";
  const government = type === "medicare_d" || type === "medicaid";
  const commercial = type === "commercial";

  const dTotal = plan?.deductibleTotal ?? null;
  const dMet = plan?.deductibleMet ?? null;
  const dKnown = dTotal !== null && dMet !== null;
  const dRemaining = dKnown ? round(Math.max(0, dTotal - dMet)) : null;
  const deductibleMet = dTotal === 0 || dRemaining === 0;
  const oopRemaining = plan?.oopMax != null && plan.oopMet != null ? round(Math.max(0, plan.oopMax - plan.oopMet)) : null;
  const tier = plan && !noInsurance ? tierFor(plan, drug) : null;

  const vars: Record<string, string | number> = { drug: drug.name, brand: drug.brand ?? drug.name };
  if (quoted !== null) vars.quoted = usd(quoted);
  if (dTotal !== null) vars.deductibleTotal = usd(dTotal);
  if (dRemaining !== null) vars.deductibleRemaining = usd(dRemaining);
  if (plan?.oopMax != null) vars.oopMax = usd(plan.oopMax);
  if (tier) Object.assign(vars, { tierLabel: TIER_LABEL[tier.tier].toLowerCase(), tierCost: tierText(tier.cost) });
  if (type) vars.planTypeLabel = PLAN_TYPE_LABEL[type];
  if (drug.fairPrice !== null) vars.fairPrice = usd(drug.fairPrice);

  // ---- what the plan should charge (null = we can't say) -------------------------------------------------------
  let planKind: VerdictKind = noInsurance ? "no_insurance_no_price" : "need_plan";
  let planShould: number | null = null;
  let ifMet: number | null = null;
  if (!noInsurance && plan) {
    if (oopRemaining === 0) {
      planKind = "oop_met";
      planShould = 0;
    } else if (dKnown && !deductibleMet) {
      if (quoted !== null && quoted <= dRemaining!) {
        planKind = "deductible_stage";
        planShould = quoted;
      } else if (quoted !== null && tier) {
        const rest = costAt(tier.cost, round(quoted - dRemaining!));
        if (rest !== null) {
          planKind = "deductible_stage_capped";
          planShould = round(dRemaining! + rest);
        }
      }
    } else if (deductibleMet && tier) {
      const cost = costAt(tier.cost, quoted);
      if (cost !== null) {
        planShould = cost;
        planKind = quoted !== null && quoted > cost + tolerance(cost) ? "plan_cost" : "plan_cost_ok";
      }
    } else if (!dKnown && tier) {
      ifMet = costAt(tier.cost, quoted);
      if (ifMet !== null) planKind = "depends_on_deductible";
    }
    if (planShould !== null && oopRemaining !== null) planShould = Math.min(planShould, oopRemaining);
  }

  // Filled at a non-preferred chain while the plan names a preferred one → the fix is where to fill, not why.
  const preferred = chainOf(plan?.preferredPharmacy);
  const filled = chainOf(quote?.pharmacy);
  const wrongPharmacy = !noInsurance && preferred !== null && filled !== null && preferred !== filled;
  if (planKind === "plan_cost" && wrongPharmacy) {
    planKind = "preferred_pharmacy";
    vars.preferredPharmacy = preferred!;
  }

  // ---- better options (real prices only) --------------------------------------------------------------------------
  const card = drug.copayCard;
  const cardUsable = commercial && drug.isBrand && card?.verified && card.payAsLittleAs !== null;
  const real = pharmacyPrices.filter((p) => !p.sample).sort((a, b) => a.price - b.price)[0] ?? null;
  const baseline = planShould ?? ifMet ?? quoted;
  const beats = (price: number) => baseline === null || price < baseline - tolerance(baseline);

  let kind: VerdictKind = planKind;
  let shouldPay: number | null = planShould;
  let source: Verdict["source"] = planShould !== null ? "Plan data" : null;
  let link: string | null = null;
  if (cardUsable && beats(card!.payAsLittleAs!) && (!real || card!.payAsLittleAs! <= real.price)) {
    kind = "copay_card";
    shouldPay = card!.payAsLittleAs!;
    source = "Copay card program";
    link = card!.url;
    Object.assign(vars, { program: card!.program, url: card!.url });
  } else if (real && beats(real.price)) {
    kind = "cheaper_price";
    shouldPay = real.price;
    source = "Published price";
    vars.priceLabel = real.label;
  }
  if (shouldPay !== null) vars.shouldPay = usd(shouldPay);
  if (ifMet !== null) vars.ifMet = usd(ifMet);

  const template = VERDICTS[kind];
  const verdict: Verdict = {
    kind,
    shouldPay,
    source,
    savings: shouldPay !== null && quoted !== null ? round(Math.max(0, quoted - shouldPay)) : null,
    ifMet: kind === "depends_on_deductible" ? ifMet : null,
    headline: fill(template.headline, vars),
    action: fill(template.action, vars),
    link,
  };

  // ---- the 8 reasons -------------------------------------------------------------------------------------------
  const results: ReasonResult[] = [];
  const add = (id: ReasonId, status: Status, key: string, extra: Record<string, string | number> = {}) => {
    const r = REASONS[id];
    results.push({ id, title: r.title, status, text: fill(r.templates[key], { ...vars, ...extra }), script: r.script });
  };
  // Does the plan cost explain the quote? (claim went through at the tier price)
  const matchesTier = deductibleMet && tier && quoted !== null && planShould !== null && quoted <= planShould + tolerance(planShould);
  const chargedFull = deductibleMet && tier && quoted !== null && planShould !== null && quoted > planShould + tolerance(planShould);
  const deductibleExplains = dKnown && !deductibleMet && quoted !== null && quoted <= dRemaining!;

  // 1. Deductible
  if (noInsurance) add("DEDUCTIBLE_NOT_MET", "Ruled out", "ruled_out_no_insurance");
  else if (dTotal === 0) add("DEDUCTIBLE_NOT_MET", "Ruled out", "ruled_out_zero");
  else if (dKnown && !deductibleMet) add("DEDUCTIBLE_NOT_MET", "Likely", "likely");
  else if (dKnown) add("DEDUCTIBLE_NOT_MET", "Ruled out", "ruled_out_met");
  else add("DEDUCTIBLE_NOT_MET", "Possible", "possible_unknown");

  // 2. Pharmacy network
  if (noInsurance) add("WRONG_NETWORK", "Ruled out", "ruled_out_no_insurance");
  else if (preferred && filled) {
    if (preferred === filled) add("WRONG_NETWORK", "Ruled out", "ruled_out_match", { pharmacy: filled });
    else add("WRONG_NETWORK", "Likely", "likely", { preferredPharmacy: preferred, pharmacy: filled });
  } else if (preferred) add("WRONG_NETWORK", "Possible", "possible_unknown_pharmacy", { preferredPharmacy: preferred });
  else add("WRONG_NETWORK", "Possible", "possible_unknown");

  // 3. Brand vs generic
  if (!drug.isBrand) add("DAW_CODE", "Ruled out", "ruled_out_generic");
  else if (!drug.genericExists) add("DAW_CODE", "Ruled out", "ruled_out_no_generic");
  else add("DAW_CODE", "Likely", "likely");

  // 4–5. Rejected claim: prior authorization / step therapy
  // The plan's drug list is evidence: it says whether this drug needs prior authorization or step therapy.
  for (const id of ["PRIOR_AUTH", "STEP_THERAPY"] as const) {
    const listed = id === "PRIOR_AUTH" ? drug.coverage?.priorAuth : drug.coverage?.stepTherapy;
    if (noInsurance) add(id, "Ruled out", "ruled_out_no_insurance");
    else if (listed === false) add(id, "Ruled out", "ruled_out_drug_list");
    else if (listed === true && !matchesTier && !deductibleExplains) add(id, "Likely", "likely_drug_list");
    else if (id === "STEP_THERAPY" && !drug.isBrand && listed !== true) add(id, "Ruled out", "ruled_out_generic");
    else if (matchesTier) add(id, "Ruled out", "ruled_out_matches");
    else if (chargedFull) add(id, "Possible", "possible_charged_full");
    else if (deductibleExplains) add(id, "Ruled out", "ruled_out_matches_deductible");
    else add(id, "Possible", "possible_unknown");
  }

  // 6. Copay card / lower real price
  const cheaper = real && quoted !== null && real.price < quoted - tolerance(quoted) ? real : null;
  if (government && !cheaper) add("NO_COUPON", "Ruled out", "ruled_out_government");
  else if (cardUsable) add("NO_COUPON", "Likely", "likely_card", { program: card!.program, cardPrice: usd(card!.payAsLittleAs!), cardSupply: card!.supply ?? "" });
  else if (cheaper) add("NO_COUPON", "Likely", "likely_cheaper_price", { priceLabel: cheaper.label, cheaperPrice: usd(cheaper.price) });
  else if (card && drug.isBrand && type === null && card.verified && card.payAsLittleAs !== null)
    add("NO_COUPON", "Possible", "possible_card_unknown_plan", { program: card.program, cardPrice: usd(card.payAsLittleAs), cardSupply: card.supply ?? "" });
  else if (card && drug.isBrand && (commercial || type === null) && !card.verified) add("NO_COUPON", "Possible", "possible_card_unverified", { program: card.program });
  else add("NO_COUPON", "Ruled out", noInsurance && card ? "ruled_out_no_insurance_card" : "ruled_out_none", card ? { program: card.program } : {});

  // 7. Specialty
  if (tier?.tier === "specialty") add("SPECIALTY_RX", "Likely", "likely_tier");
  else if (drug.isSpecialty && drug.fairPrice !== null) add("SPECIALTY_RX", "Likely", "likely");
  else add("SPECIALTY_RX", "Ruled out", "ruled_out");

  // 8. Accumulator — only relevant when a manufacturer card is in play
  if (card && drug.isBrand && (commercial || type === null)) add("ACCUMULATOR_ADJUSTER", "Possible", "possible", { program: card.program });
  else add("ACCUMULATOR_ADJUSTER", "Ruled out", "ruled_out_no_card");

  // Likely first, then Possible, then Ruled out; within a group, the fixed order of likelihood.
  const rank: Record<Status, number> = { Likely: 0, Possible: 1, "Ruled out": 2 };
  results.sort((a, b) => rank[a.status] - rank[b.status] || REASON_IDS.indexOf(a.id) - REASON_IDS.indexOf(b.id));
  return { verdict, reasons: results };
}
