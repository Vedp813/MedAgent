import "server-only";
import { cached } from "@/lib/supabase/admin";

// The ONLY place that talks to drug pricing APIs. GoodRx slots in here when approved — nothing else changes.

const RXNORM = "https://rxnav.nlm.nih.gov/REST";
const NADAC = "https://data.medicaid.gov/api/1";
const HOUR = 3_600_000;

// ponytail: flat fee on top of NADAC acquisition cost, in the range of state Medicaid dispensing fees.
// Real pharmacy cash prices vary a lot; replace with GoodRx quotes when approved.
export const DISPENSING_FEE = 10.5;
// CMS Part D specialty-tier threshold: a fill costing more than this per month counts as specialty.
const SPECIALTY_MONTHLY_COST = 950;

export type DrugProduct = {
  description: string; // e.g. "ATORVASTATIN 20 MG TABLET"
  isBrand: boolean;
  pricingUnit: string; // EA (each), ML, GM
  unitCost: number; // NADAC: what pharmacies pay per unit
  estimatedCashPrice: number; // unitCost × quantity + dispensing fee
  isSpecialty: boolean;
};

export type DrugLookup = {
  rxcui: string;
  genericName: string;
  brandNames: string[];
  quantity: number;
  dispensingFee: number;
  products: DrugProduct[];
  asOf: string;
  source: "NADAC";
};

type NadacRow = { ndc: string; ndc_description: string; classification_for_rate_setting: string; pricing_unit: string; nadac_per_unit: string };
type Concept = { rxcui: string; name: string };

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res.json();
}

const concepts = (related: { relatedGroup?: { conceptGroup?: { conceptProperties?: Concept[] }[] } }) =>
  (related.relatedGroup?.conceptGroup ?? []).flatMap((g) => g.conceptProperties ?? []);

// "metformin hydrochloride 500 MG Oral Tablet [Glucophage]" → "Glucophage". Combination products ("a / b") are skipped.
export function singleIngredientBrands(brandedDrugNames: string[]): string[] {
  const brands = brandedDrugNames.filter((n) => !n.includes(" / ")).map((n) => n.match(/\[(.+)\]$/)?.[1]);
  return [...new Set(brands.filter((b): b is string => !!b))].sort();
}

// Any drug name (brand, generic, small typo) → generic ingredient + its single-ingredient brands.
// ponytail: single-ingredient drugs only; combination products return their first ingredient.
async function normalize(name: string) {
  const q = encodeURIComponent(name);
  const exact = await getJSON<{ idGroup: { rxnormId?: string[] } }>(`${RXNORM}/rxcui.json?name=${q}&search=2`);
  // Approximate match: try the top few. The best-scoring one can be a retired concept with no ingredient —
  // "lantus solostar" → 835226 (NotCurrent), while the next candidate is Lantus itself.
  const candidates = exact.idGroup.rxnormId?.length
    ? exact.idGroup.rxnormId.slice(0, 1)
    : [
        ...new Set(
          ((await getJSON<{ approximateGroup: { candidate?: { rxcui: string }[] } }>(`${RXNORM}/approximateTerm.json?term=${q}&maxEntries=5`))
            .approximateGroup.candidate ?? []).map((c) => c.rxcui),
        ),
      ].slice(0, 4);

  let ingredient: Concept | undefined;
  for (const rxcui of candidates) {
    [ingredient] = concepts(await getJSON(`${RXNORM}/rxcui/${rxcui}/related.json?tty=IN`));
    if (ingredient) break;
  }
  if (!ingredient) return null;

  const branded = concepts(await getJSON(`${RXNORM}/rxcui/${ingredient.rxcui}/related.json?tty=SBD`));
  return { rxcui: ingredient.rxcui, genericName: ingredient.name, brandNames: singleIngredientBrands(branded.map((c) => c.name)) };
}

// NADAC publishes one dataset per year; find the newest one and its latest weekly snapshot.
async function nadacLatest() {
  const search = await getJSON<{ results: Record<string, { identifier: string; title: string }> }>(
    `${NADAC}/search?fulltext=${encodeURIComponent("NADAC (National Average Drug Acquisition Cost)")}&page-size=20`,
  );
  const [dataset] = Object.values(search.results)
    .map((d) => ({ id: d.identifier, year: Number(d.title.match(/^NADAC \(National Average Drug Acquisition Cost\) (\d{4})$/)?.[1]) }))
    .filter((d) => d.year)
    .sort((a, b) => b.year - a.year);
  if (!dataset) throw new Error("NADAC dataset not found");

  const params = new URLSearchParams({ "sorts[0][property]": "as_of_date", "sorts[0][order]": "desc", limit: "1", "properties[0]": "as_of_date" });
  const latest = await getJSON<{ results: { as_of_date: string }[] }>(`${NADAC}/datastore/query/${dataset.id}/0?${params}`);
  return { datasetId: dataset.id, asOf: latest.results[0].as_of_date };
}

async function nadacRows(datasetId: string, asOf: string, prefix: string): Promise<NadacRow[]> {
  const params = new URLSearchParams({
    "conditions[0][property]": "ndc_description",
    "conditions[0][value]": `${prefix.toUpperCase()}%`,
    "conditions[0][operator]": "like",
    "conditions[1][property]": "as_of_date",
    "conditions[1][value]": asOf,
    limit: "500",
  });
  return (await getJSON<{ results: NadacRow[] }>(`${NADAC}/datastore/query/${datasetId}/0?${params}`)).results;
}

// Many NDCs (manufacturers/package sizes) share one description; use the median price per description.
export function groupNadacRows(rows: NadacRow[]) {
  const groups = new Map<string, { description: string; isBrand: boolean; pricingUnit: string; prices: number[] }>();
  const seen = new Set<string>(); // overlapping name prefixes can return the same NDC twice
  for (const r of rows) {
    if (seen.has(r.ndc)) continue;
    seen.add(r.ndc);
    const g = groups.get(r.ndc_description) ?? {
      description: r.ndc_description,
      isBrand: r.classification_for_rate_setting.startsWith("B"),
      pricingUnit: r.pricing_unit,
      prices: [],
    };
    g.prices.push(Number(r.nadac_per_unit));
    groups.set(r.ndc_description, g);
  }
  return [...groups.values()]
    .map(({ prices, ...g }) => ({ ...g, unitCost: prices.sort((a, b) => a - b)[Math.floor(prices.length / 2)] }))
    .sort((a, b) => Number(a.isBrand) - Number(b.isBrand) || a.description.localeCompare(b.description, "en", { numeric: true }));
}

export const estimateCashPrice = (unitCost: number, quantity: number) => Math.round((unitCost * quantity + DISPENSING_FEE) * 100) / 100;

export async function lookupDrug(name: string, quantity = 30): Promise<DrugLookup | null> {
  // "rxnorm2:" — "not found" answers from before the multi-candidate fix are cached under "rxnorm:".
  const drug = await cached(`rxnorm2:${name.toLowerCase()}`, 24 * HOUR, () => normalize(name));
  if (!drug) return null;

  const { asOf, products } = await cached(`nadac:${drug.genericName}`, 6 * HOUR, async () => {
    const { datasetId, asOf } = await cached("nadac:latest", 6 * HOUR, nadacLatest);
    const rows = await Promise.all([drug.genericName, ...drug.brandNames.slice(0, 10)].map((p) => nadacRows(datasetId, asOf, p)));
    return { asOf, products: groupNadacRows(rows.flat()) };
  });

  return {
    ...drug,
    quantity,
    dispensingFee: DISPENSING_FEE,
    asOf,
    source: "NADAC",
    products: products.map((p) => {
      const estimatedCashPrice = estimateCashPrice(p.unitCost, quantity);
      // ponytail: assumes the quantity is a 30-day supply.
      return { ...p, estimatedCashPrice, isSpecialty: p.unitCost * quantity > SPECIALTY_MONTHLY_COST };
    }),
  };
}
