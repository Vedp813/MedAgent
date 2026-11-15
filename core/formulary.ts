import type { PlanType, Tier } from "./plan.ts";

// Reading a plan's drug list (formulary): the PDF every plan publishes, listing each drug with its tier number and
// requirement codes (PA = prior authorization, ST = step therapy, QL = quantity limit). Deterministic rules, no AI;
// the user picks the right row and can correct the tier, so a layout we read wrong is fixed by them, never guessed.

export type DrugListRow = { line: string; tierNumber: number; priorAuth: boolean; stepTherapy: boolean };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (s: string) => new RegExp(`(^|[^a-z])${esc(s.toLowerCase())}([^a-z]|$)`);

// A tier is "Tier 3", "T3" or a lone 1–6, never part of a strength ("5 MG", "2.5MG", "10%") or a count ("30").
const TIER_LABELED = /\b(?:tier\s*|t)([1-6])\b/i;
// Checked on real 2026 Part D lists (Florida Blue, Peoples Health): "pack 4 x 0.5 mg" and "Maximum of 1 tablet per
// day" must not read as tiers.
const UNIT = "mg|mcg|ml|g|gm|grams?|units?|iu|meq|hr|hours?|days?|tabs?|tablets?|caps?|capsules?|pens?|vials?|doses?|packs?|kits?|syringes?|patch(?:es)?|inhalers?|puffs?|per";
const TIER_LONE = new RegExp(`(?<![\\w.,/])([1-6])(?![\\w.,/%]|\\s*(?:[x×]\\s*\\d|(?:${UNIT})\\b))`, "i");
const DOT_LEADER = /(\.\s?){4,}/; // index pages: "Eliquis ........ 60"
const tierIn = (s: string) => s.match(TIER_LABELED) ?? s.match(TIER_LONE);

// Rows that name the drug. `include`: names to look for (the brand, or the generic). `exclude`: names that mean it's
// a different product (when looking for the generic, rows that also name a brand are the brand's rows).
// `strength` (e.g. "5 MG TABLET") puts rows with that strength first: one drug can have 7+ forms on a list.
export function findDrugRows(lines: string[], include: string[], exclude: string[] = [], strength?: string): DrugListRow[] {
  const inc = include.filter((n) => n.trim().length >= 3).map(word);
  const exc = exclude.filter((n) => n.trim().length >= 3).map(word);
  const rows: DrugListRow[] = [];
  const seen = new Set<string>();
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    const lower = line.toLowerCase();
    if (!line || DOT_LEADER.test(line) || !inc.some((r) => r.test(lower)) || exc.some((r) => r.test(lower)) || seen.has(lower)) continue;
    seen.add(lower);
    // The tier column comes after the drug name and strength, before the requirement codes. A line without a tier
    // is prose or a wrapped second line, not a row the user can pick.
    const at = Math.min(...inc.map((r) => lower.search(r)).filter((i) => i >= 0));
    const t = tierIn(line.slice(at));
    if (t) rows.push({ line, tierNumber: Number(t[1]), priorAuth: /\bPA\b/.test(line), stepTherapy: /\bST\b/.test(line) });
  }
  const s = strength?.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|ml|units?)\b/i);
  if (s) {
    const has = new RegExp(`(?<![\\d.])${esc(s[1])}\\s*${s[2]}`, "i"); // "5 mg" but not "2.5 mg"
    rows.sort((a, b) => Number(has.test(b.line)) - Number(has.test(a.line)));
  }
  return rows.slice(0, 20);
}

// "Tier 1 – Preferred Generic", "Tier 4: Non-Preferred Drug"… The legend at the front of the drug list says what
// each tier number means on this plan.
export function tierLegend(lines: string[]): Partial<Record<number, Tier>> {
  const legend: Partial<Record<number, Tier>> = {};
  for (const line of lines) {
    const m = line.match(/\btier\s*([1-6])\b\s*[-–—:=(]?\s*(.{3,60})/i);
    if (!m) continue;
    const n = Number(m[1]);
    const tier = tierOfPhrase(m[2]);
    if (tier && !(n in legend)) legend[n] = tier;
  }
  return legend;
}

function tierOfPhrase(s: string): Tier | null {
  const p = s.toLowerCase();
  if (p.includes("specialty")) return "specialty";
  if (/non[\s-]?preferred/.test(p)) return "nonPreferredBrand";
  if (p.includes("generic")) return "generic";
  if (/preferred (brand|drug)|\bbrand/.test(p)) return "preferredBrand";
  return null;
}

// The usual layouts when the drug list has no legend: Medicare Part D's standard 5 tiers, and the common
// 4-tier job/marketplace plan. The user confirms or changes the result.
// Tier 6, where a plan has one, is a low-cost "select" tier (often $0 generics or insulin).
const PART_D: Record<number, Tier> = { 1: "generic", 2: "generic", 3: "preferredBrand", 4: "nonPreferredBrand", 5: "specialty", 6: "generic" };
const COMMERCIAL: Record<number, Tier> = { 1: "generic", 2: "preferredBrand", 3: "nonPreferredBrand", 4: "specialty", 5: "specialty" };

export function tierFromNumber(n: number, legend: Partial<Record<number, Tier>>, planType: PlanType | null): Tier | null {
  return legend[n] ?? (planType === "medicare_d" ? PART_D : COMMERCIAL)[n] ?? null;
}
