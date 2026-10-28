import type { DrugInfo, PharmacyPrice, Quote } from "../diagnose.ts";
import { copayCardFor } from "../knowledge.ts";
import { emptyPlan, NO_INSURANCE, type Plan } from "../plan.ts";

// Diagnosis fixtures — invented plans and prices, no real people. Shared by tests (web today, React Native later).

export const plan = (p: Partial<Plan>): Plan => ({ ...emptyPlan("manual"), ...p, tiers: { ...emptyPlan().tiers, ...p.tiers } });

export const ELIQUIS: DrugInfo = {
  name: "ELIQUIS 5 MG TABLET",
  brand: "Eliquis",
  isBrand: true,
  genericExists: false, // no US generic apixaban yet
  isSpecialty: false,
  fairPrice: 331.26, // 60 × $5.521 NADAC — reference only
  copayCard: copayCardFor(["Eliquis"]),
};

export const LIPITOR: DrugInfo = {
  name: "LIPITOR 20 MG TABLET",
  brand: "Lipitor",
  isBrand: true,
  genericExists: true,
  isSpecialty: false,
  fairPrice: 582.18,
  copayCard: null,
};

export const ATORVASTATIN: DrugInfo = {
  name: "ATORVASTATIN 20 MG TABLET",
  brand: null,
  isBrand: false,
  genericExists: true,
  isSpecialty: false,
  fairPrice: 0.84,
  copayCard: null,
};

export const HUMIRA: DrugInfo = {
  name: "HUMIRA PEN 40 MG/0.8 ML",
  brand: "Humira",
  isBrand: true,
  genericExists: false,
  isSpecialty: true,
  fairPrice: 6733.79,
  copayCard: null,
};

type Fixture = { name: string; plan: Plan | null; drug: DrugInfo; quote: Quote; prices?: PharmacyPrice[] };

const commercial = (p: Partial<Plan> = {}) => plan({ planType: "commercial", ...p });

export const FIXTURES = {
  deductibleNotMet: {
    name: "deductible not met",
    plan: commercial({ deductibleTotal: 1500, deductibleMet: 320, tiers: { generic: { kind: "copay", amount: 10 } } as Plan["tiers"] }),
    drug: ATORVASTATIN,
    quote: { amount: 45 },
  },
  nonPreferredPharmacy: {
    name: "non-preferred pharmacy",
    plan: commercial({ deductibleTotal: 500, deductibleMet: 500, preferredPharmacy: "Walgreens", tiers: { generic: { kind: "copay", amount: 10 } } as Plan["tiers"] }),
    drug: ATORVASTATIN,
    quote: { amount: 25, pharmacy: "CVS Pharmacy" },
  },
  copayCardAvailable: {
    name: "copay card available",
    plan: commercial({ deductibleTotal: 1500, deductibleMet: 320, tiers: { preferredBrand: { kind: "copay", amount: 35 } } as Plan["tiers"] }),
    drug: ELIQUIS,
    quote: { amount: 250 },
  },
  cashCheaper: {
    name: "cash cheaper than insurance",
    plan: commercial({ deductibleTotal: 3000, deductibleMet: 0, tiers: { generic: { kind: "copay", amount: 15 } } as Plan["tiers"] }),
    drug: ATORVASTATIN,
    quote: { amount: 45 },
    prices: [{ source: "cost_plus", label: "Cost Plus Drugs", price: 6.5 }],
  },
  medicarePartD: {
    name: "Medicare Part D",
    plan: plan({ planType: "medicare_d", deductibleTotal: 615, deductibleMet: 615, tiers: { preferredBrand: { kind: "copay", amount: 47 } } as Plan["tiers"] }),
    drug: ELIQUIS,
    quote: { amount: 250 },
  },
  unknownDeductible: {
    name: "unknown deductible",
    plan: commercial({ tiers: { preferredBrand: { kind: "copay", amount: 35 } } as Plan["tiers"] }),
    drug: LIPITOR,
    quote: { amount: 250 },
  },
  noInsuranceNoPrice: { name: "no insurance, no published price", plan: NO_INSURANCE, drug: ELIQUIS, quote: { amount: 250 } },
  oopMet: {
    name: "out-of-pocket max reached",
    plan: commercial({ deductibleTotal: 2000, deductibleMet: 2000, oopMax: 6000, oopMet: 6000, tiers: { specialty: { kind: "coinsurance", amount: 20 } } as Plan["tiers"] }),
    drug: HUMIRA,
    quote: { amount: 1300 },
  },
  noPlan: { name: "no plan saved", plan: null, drug: ELIQUIS, quote: { amount: 250 } },
  sampleOnly: {
    name: "only mock prices",
    plan: NO_INSURANCE,
    drug: ATORVASTATIN,
    quote: { amount: 45 },
    prices: [{ source: "discount", label: "Sample discount card", price: 3, sample: true }],
  },
} satisfies Record<string, Fixture>;
