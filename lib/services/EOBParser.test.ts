import { describe, expect, it } from "vitest";
import { parseEOBText } from "./EOBParser";

// Fixtures are short excerpts of text extracted (via unpdf) from public insurer sample EOBs.
describe("parseEOBText", () => {
  it("reads the BCBS sentence layout", () => {
    const r = parseEOBText(
      "Date: 03/12/2019 You have satisfied $517.61 of your $1,000.00 individual in network deductible. " +
        "$517.61 has been applied to your $2,500.00 individual in network out-of-pocket limit.",
    );
    expect(r).toMatchObject({ deductibleTotal: 1000, deductibleMet: 517.61, oopMax: 2500, oopMet: 517.61, planYear: 2019 });
  });

  it("reads the limit/YTD table layout, including 'Met'", () => {
    const r = parseEOBText(
      "Benefit Status Limit YTD Individual In-Network Deductible $1,500.00 $500.00 Family In-Network Deductible $2,500.00 $500.00 " +
        "Individual In-Network Out-of-Pocket $5,000.00 Met Family In-Network Out-of-Pocket $7,500.00 Met",
    );
    expect(r).toMatchObject({ deductibleTotal: 1500, deductibleMet: 500, oopMax: 5000, oopMet: 5000 });
  });

  it("reads the label-after-numbers layout (to date, remaining)", () => {
    const r = parseEOBText(
      "Deductible Information To Date Remaining $5,000.00$0.00FAMILY DEDUCTIBLE $14,700.00$0.00FAMILY OUT OF POCKET " +
        "$4,400.43$599.57INDIVIDUAL DEDUCTIBLE $7,350.00$0.00INDIVIDUAL OUT OF POCKET",
    );
    expect(r).toMatchObject({ deductibleTotal: 5000, deductibleMet: 4400.43, oopMax: 7350, oopMet: 7350 });
  });

  it("reads the 'left to meet' progress layout", () => {
    const r = parseEOBText(
      "$4,000 left to meet this deductible $9,500 left to meet this limit Applied To-Date: $500 Applied To-Date: $500 " +
        "Plan’s Limit $4,500 Plan’s Limit $10,000",
    );
    expect(r).toMatchObject({ deductibleTotal: 4500, deductibleMet: 500, oopMax: 10000, oopMet: 500 });
  });

  it("reads a Medicare Part D EOB, including plan name", () => {
    const r = parseEOBText(
      "Blue Medicare Essential Plus (HMO-POS) Customer Service. Your year-to-date Out-of-Pocket Costs amount is $29.73. " +
        "$375 is the amount of your Tier 3, 4 and 5 deductible. • As of 01/31/2025 you’ve paid $29.73 for your drugs in the deductible. " +
        "You generally stay in this stage until your year‐ to‐date Out‐of‐Pocket Costs reach $2,000.",
    );
    expect(r).toEqual({
      planName: "Blue Medicare Essential Plus (HMO-POS)",
      deductibleTotal: 375,
      deductibleMet: 29.73,
      oopMax: 2000,
      oopMet: 29.73,
      formularyTier: null,
      planYear: 2025,
    });
  });

  it("derives Part D deductible met from YTD out-of-pocket when not stated", () => {
    const r = parseEOBText(
      "the amount of your deductible ($545). As of March 31, 2025, your year-to-date Out-of-Pocket Costs were $836.",
    );
    expect(r).toMatchObject({ deductibleTotal: 545, deductibleMet: 545, oopMet: 836 });
  });

  it("ignores glossary plan types like 'Preferred Provider Organization (PPO)'", () => {
    expect(parseEOBText("received from a Preferred Provider Organization (PPO), if applicable.").planName).toBeNull();
  });

  it("returns all nulls for text with no EOB data (e.g. a scanned image PDF)", () => {
    expect(parseEOBText("")).toEqual({
      planName: null, deductibleTotal: null, deductibleMet: null, oopMax: null, oopMet: null, formularyTier: null, planYear: null,
    });
  });
});
