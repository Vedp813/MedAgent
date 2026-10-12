// Why does the pharmacy charge more than the insurance card says?
// Pure, deterministic rules. NO AI calls, NO API calls — every rule is unit tested in DiagnosisEngine.test.ts.

export const DiagnosisReason = {
  DEDUCTIBLE_NOT_MET: "DEDUCTIBLE_NOT_MET", // Most common. Deductible not reached yet.
  WRONG_NETWORK: "WRONG_NETWORK", // Pharmacy out of plan network.
  DAW_CODE: "DAW_CODE", // Dispense as Written blocks generic.
  PRIOR_AUTH: "PRIOR_AUTH", // Prior authorization required.
  STEP_THERAPY: "STEP_THERAPY", // Must try cheaper drug first.
  NO_COUPON: "NO_COUPON", // Cash / discount price beats the insurance price.
  SPECIALTY_RX: "SPECIALTY_RX", // Specialty drug, different rules.
  ACCUMULATOR_ADJUSTER: "ACCUMULATOR_ADJUSTER", // Copay assistance not counting toward deductible.
} as const;
export type DiagnosisReason = (typeof DiagnosisReason)[keyof typeof DiagnosisReason];

export type DiagnosisInput = {
  eob: {
    deductibleTotal: number | null;
    deductibleMet: number | null;
    oopMax: number | null;
    oopMet: number | null;
    formularyTier: string | null;
    planName: string | null;
  };
  drug: {
    name: string;
    rxcui: string;
    cashPrice: number; // estimated full price (DrugPricingService), stands in for the plan's negotiated price
    isBrand: boolean;
    genericCashPrice: number | null; // same strength as a generic, if one exists
    isSpecialty: boolean;
  };
  pharmacy: { name: string; inNetwork: boolean | null }; // null = unknown
  copay: number | null; // the flat copay printed on the insurance card
  quotedPrice: number; // what the pharmacy asked the patient to pay
  copayAssistance?: { used: boolean; deductibleMetBefore: number | null }; // from an earlier EOB
};

export type Finding = {
  reason: DiagnosisReason;
  certainty: "confirmed" | "possible"; // possible = we can't verify it automatically yet
  detail: string;
  action: string;
};

export type Diagnosis = {
  reasons: DiagnosisReason[]; // in the fixed order of DiagnosisReason
  findings: Finding[];
  expectedPrice: number | null; // null when we lack the copay / deductible data to say
  actualPrice: number;
  overcharge: number | null;
  diagnosis: string; // plain-English one-sentence summary
  actionItems: string[];
};

const ORDER = Object.values(DiagnosisReason);
const round = (n: number) => Math.round(n * 100) / 100;
const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// A quote counts as "higher" only beyond this slack, so cents of rounding never trigger a finding.
const tolerance = (price: number) => Math.max(1, price * 0.05);

const SUMMARY: Record<DiagnosisReason, string> = {
  DEDUCTIBLE_NOT_MET: "your deductible isn't met yet, so you pay the full price for now",
  WRONG_NETWORK: "this pharmacy is outside your plan's network",
  DAW_CODE: "you're being charged for the brand even though a generic exists",
  PRIOR_AUTH: "your plan may need prior authorization before it covers this drug",
  STEP_THERAPY: "your plan may require you to try a cheaper drug first",
  NO_COUPON: "paying cash is cheaper than using your insurance here",
  SPECIALTY_RX: "this is a specialty drug with different cost rules",
  ACCUMULATOR_ADJUSTER: "your copay assistance may not be counting toward your deductible",
};

export function expectedPrice({ eob, drug, copay }: DiagnosisInput): number | null {
  const oopRemaining = eob.oopMax !== null && eob.oopMet !== null ? Math.max(0, eob.oopMax - eob.oopMet) : null;

  let cost: number | null;
  if (eob.deductibleTotal !== null && eob.deductibleMet !== null && eob.deductibleMet < eob.deductibleTotal) {
    const remaining = eob.deductibleTotal - eob.deductibleMet;
    // Full price until the deductible is used up, then the copay on the rest.
    cost = drug.cashPrice <= remaining ? drug.cashPrice : remaining + (copay ?? 0);
  } else if (copay !== null) {
    cost = Math.min(copay, drug.cashPrice); // pharmacies charge the lower of copay and price
  } else {
    cost = null;
  }

  // Out-of-pocket max reached → $0; nearly reached → only what's left.
  if (cost !== null && oopRemaining !== null) cost = Math.min(cost, oopRemaining);
  return cost === null ? null : round(cost);
}

export function diagnose(input: DiagnosisInput): Diagnosis {
  const { eob, drug, pharmacy, quotedPrice } = input;
  const expected = expectedPrice(input);
  const overcharge = expected === null ? null : round(Math.max(0, quotedPrice - expected));
  const quotedAbove = (price: number) => quotedPrice > price + tolerance(price);

  const deductibleKnown = eob.deductibleTotal !== null && eob.deductibleMet !== null;
  const deductibleNotMet = deductibleKnown && eob.deductibleMet! < eob.deductibleTotal!;
  // Charged roughly the full price although the deductible isn't the explanation → the claim likely bounced.
  const insuranceNotApplied =
    quotedPrice >= drug.cashPrice * 0.9 && !deductibleNotMet && pharmacy.inNetwork !== false && (expected === null || quotedAbove(expected));

  const findings: Finding[] = [];
  const add = (reason: DiagnosisReason, certainty: Finding["certainty"], detail: string, action: string) =>
    findings.push({ reason, certainty, detail, action });

  if (deductibleNotMet) {
    const remaining = round(eob.deductibleTotal! - eob.deductibleMet!);
    add(
      "DEDUCTIBLE_NOT_MET",
      "confirmed",
      `You've met ${usd(eob.deductibleMet!)} of your ${usd(eob.deductibleTotal!)} deductible, so you pay full price until you've paid ${usd(remaining)} more.`,
      "This is normal until your deductible is met. Ask if a generic or a 90-day supply lowers the cost.",
    );
  }

  if (pharmacy.inNetwork === false) {
    add(
      "WRONG_NETWORK",
      "confirmed",
      `${pharmacy.name} is not in your plan's pharmacy network, so your plan pays little or nothing.`,
      "Fill this prescription at an in-network pharmacy — your plan's website lists them.",
    );
  }

  // `drug` is what was dispensed (the user picks it from the label), so brand + cheaper generic is known.
  // Why the brand was dispensed (a DAW code, or the patient asked) can't be verified → "possible".
  if (drug.isBrand && drug.genericCashPrice !== null && drug.genericCashPrice < drug.cashPrice) {
    add(
      "DAW_CODE",
      "possible",
      `You got the brand ${drug.name}, but a generic exists (about ${usd(drug.genericCashPrice)}). The prescription may say "dispense as written".`,
      "Ask your doctor if the brand is medically necessary. If not, ask for a new prescription that allows the generic.",
    );
  }

  if (insuranceNotApplied) {
    add(
      "PRIOR_AUTH",
      "possible",
      "You were charged about the full price, which often means the plan rejected the claim pending prior authorization.",
      "Ask the pharmacist for the claim rejection reason. If it's prior authorization, ask your doctor to submit it.",
    );
    if (drug.isBrand || drug.isSpecialty) {
      add(
        "STEP_THERAPY",
        "possible",
        "Plans often require trying a cheaper drug before covering a brand or specialty drug.",
        "Ask your doctor whether your plan requires step therapy, and whether you've already tried the required drugs.",
      );
    }
  }

  if (quotedAbove(drug.cashPrice)) {
    add(
      "NO_COUPON",
      "confirmed",
      `The cash price (about ${usd(drug.cashPrice)}) is lower than your insurance price of ${usd(quotedPrice)}.`,
      "Ask the pharmacy for its cash price or use a discount card. Note: cash purchases usually don't count toward your deductible.",
    );
  }

  if (drug.isSpecialty) {
    add(
      "SPECIALTY_RX",
      "confirmed",
      "Specialty drugs often need a specialty pharmacy and use coinsurance (a percentage) instead of your flat copay.",
      "Check whether your plan requires its specialty pharmacy, and look for the manufacturer's patient assistance program.",
    );
  }

  const assist = input.copayAssistance;
  if (assist?.used && assist.deductibleMetBefore !== null && eob.deductibleMet !== null && eob.deductibleMet <= assist.deductibleMetBefore) {
    add(
      "ACCUMULATOR_ADJUSTER",
      "possible",
      "You used copay assistance, but your deductible hasn't gone up — your plan may have an accumulator adjuster.",
      "Call your plan and ask if copay assistance counts toward your deductible. If not, budget for the full deductible later this year.",
    );
  }

  findings.sort((a, b) => ORDER.indexOf(a.reason) - ORDER.indexOf(b.reason));
  const lead = findings.find((f) => f.certainty === "confirmed") ?? findings[0];

  let diagnosis: string;
  if (expected === null) {
    diagnosis = lead
      ? `Most likely, ${SUMMARY[lead.reason]}. Add your copay and deductible to see what you should pay.`
      : "Add your copay and deductible details so we can check this price.";
  } else if (overcharge! > tolerance(expected)) {
    diagnosis = `You were quoted ${usd(quotedPrice)} but should pay about ${usd(expected)}` + (lead ? ` — most likely ${SUMMARY[lead.reason]}.` : ".");
  } else if (quotedPrice < expected - tolerance(expected)) {
    // Our estimate uses list-based prices; plans negotiate lower ones, so a lower quote is plausible — never call it a "match".
    diagnosis =
      `${usd(quotedPrice)} is below our estimate of ${usd(expected)}, so your plan's negotiated price is probably lower` +
      (lead ? ` — and ${SUMMARY[lead.reason]}.` : ".");
  } else {
    diagnosis = `${usd(quotedPrice)} matches what your plan should charge` + (lead ? ` — ${SUMMARY[lead.reason]}.` : ".");
  }

  const actionItems = [...new Set(findings.map((f) => f.action))];
  if (!findings.length && expected !== null && overcharge! > tolerance(expected)) {
    actionItems.push("Ask the pharmacist why your insurance didn't lower the price, and ask for the claim's rejection code.");
  }

  return {
    reasons: findings.map((f) => f.reason),
    findings,
    expectedPrice: expected,
    actualPrice: quotedPrice,
    overcharge,
    diagnosis,
    actionItems,
  };
}
