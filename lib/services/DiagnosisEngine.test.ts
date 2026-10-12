import { describe, expect, it } from "vitest";
import { diagnose, expectedPrice, type DiagnosisInput } from "./DiagnosisEngine";

// Baseline: deductible met, in-network generic, $10 copay, charged $10 → nothing wrong.
type Overrides = { [K in keyof DiagnosisInput]?: DiagnosisInput[K] extends object ? Partial<DiagnosisInput[K]> : DiagnosisInput[K] };
const input = (o: Overrides = {}): DiagnosisInput => ({
  eob: { deductibleTotal: 1000, deductibleMet: 1000, oopMax: 5000, oopMet: 1200, formularyTier: null, planName: "Test PPO", ...o.eob },
  drug: { name: "atorvastatin", rxcui: "83367", cashPrice: 40, isBrand: false, genericCashPrice: null, isSpecialty: false, ...o.drug },
  pharmacy: { name: "CVS", inNetwork: true, ...o.pharmacy },
  copay: o.copay === undefined ? 10 : o.copay,
  quotedPrice: o.quotedPrice ?? 10,
  copayAssistance: o.copayAssistance as DiagnosisInput["copayAssistance"],
});

describe("expectedPrice", () => {
  it("is the copay once the deductible is met", () => {
    expect(expectedPrice(input())).toBe(10);
  });

  it("is the full price while the remaining deductible covers it", () => {
    expect(expectedPrice(input({ eob: { deductibleMet: 0 } }))).toBe(40);
  });

  it("is the remaining deductible plus copay when the price crosses the deductible", () => {
    expect(expectedPrice(input({ eob: { deductibleMet: 990 } }))).toBe(20); // $10 left + $10 copay
  });

  it("never exceeds the drug price (copay higher than price)", () => {
    expect(expectedPrice(input({ copay: 50 }))).toBe(40);
  });

  it("is $0 once the out-of-pocket max is reached", () => {
    expect(expectedPrice(input({ eob: { oopMet: 5000 } }))).toBe(0);
  });

  it("is capped by what's left of the out-of-pocket max", () => {
    expect(expectedPrice(input({ eob: { oopMet: 4995 } }))).toBe(5);
  });

  it("is null when copay and deductible are unknown", () => {
    expect(expectedPrice(input({ copay: null, eob: { deductibleTotal: null, deductibleMet: null } }))).toBeNull();
  });
});

describe("each reason in isolation", () => {
  it("finds nothing when the price is right", () => {
    const d = diagnose(input());
    expect(d.reasons).toEqual([]);
    expect(d.overcharge).toBe(0);
    expect(d.diagnosis).toBe("$10.00 matches what your plan should charge.");
  });

  it("1. DEDUCTIBLE_NOT_MET", () => {
    const d = diagnose(input({ eob: { deductibleMet: 200 }, quotedPrice: 40 }));
    expect(d.reasons).toEqual(["DEDUCTIBLE_NOT_MET"]);
    expect(d.findings[0].detail).toContain("$200.00 of your $1,000.00");
    expect(d.diagnosis).toMatch(/^\$40\.00 matches what your plan should charge — your deductible isn't met/);
  });

  it("2. WRONG_NETWORK", () => {
    const d = diagnose(input({ pharmacy: { inNetwork: false, name: "Corner Rx" }, quotedPrice: 38 }));
    expect(d.reasons).toEqual(["WRONG_NETWORK"]);
    expect(d.findings[0].detail).toContain("Corner Rx");
  });

  it("3. DAW_CODE when the brand was dispensed and a cheaper generic exists", () => {
    const d = diagnose(input({ drug: { isBrand: true, cashPrice: 300, genericCashPrice: 12 }, quotedPrice: 250, copay: 300 }));
    expect(d.reasons).toContain("DAW_CODE");
    expect(d.findings.find((f) => f.reason === "DAW_CODE")?.certainty).toBe("possible");
  });

  it("3. no DAW_CODE for a generic, or a brand with no cheaper generic", () => {
    expect(diagnose(input({ drug: { isBrand: false, genericCashPrice: 12 } })).reasons).not.toContain("DAW_CODE");
    expect(diagnose(input({ drug: { isBrand: true, cashPrice: 300, genericCashPrice: null }, copay: 300, quotedPrice: 300 })).reasons).not.toContain("DAW_CODE");
  });

  it("4. PRIOR_AUTH when charged ~full price with deductible met and in network", () => {
    const d = diagnose(input({ quotedPrice: 40, drug: { cashPrice: 40 } }));
    expect(d.reasons).toEqual(["PRIOR_AUTH"]); // generic → no step therapy
    expect(d.findings[0].certainty).toBe("possible");
  });

  it("5. STEP_THERAPY alongside PRIOR_AUTH for a brand drug charged full price", () => {
    const d = diagnose(input({ drug: { isBrand: true, cashPrice: 250 }, quotedPrice: 250 }));
    expect(d.reasons).toEqual(["PRIOR_AUTH", "STEP_THERAPY"]);
  });

  it("6. NO_COUPON when cash is clearly cheaper than the insurance quote", () => {
    const d = diagnose(input({ eob: { deductibleMet: 0 }, drug: { cashPrice: 11.34 }, quotedPrice: 45 }));
    expect(d.reasons).toContain("NO_COUPON");
    expect(d.findings.find((f) => f.reason === "NO_COUPON")?.action).toMatch(/don't count toward your deductible/);
  });

  it("6. no NO_COUPON within rounding tolerance of the cash price", () => {
    expect(diagnose(input({ drug: { cashPrice: 40 }, quotedPrice: 40.5 })).reasons).not.toContain("NO_COUPON");
  });

  it("7. SPECIALTY_RX", () => {
    const d = diagnose(input({ drug: { isSpecialty: true, cashPrice: 3000 }, copay: 10, quotedPrice: 10 }));
    expect(d.reasons).toEqual(["SPECIALTY_RX"]);
  });

  it("8. ACCUMULATOR_ADJUSTER when assistance was used but the deductible didn't move", () => {
    const d = diagnose(input({ eob: { deductibleMet: 300 }, copayAssistance: { used: true, deductibleMetBefore: 300 }, quotedPrice: 40 }));
    expect(d.reasons).toEqual(["DEDUCTIBLE_NOT_MET", "ACCUMULATOR_ADJUSTER"]);
  });

  it("8. no ACCUMULATOR_ADJUSTER when the deductible went up", () => {
    const d = diagnose(input({ eob: { deductibleMet: 450 }, copayAssistance: { used: true, deductibleMetBefore: 300 }, quotedPrice: 40 }));
    expect(d.reasons).not.toContain("ACCUMULATOR_ADJUSTER");
  });
});

describe("combinations", () => {
  it("the headline case: $10 copay card, $250 at the counter, deductible not met on a brand with a generic", () => {
    const d = diagnose(
      input({
        eob: { deductibleTotal: 2000, deductibleMet: 400 },
        drug: { name: "Lipitor", isBrand: true, cashPrice: 250, genericCashPrice: 11.34 },
        quotedPrice: 250,
      }),
    );
    expect(d.reasons).toEqual(["DEDUCTIBLE_NOT_MET", "DAW_CODE"]);
    expect(d.expectedPrice).toBe(250);
    expect(d.actionItems).toHaveLength(2);
  });

  it("out of network AND cash cheaper → reasons in fixed order, network leads the summary", () => {
    const d = diagnose(input({ pharmacy: { inNetwork: false }, drug: { cashPrice: 20 }, quotedPrice: 60 }));
    expect(d.reasons).toEqual(["WRONG_NETWORK", "NO_COUPON"]);
    expect(d.diagnosis).toBe("You were quoted $60.00 but should pay about $10.00 — most likely this pharmacy is outside your plan's network.");
    expect(d.overcharge).toBe(50);
  });

  it("specialty brand charged full price → prior auth, step therapy and specialty, leading with the confirmed one", () => {
    const d = diagnose(input({ drug: { isBrand: true, isSpecialty: true, cashPrice: 3000 }, quotedPrice: 3000 }));
    expect(d.reasons).toEqual(["PRIOR_AUTH", "STEP_THERAPY", "SPECIALTY_RX"]);
    expect(d.diagnosis).toContain("most likely this is a specialty drug");
  });

  it("deductible not met explains a full-price charge, so prior auth is NOT suggested", () => {
    const d = diagnose(input({ eob: { deductibleMet: 0 }, drug: { isBrand: true, cashPrice: 250 }, quotedPrice: 250 }));
    expect(d.reasons).toEqual(["DEDUCTIBLE_NOT_MET"]);
  });

  it("overcharged with no identifiable reason → generic advice to ask for the rejection code", () => {
    const d = diagnose(input({ drug: { cashPrice: 100 }, quotedPrice: 50 }));
    expect(d.reasons).toEqual([]);
    expect(d.actionItems).toEqual(["Ask the pharmacist why your insurance didn't lower the price, and ask for the claim's rejection code."]);
  });

  it("quote below our estimate is not called a match (real case: brand Lipitor $250 vs $582.68 estimate)", () => {
    const d = diagnose(
      input({
        eob: { deductibleTotal: 1000, deductibleMet: 200 },
        drug: { name: "LIPITOR 20 MG TABLET", isBrand: true, cashPrice: 582.68, genericCashPrice: 11.34 },
        quotedPrice: 250,
      }),
    );
    expect(d.reasons).toEqual(["DEDUCTIBLE_NOT_MET", "DAW_CODE"]);
    expect(d.overcharge).toBe(0);
    expect(d.diagnosis).toBe(
      "$250.00 is below our estimate of $582.68, so your plan's negotiated price is probably lower — and your deductible isn't met yet, so you pay the full price for now.",
    );
  });

  it("unknown plan data → no expected price, asks for details", () => {
    const d = diagnose(input({ copay: null, eob: { deductibleTotal: null, deductibleMet: null, oopMax: null, oopMet: null } }));
    expect(d.expectedPrice).toBeNull();
    expect(d.overcharge).toBeNull();
    expect(d.diagnosis).toBe("Add your copay and deductible details so we can check this price.");
  });

  it("is deterministic: same input, same output", () => {
    const i = input({ pharmacy: { inNetwork: false }, drug: { isSpecialty: true, cashPrice: 2000 }, quotedPrice: 2500 });
    expect(diagnose(i)).toEqual(diagnose(i));
  });
});
