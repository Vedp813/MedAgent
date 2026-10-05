import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";

// PHI boundary: raw EOB text lives only inside this file. Callers get the structured fields, nothing else.
// No LLM here — fields are read with deterministic patterns, and the user confirms/edits them in the UI.

export const EOBFields = z.object({
  planName: z.string().trim().min(1).max(200).nullable(),
  deductibleTotal: z.number().nonnegative().nullable(),
  deductibleMet: z.number().nonnegative().nullable(),
  oopMax: z.number().nonnegative().nullable(),
  oopMet: z.number().nonnegative().nullable(),
  formularyTier: z.string().trim().min(1).max(50).nullable(),
  planYear: z.number().int().min(2000).max(2100).nullable(),
});
export type EOBFields = z.infer<typeof EOBFields>;

export async function extractEOB(pdfBytes: Uint8Array): Promise<EOBFields> {
  const pdf = await getDocumentProxy(pdfBytes);
  const { text } = await extractText(pdf, { mergePages: true });
  return parseEOBText(text);
}

const $ = String.raw`\$\s?([\d,]+(?:\.\d{1,2})?)`;
const IND = String.raw`(?:individual\s+)?(?:in[- ]network\s+)?`;
const n = (s: string | undefined) => (s === undefined ? null : Number(s.replace(/,/g, "")));
const add = (a: string, b: string) => Math.round((n(a)! + n(b)!) * 100) / 100;

type Pair = { total: number | null; met: number | null };

// Each rule recognises one insurer layout seen in public sample EOBs (see CLAUDE.md, Phase 2).
// First rule that matches wins. ponytail: pattern list, add a rule per new layout we meet.
const DEDUCTIBLE_RULES: [RegExp, (m: RegExpMatchArray) => Pair][] = [
  // BCBS sentence: "You have satisfied $517.61 of your $1,000.00 individual in network deductible"
  [new RegExp(`satisfied ${$} of your ${$} ${IND}deductible`, "i"), (m) => ({ met: n(m[1]), total: n(m[2]) })],
  // Table, limit then YTD: "Individual In-Network Deductible $1,500.00 $500.00" (or "... $1,500.00 Met")
  [new RegExp(`individual in[- ]network deductible ${$} (?:${$}|(met))`, "i"), (m) => ({ total: n(m[1]), met: m[3] ? n(m[1]) : n(m[2]) })],
  // Label after numbers, to-date then remaining: "$4,400.43$599.57INDIVIDUAL DEDUCTIBLE"
  [new RegExp(`${$}\\s*${$}\\s*individual deductible`, "i"), (m) => ({ met: n(m[1]), total: add(m[1], m[2]) })],
  // Progress bar: "$4,000 left to meet this deductible ... Applied To-Date: $500"
  [new RegExp(`${$} left to meet this deductible.*?applied to-date:? ${$}`, "i"), (m) => ({ met: n(m[2]), total: add(m[1], m[2]) })],
  // Medicare Part D (CMS model EOB): "$375 is the amount of your ... deductible" / "amount of your deductible ($545)"
  // + optional "you've paid $29.73 for your drugs in the deductible". Missing met is filled from YTD OOP below.
  [new RegExp(`(?:${$} is the amount of your [^.]{0,40}deductible|amount of your deductible \\(${$})(?:.*?you.ve paid ${$} for your drugs in the deductible)?`, "i"),
    (m) => ({ total: n(m[1] ?? m[2]), met: n(m[3]) })],
];

const OOP_RULES: [RegExp, (m: RegExpMatchArray) => Pair][] = [
  // BCBS sentence: "$517.61 has been applied to your $2,500.00 individual in network out-of-pocket limit"
  [new RegExp(`${$} has been applied to your ${$} ${IND}out[- ]of[- ]pocket`, "i"), (m) => ({ met: n(m[1]), total: n(m[2]) })],
  // Table: "Individual In-Network Out-of-Pocket $5,000.00 Met"
  [new RegExp(`individual in[- ]network out[- ]of[- ]pocket ${$} (?:${$}|(met))`, "i"), (m) => ({ total: n(m[1]), met: m[3] ? n(m[1]) : n(m[2]) })],
  // Label after numbers: "$7,350.00$0.00INDIVIDUAL OUT OF POCKET"
  [new RegExp(`${$}\\s*${$}\\s*individual out[- ]of[- ]pocket`, "i"), (m) => ({ met: n(m[1]), total: add(m[1], m[2]) })],
  // Progress bar: "$9,500 left to meet this limit Applied To-Date: $500 Applied To-Date: $500" (2nd is the limit's)
  [new RegExp(`${$} left to meet this limit.*?applied to-date:? \\$[\\d,.]+ applied to-date:? ${$}`, "i"), (m) => ({ met: n(m[2]), total: add(m[1], m[2]) })],
  // Medicare Part D: "until your year-to-date Out-of-Pocket Costs reach $2,000" + "year-to-date Out-of-Pocket Costs amount is $29.73"
  [new RegExp(`year-to-date out-of-pocket costs (?:amount is|were) ${$}`, "i"), (m) => ({ met: n(m[1]), total: null })],
];

function firstMatch(text: string, rules: typeof DEDUCTIBLE_RULES): Pair {
  for (const [re, pick] of rules) {
    const m = text.match(re);
    if (m) return pick(m);
  }
  return { total: null, met: null };
}

// ponytail: most frequent 20xx year in the document. Wrong if old claim dates outnumber current ones.
function planYear(text: string): number | null {
  const counts = new Map<string, number>();
  for (const [, y] of text.matchAll(/\b(20\d\d)\b/g)) counts.set(y, (counts.get(y) ?? 0) + 1);
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  return best ? Number(best[0]) : null;
}

// Only Medicare-style names like "Blue Medicare Essential Plus (HMO-POS)" are reliable; otherwise the user types it.
function planName(text: string): string | null {
  const names = text.matchAll(/\b([A-Z][A-Za-z]+(?: [A-Z][A-Za-z]+){1,6} \((?:HMO|PPO|PDP|EPO|PFFS|HMO-POS|HMO-SNP|PPO-SNP)\))/g);
  // Skip glossary definitions like "Preferred Provider Organization (PPO)".
  return [...names].map((m) => m[1]).find((name) => !/Organization \(/.test(name)) ?? null;
}

export function parseEOBText(raw: string): EOBFields {
  const text = raw
    .replace(/[‐-―]/g, "-") // unicode dashes → "-"
    .replace(/\s+/g, " ")
    .replace(/(\w)- (\w)/g, "$1-$2"); // re-join words split across lines: "year- to-date"

  const deductible = firstMatch(text, DEDUCTIBLE_RULES);
  const oop = firstMatch(text, OOP_RULES);
  const partDOopMax = text.match(new RegExp(`until your year-to-date out-of-pocket costs reach ${$}`, "i"));

  return EOBFields.parse({
    planName: planName(text),
    deductibleTotal: deductible.total,
    // Part D: everything paid while in the deductible stage counts toward it, so met = min(YTD OOP, deductible).
    deductibleMet: deductible.met ?? (deductible.total !== null && oop.met !== null ? Math.min(oop.met, deductible.total) : null),
    oopMax: oop.total ?? n(partDOopMax?.[1]),
    oopMet: oop.met,
    formularyTier: null, // EOBs list tier per drug, not per plan; captured at drug search time.
    planYear: planYear(text),
  });
}
