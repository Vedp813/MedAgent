import { describe, expect, it } from "vitest";
import { findDrugRows, tierFromNumber, tierLegend } from "./formulary.ts";

// Invented drug-list pages in the layouts plans use (name · tier · requirements), as pdf.js gives them row by row.
const PART_D = [
  "Tier 1 – Preferred Generic",
  "Tier 2 – Generic",
  "Tier 3 – Preferred Brand",
  "Tier 4 – Non-Preferred Drug",
  "Tier 5 – Specialty Tier",
  "Drug Name Drug Tier Requirements/Limits",
  "ELIQUIS 2.5 MG TABLET 3 QL (60 per 30 days)",
  "ELIQUIS 5 MG TABLET 3 QL (60 per 30 days)",
  "atorvastatin calcium tab 20 mg 1",
  "LIPITOR 20 MG TAB 4 ST",
  "HUMIRA PEN 40 MG/0.8 ML 5 PA; LA",
];

describe("drug list reading", () => {
  it("finds the brand's rows with tier and codes, never a strength as the tier", () => {
    const rows = findDrugRows(PART_D, ["Eliquis"]);
    expect(rows.map((r) => r.tierNumber)).toEqual([3, 3]);
    expect(rows[0]).toMatchObject({ priorAuth: false, stepTherapy: false });
    expect(findDrugRows(PART_D, ["Humira"])[0]).toMatchObject({ tierNumber: 5, priorAuth: true });
    expect(findDrugRows(PART_D, ["Lipitor"])[0]).toMatchObject({ tierNumber: 4, stepTherapy: true });
  });

  it("finds the generic's own row, not the brand's", () => {
    const rows = findDrugRows(["LIPITOR (atorvastatin) 20 MG 4", "atorvastatin 20 mg tablet T1"], ["atorvastatin"], ["Lipitor"]);
    expect(rows).toHaveLength(1);
    expect(rows[0].tierNumber).toBe(1);
  });

  // Line formats copied from real 2026 Part D lists (Florida Blue, Peoples Health), checked on the full PDFs.
  it("handles real list layouts: packs, limits, index pages, the user's strength first", () => {
    const lines = [
      "Eliquis ........................................60", // index page
      "ELIQUIS - apixaban cap sprinkle 0.15 mg 3 QL (74 capsules/30 days)",
      "ELIQUIS - apixaban tab for oral susp pack 4 x 0.5 mg (2 mg) 3 QL (560 tablets/28 days)",
      "ELIQUIS - apixaban tab 2.5 mg 3 QL (60 tablets/30 days)",
      "ELIQUIS - apixaban tab 5 mg 3 QL (60 tablets/30 days)",
      "Jardiance (Oral Tablet) B 3 QL",
      "Jardiance (Oral Tablet) B Maximum of 1 tablet per day", // wrapped second line, no tier
      "Ozempic (1MG/DOSE) (4MG/3ML Subcutaneous B 3 PA; QL",
    ];
    const eliquis = findDrugRows(lines, ["Eliquis"], [], "ELIQUIS 5 MG TABLET");
    expect(eliquis).toHaveLength(4);
    expect(eliquis.every((r) => r.tierNumber === 3)).toBe(true);
    expect(eliquis[0].line).toContain("tab 5 mg"); // not "2.5 mg"
    expect(findDrugRows(lines, ["Jardiance"])).toHaveLength(1);
    expect(findDrugRows(lines, ["Ozempic"])[0]).toMatchObject({ tierNumber: 3, priorAuth: true });
  });

  it("reads the plan's tier legend, else falls back to the usual layout for the plan type", () => {
    const legend = tierLegend(PART_D);
    expect(legend).toEqual({ 1: "generic", 2: "generic", 3: "preferredBrand", 4: "nonPreferredBrand", 5: "specialty" });
    expect(tierFromNumber(4, legend, null)).toBe("nonPreferredBrand");
    expect(tierFromNumber(3, {}, "medicare_d")).toBe("preferredBrand");
    expect(tierFromNumber(3, {}, "commercial")).toBe("nonPreferredBrand");
  });
});
