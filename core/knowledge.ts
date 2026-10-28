import copayCards from "./knowledge/copay-cards.json" with { type: "json" };
import reasons from "./knowledge/reasons.json" with { type: "json" };
import scripts from "./knowledge/scripts.json" with { type: "json" };
import terms from "./knowledge/terms.json" with { type: "json" };
import verdicts from "./knowledge/verdicts.json" with { type: "json" };
import type { PlanType } from "./plan.ts";
import { InMemoryVectorStore, meanVector, type VectorStore } from "./vector.ts";

// The knowledge base: fixed, reviewable text. Every explanation the results page shows comes from here, filled with
// the user's numbers by fill() — no generated text.

export const REASON_IDS = [
  "DEDUCTIBLE_NOT_MET",
  "WRONG_NETWORK",
  "DAW_CODE",
  "PRIOR_AUTH",
  "STEP_THERAPY",
  "NO_COUPON",
  "SPECIALTY_RX",
  "ACCUMULATOR_ADJUSTER",
] as const;
export type ReasonId = (typeof REASON_IDS)[number];

export type AppliesWhen = { reasons?: ReasonId[]; planTypes?: PlanType[]; brand?: boolean };
type Base = { id: string; title: string; body: string; tags: string[]; applies_when?: AppliesWhen };
export type ReasonEntry = Base & { kind: "reason"; id: ReasonId; templates: Record<string, string>; script: string };
export type TermEntry = Base & { kind: "term" };
export type ScriptEntry = Base & { kind: "script" };
export type CopayCardEntry = Base & {
  kind: "copay_card";
  brands: string[];
  program: string;
  eligibility: "commercial";
  payAsLittleAs: number | null; // only from the manufacturer's own page; null when not verified
  supply: string | null;
  maxBenefit: number | null;
  maxBenefitNote: string | null;
  url: string;
  verified: boolean;
  verifiedOn: string | null;
};
export type Entry = ReasonEntry | TermEntry | ScriptEntry | CopayCardEntry;

export const REASONS = Object.fromEntries((reasons as unknown as ReasonEntry[]).map((r) => [r.id, r])) as Record<ReasonId, ReasonEntry>;
export const ENTRIES: Entry[] = [...(reasons as unknown as ReasonEntry[]), ...(terms as unknown as TermEntry[]), ...(scripts as unknown as ScriptEntry[]), ...(copayCards as unknown as CopayCardEntry[])];
export const VERDICTS = verdicts as Record<string, { headline: string; action: string }>;

// "{deductibleTotal} left" + { deductibleTotal: "$1,500.00" } → "$1,500.00 left". A missing value is a bug, not blank text.
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (vars[key] === undefined) throw new Error(`Template variable {${key}} missing`);
    return String(vars[key]);
  });
}

// What gets embedded for an entry (the build script and the tests use the same text).
export const embedText = (e: Entry) => `${e.title}. ${e.body}`;

// A manufacturer program for a brand drug, matched on the brand names RxNorm gave us or the product description.
export function copayCardFor(names: string[]): CopayCardEntry | null {
  const haystack = names.map((n) => n.toLowerCase());
  return (copayCards as unknown as CopayCardEntry[]).find((c) => c.brands.some((b) => haystack.some((h) => h.includes(b)))) ?? null;
}

// ---- vectors -------------------------------------------------------------------------------------------------

export type KnowledgeVectors = { modelId: string; revision: string; dims: number; builtAt: string; entries: { id: string; vector: number[] }[] };

const BY_ID = new Map(ENTRIES.map((e) => [e.id, e]));

export function createKnowledgeStore(vectors: KnowledgeVectors): VectorStore<Entry> & { vectorOf(id: string): number[] | undefined } {
  const records = vectors.entries.filter((v) => BY_ID.has(v.id)).map((v) => ({ id: v.id, vector: v.vector, metadata: BY_ID.get(v.id)! }));
  const store = new InMemoryVectorStore(records);
  const byId = new Map(vectors.entries.map((v) => [v.id, v.vector]));
  return { search: store.search.bind(store), vectorOf: (id) => byId.get(id) };
}

const applies = (e: Entry, ctx: { reasons: ReasonId[]; planType: PlanType | null; brand: boolean }) => {
  const w = e.applies_when;
  if (!w) return true;
  if (w.reasons && !w.reasons.some((r) => ctx.reasons.includes(r))) return false;
  if (w.planTypes && ctx.planType && !w.planTypes.includes(ctx.planType)) return false;
  if (w.brand !== undefined && w.brand !== ctx.brand) return false;
  return true;
};

// The explanations and scripts to show for a diagnosis: entries that apply (applies_when), ranked by similarity to
// "the situation" — the mean vector of the reasons that fired (Likely weighted 2×, Possible 1×).
export async function retrieveForDiagnosis(
  store: ReturnType<typeof createKnowledgeStore>,
  ctx: { likely: ReasonId[]; possible: ReasonId[]; planType: PlanType | null; brand: boolean },
  k = { terms: 3, scripts: 3 },
) {
  const fired = [...ctx.likely, ...ctx.possible];
  const vectors = fired.map((id) => store.vectorOf(id)).filter((v): v is number[] => !!v);
  if (!vectors.length) return { terms: [] as TermEntry[], scripts: [] as ScriptEntry[] };
  const query = meanVector(vectors, fired.map((id) => (ctx.likely.includes(id) ? 2 : 1)));
  const c = { reasons: fired, planType: ctx.planType, brand: ctx.brand };

  // Each fired reason (Likely first) contributes its single best-matching entry; then fill up by similarity to the
  // whole situation. Averaging alone let one reason crowd out another's core term (e.g. "Deductible").
  async function pick(kind: "term" | "script", limit: number) {
    const chosen = new Map<string, Entry>();
    for (const id of fired) {
      if (chosen.size >= limit) break;
      const v = store.vectorOf(id);
      if (!v) continue;
      const [best] = await store.search(v, { k: 1, filter: (e) => e.kind === kind && !chosen.has(e.id) && applies(e, c) && !!e.applies_when?.reasons?.includes(id) });
      if (best) chosen.set(best.id, best.metadata);
    }
    if (chosen.size < limit) {
      for (const m of await store.search(query, { k: limit, filter: (e) => e.kind === kind && !chosen.has(e.id) && applies(e, c) })) {
        if (chosen.size >= limit) break;
        chosen.set(m.id, m.metadata);
      }
    }
    return [...chosen.values()];
  }
  const [t, s] = await Promise.all([pick("term", k.terms), pick("script", k.scripts)]);
  return { terms: t as TermEntry[], scripts: s as ScriptEntry[] };
}
