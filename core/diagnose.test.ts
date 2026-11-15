import { describe, expect, it } from "vitest";
import { diagnose, usd, type Diagnosis, type DrugInfo } from "./diagnose.ts";
import { FIXTURES, LIPITOR, plan } from "./fixtures/diagnosis.ts";
import { REASON_IDS } from "./knowledge.ts";

const run = (f: (typeof FIXTURES)[keyof typeof FIXTURES]) => diagnose(f.plan, f.drug, f.quote, "prices" in f ? f.prices : []);
const status = (d: Diagnosis, id: string) => d.reasons.find((r) => r.id === id)!;

// The rule the whole UI depends on: headline, "should pay" and action come from one object and always agree.
function expectConsistent(d: Diagnosis, quote: number | null) {
  const v = d.verdict;
  if (v.shouldPay === null) {
    expect(["depends_on_deductible", "need_plan", "no_insurance_no_price"]).toContain(v.kind);
    expect(v.savings).toBeNull();
  } else {
    expect(v.headline).toContain(usd(v.shouldPay)); // the headline shows the same number
    if (quote !== null) expect(v.savings).toBe(Math.max(0, Math.round((quote - v.shouldPay) * 100) / 100));
  }
  if (v.kind === "depends_on_deductible") expect(v.headline).toContain(usd(v.ifMet!));
  // Never "should pay X" while also saying something cheaper is the answer: a Likely cheaper price/card ⇒ the verdict uses it.
  const coupon = d.reasons.find((r) => r.id === "NO_COUPON");
  if (coupon?.status === "Likely") expect(["copay_card", "cheaper_price"]).toContain(v.kind);
  // Every reason is reported exactly once, ranked Likely → Possible → Ruled out.
  expect(d.reasons.map((r) => r.id).sort()).toEqual([...REASON_IDS].sort());
  const order = { Likely: 0, Possible: 1, "Ruled out": 2 };
  expect(d.reasons.map((r) => order[r.status])).toEqual([...d.reasons.map((r) => order[r.status])].sort());
  for (const r of d.reasons) expect(r.text).not.toMatch(/\{\w+\}/); // no unfilled template
}

describe("diagnose fixtures", () => {
  it("deductible not met: the quote fits the deductible stage", () => {
    const d = run(FIXTURES.deductibleNotMet);
    expectConsistent(d, 45);
    expect(d.verdict).toMatchObject({ kind: "deductible_stage", shouldPay: 45, savings: 0 });
    expect(d.verdict.headline).toBe("$45 fits your deductible stage");
    expect(status(d, "DEDUCTIBLE_NOT_MET")).toMatchObject({
      status: "Likely",
      text: "Your $1,500 deductible has $1,180 left, so you pay the full negotiated price until it's met.",
    });
    expect(status(d, "PRIOR_AUTH").status).toBe("Ruled out");
    expect(d.reasons[0].id).toBe("DEDUCTIBLE_NOT_MET");
  });

  it("non-preferred pharmacy: fill at the preferred chain", () => {
    const d = run(FIXTURES.nonPreferredPharmacy);
    expectConsistent(d, 25);
    expect(d.verdict).toMatchObject({ kind: "preferred_pharmacy", shouldPay: 10, savings: 15 });
    expect(d.verdict.headline).toBe("Fill at Walgreens: about $10");
    expect(status(d, "WRONG_NETWORK")).toMatchObject({
      status: "Likely",
      text: "Your plan prefers Walgreens, but you filled at CVS, which can cost more or not be covered.",
    });
    expect(status(d, "DEDUCTIBLE_NOT_MET").status).toBe("Ruled out");
  });

  it("copay card available (commercial): the card is the answer", () => {
    const d = run(FIXTURES.copayCardAvailable);
    expectConsistent(d, 250);
    expect(d.verdict).toMatchObject({ kind: "copay_card", shouldPay: 10, savings: 240, source: "Copay card program" });
    expect(d.verdict.headline).toBe("Use the Eliquis Co-pay Card: about $10");
    expect(d.verdict.link).toContain("eliquis");
    expect(status(d, "NO_COUPON")).toMatchObject({ status: "Likely" });
    expect(status(d, "NO_COUPON").text).toContain("as little as $10 per 30-day supply");
    expect(status(d, "ACCUMULATOR_ADJUSTER").status).toBe("Possible");
    expect(status(d, "DAW_CODE")).toMatchObject({ status: "Ruled out", text: "There's no generic for ELIQUIS 5 MG TABLET at this strength yet." });
  });

  it("cash cheaper than insurance: a real published price wins", () => {
    const d = run(FIXTURES.cashCheaper);
    expectConsistent(d, 45);
    expect(d.verdict).toMatchObject({ kind: "cheaper_price", shouldPay: 6.5, savings: 38.5, source: "Published price" });
    expect(d.verdict.headline).toBe("Pay about $6.50 with Cost Plus Drugs");
    expect(d.verdict.action).toContain("doesn't count toward your deductible");
    expect(status(d, "NO_COUPON").text).toBe("Cost Plus Drugs lists this at $6.50, less than the $45 you were charged.");
  });

  it("Medicare Part D: copay cards are excluded; the plan copay is the answer", () => {
    const d = run(FIXTURES.medicarePartD);
    expectConsistent(d, 250);
    expect(d.verdict).toMatchObject({ kind: "plan_cost", shouldPay: 47, savings: 203 });
    expect(d.verdict.headline).toBe("You should pay about $47");
    expect(status(d, "NO_COUPON")).toMatchObject({ status: "Ruled out", text: "Manufacturer copay cards can't be used with Medicare Part D." });
    expect(status(d, "ACCUMULATOR_ADJUSTER").status).toBe("Ruled out");
    expect(status(d, "PRIOR_AUTH").status).toBe("Possible"); // charged $250 against a $47 copay
  });

  it("unknown deductible: Possible, never assumed met", () => {
    const d = run(FIXTURES.unknownDeductible);
    expectConsistent(d, 250);
    expect(d.verdict).toMatchObject({ kind: "depends_on_deductible", shouldPay: null, ifMet: 35 });
    expect(d.verdict.headline).toBe("If your deductible is met, about $35");
    expect(status(d, "DEDUCTIBLE_NOT_MET").status).toBe("Possible");
    expect(status(d, "DAW_CODE").status).toBe("Likely"); // brand Lipitor, generic exists
  });
});

describe("diagnose edge cases", () => {
  it("no insurance and no published price: no number is invented", () => {
    const d = run(FIXTURES.noInsuranceNoPrice);
    expectConsistent(d, 250);
    expect(d.verdict).toMatchObject({ kind: "no_insurance_no_price", shouldPay: null });
    expect(status(d, "NO_COUPON")).toMatchObject({ status: "Ruled out", text: "Eliquis Co-pay Card needs commercial insurance, so it can't lower the price without insurance." });
    expect(d.reasons.filter((r) => r.status !== "Ruled out").map((r) => r.id)).toEqual([]);
  });

  it("out-of-pocket max reached: $0", () => {
    const d = run(FIXTURES.oopMet);
    expectConsistent(d, 1300);
    expect(d.verdict).toMatchObject({ kind: "oop_met", shouldPay: 0, savings: 1300 });
    expect(status(d, "SPECIALTY_RX")).toMatchObject({ status: "Likely", text: "HUMIRA PEN 40 MG/0.8 ML is on your plan's specialty tier (20% coinsurance)." });
  });

  it("no plan saved: asks for the plan; a copay card is only Possible", () => {
    const d = run(FIXTURES.noPlan);
    expectConsistent(d, 250);
    expect(d.verdict.kind).toBe("need_plan");
    expect(status(d, "NO_COUPON").status).toBe("Possible");
    expect(status(d, "DEDUCTIBLE_NOT_MET").status).toBe("Possible");
  });

  it("mock (sample) prices are never recommended", () => {
    const d = run(FIXTURES.sampleOnly);
    expectConsistent(d, 45);
    expect(d.verdict.kind).toBe("no_insurance_no_price");
    expect(status(d, "NO_COUPON").status).toBe("Ruled out");
  });

  it("price within tolerance of the copay is called right, not overcharged", () => {
    const d = diagnose(plan({ planType: "commercial", deductibleTotal: 0, deductibleMet: 0, tiers: { generic: { kind: "copay", amount: 10 } } as never }), FIXTURES.deductibleNotMet.drug, { amount: 10.4 });
    expectConsistent(d, 10.4);
    expect(d.verdict).toMatchObject({ kind: "plan_cost_ok", shouldPay: 10 });
    expect(status(d, "PRIOR_AUTH").status).toBe("Ruled out");
  });

  it("is deterministic", () => {
    expect(run(FIXTURES.copayCardAvailable)).toEqual(run(FIXTURES.copayCardAvailable));
  });
});

// The plan's drug list (formulary) replaces the tier guess and is evidence for prior authorization / step therapy.
describe("drug list coverage", () => {
  const p = plan({
    planType: "commercial",
    deductibleTotal: 0,
    tiers: { generic: null, preferredBrand: { kind: "copay", amount: 40 }, nonPreferredBrand: { kind: "copay", amount: 80 }, specialty: null },
  });
  const listed = (c: NonNullable<DrugInfo["coverage"]>): DrugInfo => ({ ...LIPITOR, coverage: c });

  it("without a drug list a brand is assumed preferred; with one, its tier is used", () => {
    const guessed = diagnose(p, LIPITOR, { amount: 80 });
    expect(guessed.verdict).toMatchObject({ kind: "plan_cost", shouldPay: 40 });
    const d = diagnose(p, listed({ tier: "nonPreferredBrand", priorAuth: null, stepTherapy: null }), { amount: 80 });
    expectConsistent(d, 80);
    expect(d.verdict).toMatchObject({ kind: "plan_cost_ok", shouldPay: 80 });
  });

  it("prior authorization on the drug list + charged full price → Likely", () => {
    const d = diagnose(p, listed({ tier: "preferredBrand", priorAuth: true, stepTherapy: false }), { amount: 250 });
    expectConsistent(d, 250);
    expect(status(d, "PRIOR_AUTH")).toMatchObject({ status: "Likely", text: expect.stringContaining("drug list says") });
    expect(status(d, "STEP_THERAPY")).toMatchObject({ status: "Ruled out", text: expect.stringContaining("no step therapy") });
  });

  it("prior authorization listed but the price matches the tier → the claim went through", () => {
    const d = diagnose(p, listed({ tier: "preferredBrand", priorAuth: true, stepTherapy: null }), { amount: 40 });
    expect(status(d, "PRIOR_AUTH").status).toBe("Ruled out");
  });
});
