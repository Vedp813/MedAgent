import { beforeAll, describe, expect, it } from "vitest";
import { createNodeEmbedder } from "../lib/node/embedder.ts";
import type { Embedder } from "./adapters.ts";
import { extractPlanFields, linesFromText, MIN_CONFIDENCE } from "./fields.ts";
import * as OCR from "./fixtures/ocr.ts";

// Real model (Xenova/all-MiniLM-L6-v2, local). First run downloads ~23 MB into node_modules/.cache.
let embedder: Embedder;
beforeAll(async () => {
  embedder = await createNodeEmbedder();
}, 120_000);

const extract = (text: string, conf = 0.95) => extractPlanFields(linesFromText(text, conf), embedder);

describe("extractPlanFields", () => {
  it("UnitedHealthcare-style card: IDs, Rx identifiers, all four tier costs", async () => {
    const { plan, fields } = await extract(OCR.CARD_UHC_STYLE);
    expect(plan).toMatchObject({
      planType: "commercial",
      memberId: "912345678",
      groupNumber: "0712345",
      rxBin: "610279",
      rxPcn: "9999",
      rxGroup: "UHEALTH",
      tiers: {
        generic: { kind: "copay", amount: 10 },
        preferredBrand: { kind: "copay", amount: 40 },
        nonPreferredBrand: { kind: "copay", amount: 75 },
        specialty: { kind: "coinsurance", amount: 20 },
      },
    });
    expect(plan.planName).toBe("Choice Plus PPO");
    expect(fields.rxBin!.confidence).toBeGreaterThanOrEqual(MIN_CONFIDENCE);
    expect(plan.deductibleTotal).toBeNull(); // not on the card → blank, not guessed
  });

  it("BCBS-style card: deductible + OOP max, slash tier copays", async () => {
    const { plan } = await extract(OCR.CARD_BCBS_STYLE);
    expect(plan).toMatchObject({
      memberId: "XYZ123456789",
      groupNumber: "00438291",
      rxBin: "003858",
      rxPcn: "A4",
      rxGroup: "RX4291",
      deductibleTotal: 1500,
      oopMax: 6000,
      deductibleMet: null, // a total is not a "met" amount
      tiers: { generic: { kind: "copay", amount: 10 }, preferredBrand: { kind: "copay", amount: 35 }, nonPreferredBrand: { kind: "copay", amount: 70 } },
    });
  });

  it("Aetna-style card: preferred pharmacy; medical copays are not mistaken for drug tiers", async () => {
    const { plan } = await extract(OCR.CARD_AETNA_STYLE);
    expect(plan).toMatchObject({ memberId: "W123456789", rxBin: "610502", rxPcn: "ADV", rxGroup: "RX8831", preferredPharmacy: "Walgreens", planType: "commercial" });
    expect(plan.tiers).toEqual({ generic: null, preferredBrand: null, nonPreferredBrand: null, specialty: null });
  });

  it("commercial EOB: deductible total/met and OOP max/met; 'remaining' is never used", async () => {
    const { plan } = await extract(OCR.EOB_COMMERCIAL);
    expect(plan).toMatchObject({ deductibleTotal: 2000, deductibleMet: 820, oopMax: 6500, oopMet: 1040 });
    expect(plan.planName).toBe("Sample Health Gold PPO");
  });

  it("Medicare Part D EOB: plan type, deductible stage, preferred pharmacy, tiers", async () => {
    const { plan } = await extract(OCR.EOB_PART_D);
    expect(plan).toMatchObject({
      planType: "medicare_d",
      planName: "Sample Value Rx Plan (PDP)",
      deductibleTotal: 615,
      deductibleMet: 412.55,
      preferredPharmacy: "Walmart",
      tiers: { preferredBrand: { kind: "copay", amount: 47 }, nonPreferredBrand: { kind: "coinsurance", amount: 40 } },
    });
  });

  it("tells cards from EOBs and reads the statement date", async () => {
    const card = await extract(OCR.CARD_UHC_STYLE);
    const eob = await extract(OCR.EOB_COMMERCIAL);
    const partD = await extract(OCR.EOB_PART_D);
    expect([card.docType, eob.docType, partD.docType]).toEqual(["card", "eob", "eob"]);
    expect(eob.eob).toEqual({ statementDate: "2026-09-30", planName: "Sample Health Gold PPO", deductibleTotal: 2000, deductibleMet: 820, oopMax: 6500, oopMet: 1040 });
    expect(card.eob.statementDate).toBeNull();
  });

  it("'Limit | YTD' EOB table: individual in-network rows, 'Met' means all of it", async () => {
    const x = await extract(`Explanation of Benefits
Benefit Status Limit YTD
Individual In-Network Deductible $1,500.00 $500.00
Family In-Network Deductible $2,500.00 $500.00
Individual In-Network Out-of-Pocket $5,000.00 Met
Family In-Network Out-of-Pocket $7,500.00 Met
Individual Out-of-Network Deductible $3,000.00 $100.00
Individual Out-of-Network Out-of-Pocket $10,000.00 $100.00`);
    expect(x.eob).toMatchObject({ deductibleTotal: 1500, deductibleMet: 500, oopMax: 5000, oopMet: 5000 });
  });

  it("sentence-style EOB summary: 'satisfied $A of your $B deductible'", async () => {
    const x = await extract(`Explanation of Benefits
Member: NAME Claim number: 000 Date: 05/28/2026
You have satisfied $517.61 of your $1,000.00 individual in network deductible.
$517.61 has been applied to your $2,500.00 individual in network out-of-pocket limit.`);
    expect(x.docType).toBe("eob");
    expect(x.eob).toMatchObject({ statementDate: "2026-05-28", deductibleMet: 517.61, deductibleTotal: 1000, oopMet: 517.61, oopMax: 2500 });
  });

  it("blurry, low-confidence OCR: every field stays blank", async () => {
    const { plan, fields } = await extract(OCR.CARD_BLURRY, 0.35);
    for (const [key, f] of Object.entries(fields)) {
      expect({ key, value: f!.value }).toEqual({ key, value: null });
    }
    expect(plan.deductibleTotal).toBeNull();
    expect(plan.rxBin).toBeNull();
  });
});
