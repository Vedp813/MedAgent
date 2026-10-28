import { describe, expect, it } from "vitest";
import { plan } from "./fixtures/diagnosis.ts";
import { combinePlan, emptyEob, latestEob, NO_INSURANCE, type StoredEob } from "./plan.ts";

const card = plan({ planType: "commercial", planName: "Choice Plus PPO", deductibleTotal: 1500, oopMax: 6000, tiers: { generic: { kind: "copay", amount: 10 } } as never });
const eob = (date: string | null, met: number, createdAt = "2026-10-01T00:00:00Z"): StoredEob => ({
  id: `${date}-${met}`,
  createdAt,
  eob: { ...emptyEob(), statementDate: date, deductibleMet: met, oopMet: met + 100 },
});

describe("combinePlan", () => {
  it("card supplies the plan, the EOB supplies this year's progress", () => {
    const p = combinePlan(card, eob("2026-09-30", 320).eob)!;
    expect(p).toMatchObject({ planType: "commercial", planName: "Choice Plus PPO", deductibleTotal: 1500, deductibleMet: 320, oopMax: 6000, oopMet: 420 });
    expect(p.tiers.generic).toEqual({ kind: "copay", amount: 10 });
  });

  it("an EOB's totals win over the card's (they're for the current year)", () => {
    const p = combinePlan(card, { ...emptyEob(), deductibleTotal: 2000, deductibleMet: 50 })!;
    expect(p).toMatchObject({ deductibleTotal: 2000, deductibleMet: 50, oopMax: 6000 });
  });

  it("works with only one of the two, and with neither", () => {
    expect(combinePlan(card, null)).toEqual(card);
    expect(combinePlan(null, eob("2026-09-30", 320).eob)).toMatchObject({ planType: null, deductibleMet: 320 });
    expect(combinePlan(null, null)).toBeNull();
  });

  it("no insurance ignores EOB numbers", () => {
    expect(combinePlan(NO_INSURANCE, eob("2026-09-30", 320).eob)).toEqual(NO_INSURANCE);
  });
});

describe("latestEob", () => {
  it("picks the newest statement date, then the newest upload", () => {
    expect(latestEob([eob("2026-06-30", 100), eob("2026-09-30", 320), eob("2026-08-31", 250)])!.deductibleMet).toBe(320);
    expect(latestEob([eob(null, 1, "2026-10-01T00:00:00Z"), eob(null, 2, "2026-10-02T00:00:00Z")])!.deductibleMet).toBe(2);
    expect(latestEob([])).toBeNull();
  });
});
