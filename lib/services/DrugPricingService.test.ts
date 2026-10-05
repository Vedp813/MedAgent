import { describe, expect, it } from "vitest";
import { estimateCashPrice, groupNadacRows, singleIngredientBrands } from "./DrugPricingService";

const row = (ndc: string, ndc_description: string, price: string, cls = "G") => ({
  ndc,
  ndc_description,
  nadac_per_unit: price,
  classification_for_rate_setting: cls,
  pricing_unit: "EA",
});

describe("singleIngredientBrands", () => {
  it("keeps single-ingredient brands and drops combination products", () => {
    expect(
      singleIngredientBrands([
        "atorvastatin 20 MG Oral Tablet [Lipitor]",
        "atorvastatin 40 MG Oral Tablet [Lipitor]",
        "amlodipine 5 MG / atorvastatin 10 MG Oral Tablet [Caduet]",
        "atorvastatin 4 MG/ML Oral Suspension [Atorvaliq]",
      ]),
    ).toEqual(["Atorvaliq", "Lipitor"]);
  });
});

describe("groupNadacRows", () => {
  it("groups NDCs by description, takes the median, lists generics first, sorts strengths numerically", () => {
    const products = groupNadacRows([
      row("1", "LIPITOR 20 MG TABLET", "19.07", "B"),
      row("2", "ATORVASTATIN 20 MG TABLET", "0.03"),
      row("3", "ATORVASTATIN 20 MG TABLET", "0.02"),
      row("4", "ATORVASTATIN 20 MG TABLET", "0.90"),
      row("5", "ATORVASTATIN 10 MG TABLET", "0.02"),
    ]);
    expect(products.map((p) => [p.description, p.isBrand, p.unitCost])).toEqual([
      ["ATORVASTATIN 10 MG TABLET", false, 0.02],
      ["ATORVASTATIN 20 MG TABLET", false, 0.03],
      ["LIPITOR 20 MG TABLET", true, 19.07],
    ]);
  });

  it("ignores the same NDC returned by two overlapping searches", () => {
    const [p] = groupNadacRows([row("1", "X 1 MG TABLET", "1"), row("1", "X 1 MG TABLET", "1"), row("2", "X 1 MG TABLET", "5")]);
    expect(p.unitCost).toBe(5); // median of [1, 5], not [1, 1, 5]
  });
});

describe("estimateCashPrice", () => {
  it("adds the dispensing fee to acquisition cost and rounds to cents", () => {
    expect(estimateCashPrice(0.02792, 30)).toBe(11.34);
  });
});
