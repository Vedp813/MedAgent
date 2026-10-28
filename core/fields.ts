import type { Embedder, OcrLine } from "./adapters.ts";
import { CHAINS, emptyPlan, type EobStatement, type Plan, type PlanType, type Tier, type TierCost } from "./plan.ts";
import { parseEobText } from "./eobRules.ts";
import { cosine } from "./vector.ts";

// OCR text → plan fields, each with a confidence. Works from line text + OCR confidence only (any OCR engine).
// Numbers are never guessed: a value must be printed in the text and parse cleanly, and low-confidence fields are
// left blank for the user to fill in.

export type FieldKey =
  | "planName"
  | "memberId"
  | "groupNumber"
  | "rxBin"
  | "rxPcn"
  | "rxGroup"
  | "deductibleTotal"
  | "deductibleMet"
  | "oopMax"
  | "oopMet"
  | `tier.${Tier}`
  | "preferredPharmacy"
  | "planType";

export type FieldValue = string | number | TierCost | PlanType;
export type FieldMatch = { value: FieldValue | null; confidence: number; source: string | null }; // source = the OCR text it came from

type ValueKind = "money" | "cost" | "bin" | "id" | "text";
type FieldDef = { key: FieldKey; kind: ValueKind; synonyms: string[]; label?: RegExp };

// Labeled synonym sets. Embedding similarity to these + regex label hints decide which line is which field.
export const FIELD_DEFS: FieldDef[] = [
  { key: "memberId", kind: "id", synonyms: ["member ID", "subscriber ID", "identification number", "member number", "ID number"], label: /\b(member|subscriber|identification)\b|^id$/i },
  { key: "groupNumber", kind: "id", synonyms: ["group number", "group", "group ID", "employer group"], label: /^(?!.*\brx).*\bgr(ou)?p\b/i },
  { key: "rxBin", kind: "bin", synonyms: ["RxBIN", "BIN", "Rx BIN number"], label: /\b(rx\s*)?bin$|\brxbin\b/i },
  { key: "rxPcn", kind: "id", synonyms: ["RxPCN", "PCN", "processor control number"], label: /\b(rx\s*)?pcn$|\brxpcn\b/i },
  { key: "rxGroup", kind: "id", synonyms: ["RxGrp", "Rx group", "RxGroup"], label: /\brx\s*gr(ou)?p\b|\brxgroup\b/i },
  { key: "deductibleTotal", kind: "money", synonyms: ["deductible", "annual deductible", "in-network deductible", "plan deductible", "individual deductible"], label: /deductible/i },
  { key: "deductibleMet", kind: "money", synonyms: ["deductible met", "amount applied to deductible", "deductible paid to date", "deductible satisfied", "paid toward your deductible"], label: /deductible/i },
  { key: "oopMax", kind: "money", synonyms: ["out-of-pocket maximum", "out of pocket limit", "OOP max", "maximum out of pocket"], label: /out[- ]of[- ]pocket|\boop\b/i },
  { key: "oopMet", kind: "money", synonyms: ["out-of-pocket met", "out of pocket paid to date", "applied to out-of-pocket maximum", "year-to-date out-of-pocket costs"], label: /out[- ]of[- ]pocket|\boop\b/i },
  { key: "tier.generic", kind: "cost", synonyms: ["generic copay", "tier 1 generic", "generic drugs", "Rx generic"], label: /generic|tier\s*1\b/i },
  { key: "tier.preferredBrand", kind: "cost", synonyms: ["preferred brand copay", "tier 2 preferred brand", "brand drugs", "preferred brand-name"], label: /(?<!non[- ])preferred\s*brand|tier\s*2\b/i },
  { key: "tier.nonPreferredBrand", kind: "cost", synonyms: ["non-preferred brand copay", "tier 3 non-preferred", "non-preferred drugs"], label: /non[- ]?preferred|tier\s*3\b/i },
  { key: "tier.specialty", kind: "cost", synonyms: ["specialty drug copay", "specialty tier", "tier 5 specialty"], label: /specialty|tier\s*[45]\b/i },
];

// Accept a field when its confidence reaches this; below it the field is left blank. Calibrated on the fixtures.
export const MIN_CONFIDENCE = 0.6;
const STRICT_LABEL = new Set<FieldKey>(["rxBin", "rxPcn", "rxGroup", "groupNumber", "memberId"]);

// Words that make up identifier labels on cards ("Member ID", "RxBIN", "Group #", "Identification number").
const LABEL_WORD = /^(member|subscriber|identification|id|number|no\.?|group|grp|rx|rxbin|rxpcn|rxgrp|rxgroup|bin|pcn|payer|issuer)$/i;

const MONEY = /\$\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?|\d+(?:\.\d{2})?)/g;
const PERCENT = /(\d{1,3})\s?%/;
const parseMoney = (s: string) => Number(s.replace(/[$,\s]/g, ""));

type Candidate = { label: string; value: FieldValue; kind: ValueKind; line: OcrLine; text: string };

// One line can hold several labeled values: "Deductible $1,500.00 Met $320.00" → ("Deductible", 1500), ("Deductible met", 320).
// "Rx BIN 610014  PCN 9999" → two id candidates.
export function candidates(lines: OcrLine[]): Candidate[] {
  const out: Candidate[] = [];
  for (const line of lines) {
    const text = line.text.replace(/\s+/g, " ").trim();
    if (!text) continue;

    // Money: split the line at each amount; the label is the text since the previous amount.
    const money = [...text.matchAll(MONEY)];
    let start = 0;
    let head = "";
    money.forEach((m, i) => {
      let label = text.slice(start, m.index).replace(/[:|•·]+/g, " ").trim();
      // One amount on the line: the label is everything else ("You've paid $412.55 toward your deductible").
      if (money.length === 1) label = `${label} ${text.slice(m.index! + m[0].length)}`.replace(/[:|•·]+/g, " ").replace(/\s+/g, " ").trim();
      if (i === 0) head = label;
      // "Met $320" after "Deductible $1,500" → "Deductible met"
      if (i > 0 && head && label.split(" ").length <= 3 && !/deductible|pocket|oop|tier|generic|brand|specialty/i.test(label)) label = `${head} ${label}`;
      start = m.index! + m[0].length;
      if (label) out.push({ label, value: parseMoney(m[1]), kind: "money", line, text });
    });

    // Tier costs: "Generic $10" / "Specialty 20%" / "Rx $10/$35/$70" (generic / preferred brand / non-preferred).
    const slash = text.match(/\$(\d+)\s*\/\s*\$(\d+)(?:\s*\/\s*\$(\d+))?/);
    if (slash && /\b(rx|tier|generic|brand|drug)/i.test(text)) {
      const names = ["Generic copay", "Preferred brand copay", "Non-preferred brand copay"];
      slash.slice(1).forEach((v, i) => v && out.push({ label: names[i], value: { kind: "copay", amount: Number(v) }, kind: "cost", line: { ...line, confidence: line.confidence * 0.9 }, text }));
    } else {
      for (const m of money) {
        const label = text.slice(0, m.index).replace(/[:|]+/g, " ").trim().split(/\$\S+/).pop()!.trim();
        if (label) out.push({ label, value: { kind: "copay", amount: parseMoney(m[1]) }, kind: "cost", line, text });
      }
      const pct = text.match(PERCENT);
      if (pct) out.push({ label: text.slice(0, pct.index).replace(/[:|]+/g, " ").trim(), value: { kind: "coinsurance", amount: Number(pct[1]) }, kind: "cost", line, text });
    }

    // Identifiers: a run of label words ("Member ID:", "RX BIN", "Group #") followed by a value token.
    const tokens = text.split(/\s+/);
    let label: string[] = [];
    for (const tok of tokens) {
      const word = tok.replace(/[:#]+$/, "");
      if (LABEL_WORD.test(word) || tok === "#") {
        label.push(word);
        continue;
      }
      const value = word.replace(/[.,;]+$/, "");
      if (label.length && /^[A-Z0-9][A-Za-z0-9-]{1,24}$/.test(value) && (/\d/.test(value) || /^[A-Z]{2,}$/.test(value))) {
        const l = label.join(" ");
        if (!/payer|issuer/i.test(l)) {
          if (/^\d{6}$/.test(value)) out.push({ label: l, value, kind: "bin", line, text });
          out.push({ label: l, value, kind: "id", line, text });
        }
      }
      label = [];
    }

    // Free text (plan name).
    out.push({ label: text, value: text, kind: "text", line, text });
  }
  return out;
}

// docType: our guess of what was scanned (the user can switch it). `eob` = the same numbers as an EOB statement.
export type DocType = "card" | "eob";
export type Extraction = { fields: Partial<Record<FieldKey, FieldMatch>>; plan: Plan; docType: DocType; eob: EobStatement };

export async function extractPlanFields(lines: OcrLine[], embedder: Embedder, readingOrder?: string): Promise<Extraction> {
  const cands = candidates(lines);
  const labelTexts = [...new Set(cands.filter((c) => c.kind !== "text").map((c) => c.label.toLowerCase()))];
  const synonymTexts = FIELD_DEFS.flatMap((d) => d.synonyms.map((s) => s.toLowerCase()));
  const vectors = labelTexts.length ? await embedder.embed([...labelTexts, ...synonymTexts]) : [];
  const labelVec = new Map(labelTexts.map((t, i) => [t, vectors[i]]));
  const synVec = new Map(synonymTexts.map((t, i) => [t, vectors[labelTexts.length + i]]));

  // Score every (field, candidate) pair: semantic similarity of the label to the field's synonyms, plus a boost
  // when a known label pattern matches, scaled by how sure the OCR was about the line.
  type Scored = { def: FieldDef; cand: Candidate; score: number };
  const scored: Scored[] = [];
  for (const def of FIELD_DEFS) {
    for (const cand of cands) {
      if (cand.kind === "text" || (cand.kind !== def.kind && !(def.kind === "id" && cand.kind === "bin"))) continue;
      const v = labelVec.get(cand.label.toLowerCase());
      if (!v) continue;
      const sim = Math.max(...def.synonyms.map((s) => cosine(v, synVec.get(s.toLowerCase())!)));
      const labelHit = def.label?.test(cand.label) ? 0.2 : 0;
      if (STRICT_LABEL.has(def.key) && !labelHit) continue; // "RxBIN" and "RxPCN" embed too close to tell apart
      const score = Math.min(1, sim + labelHit) * (0.6 + 0.4 * cand.line.confidence);
      scored.push({ def, cand, score });
    }
  }

  // Deductible total vs met (and OOP max vs met) share labels; "met / applied / paid / satisfied / to date / remaining"
  // words decide which. A "remaining" amount is never a total or a met amount.
  const MET = /\b(met|applied|paid|satisfied|to date|ytd|year-to-date|accumulated|used)\b/i;
  const REMAINING = /\b(remaining|left|balance)\b/i;
  const adjusted = scored
    .map((s) => {
      const isMetField = s.def.key === "deductibleMet" || s.def.key === "oopMet";
      const isTotalField = s.def.key === "deductibleTotal" || s.def.key === "oopMax";
      if (REMAINING.test(s.cand.label)) return { ...s, score: 0 };
      // EOB summaries list individual and family, in- and out-of-network. The engine needs individual in-network.
      if (/\bfamily\b|out[- ]of[- ]network|non[- ]network/i.test(s.cand.label)) s = { ...s, score: s.score * 0.5 };
      if (isTotalField && MET.test(s.cand.label)) return { ...s, score: s.score * 0.4 };
      if (isMetField && !MET.test(s.cand.label)) return { ...s, score: s.score * 0.4 };
      return s;
    })
    .sort((a, b) => b.score - a.score);

  // Greedy assignment: best pairs first; each field and each (line, value) used once.
  const fields: Partial<Record<FieldKey, FieldMatch>> = {};
  const usedValues = new Set<string>();
  const bestRejected = new Map<FieldKey, number>();
  for (const s of adjusted) {
    if (fields[s.def.key]) continue;
    const valueKey = `${s.cand.text}|${JSON.stringify(s.cand.value)}|${s.cand.kind === "cost" ? "money" : s.cand.kind}`;
    if (usedValues.has(valueKey)) continue;
    if (s.score >= MIN_CONFIDENCE && valid(s.def.key, s.cand.value)) {
      fields[s.def.key] = { value: s.cand.value, confidence: round2(s.score), source: s.cand.text };
      usedValues.add(valueKey);
    } else bestRejected.set(s.def.key, Math.max(bestRejected.get(s.def.key) ?? 0, round2(s.score)));
  }
  // Fields with no candidate at all: blank, confidence 0.
  for (const def of FIELD_DEFS) fields[def.key] ??= { value: null, confidence: bestRejected.get(def.key) ?? 0, source: null };

  // Plan type, plan name and preferred pharmacy come from keywords, not label/value pairs.
  const all = lines.map((l) => l.text).join("\n");
  const meanConf = lines.length ? lines.reduce((s, l) => s + l.confidence, 0) / lines.length : 0;
  // Known EOB layouts (exact patterns) beat similarity guesses: "satisfied $A of your $B deductible", Limit/YTD tables…
  const rules = parseEobText(readingOrder ?? all);
  for (const key of ["deductibleTotal", "deductibleMet", "oopMax", "oopMet"] as const) {
    if (rules[key] !== null) fields[key] = { value: rules[key], confidence: round2(Math.max(MIN_CONFIDENCE, meanConf)), source: "EOB summary" };
  }
  fields.planType = planTypeOf(all, fields, meanConf);
  fields.preferredPharmacy = preferredPharmacyOf(lines);
  fields.planName = planNameOf(lines);

  const plan = toPlan(fields);
  return {
    fields,
    plan,
    docType: docTypeOf(all, fields),
    eob: { statementDate: statementDateOf(lines), planName: plan.planName, deductibleTotal: plan.deductibleTotal, deductibleMet: plan.deductibleMet, oopMax: plan.oopMax, oopMet: plan.oopMet },
  };
}

// An EOB says so ("Explanation of Benefits", "This is not a bill") or reports amounts used to date.
export function docTypeOf(all: string, fields: Partial<Record<FieldKey, FieldMatch>>): DocType {
  if (/explanation of benefits|\beob\b|this is not a bill|claim (number|summary)/i.test(all)) return "eob";
  if (fields.deductibleMet?.value != null || fields.oopMet?.value != null) return "eob";
  return "card";
}

// "Statement date 09/30/2026" / "Date: 2026-09-30" → "2026-09-30". Only a labeled date; never a service date guess.
export function statementDateOf(lines: OcrLine[]): string | null {
  for (const l of lines) {
    if (!/statement|date (prepared|issued)|as of|(^|\s)date:/i.test(l.text)) continue;
    const us = l.text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
    if (us) return `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
    const iso = l.text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (iso) return iso[0];
  }
  return null;
}

function valid(key: FieldKey, value: FieldValue): boolean {
  if (key === "rxBin") return typeof value === "string" && /^\d{6}$/.test(value);
  if (key.startsWith("tier.")) return typeof value === "object" && value.amount > 0 && (value.kind === "copay" ? value.amount < 10_000 : value.amount <= 100);
  if (key === "deductibleTotal" || key === "oopMax") return typeof value === "number" && value > 0 && value < 100_000;
  if (key === "deductibleMet" || key === "oopMet") return typeof value === "number" && value >= 0 && value < 100_000;
  if (typeof value !== "string") return false;
  // Member and group IDs always contain digits ("JANE" from "Member: JANE Q SAMPLE" is a name, not an ID);
  // PCN and Rx group codes can be short letter codes ("A4", "ADV").
  if (key === "memberId" || key === "groupNumber") return value.length >= 4 && /\d/.test(value);
  return value.length >= 2;
}

function planTypeOf(all: string, fields: Partial<Record<FieldKey, FieldMatch>>, meanConf: number): FieldMatch {
  const pick = (value: PlanType, confidence: number, source: string): FieldMatch =>
    confidence * (0.6 + 0.4 * meanConf) >= MIN_CONFIDENCE ? { value, confidence: round2(confidence * (0.6 + 0.4 * meanConf)), source } : { value: null, confidence: round2(confidence), source: null };
  if (/\bmedicaid\b|medi-cal|\bchip\b/i.test(all)) return pick("medicaid", 0.95, "Medicaid");
  if (/\bmedicare\b/i.test(all) && /\bpart d\b|\bpdp\b|\bprescription drug plan\b|\bmapd\b|\(hmo|\(ppo/i.test(all)) return pick("medicare_d", 0.95, "Medicare Part D");
  // Rx identifiers or PPO/HMO/EPO without Medicare → most likely a job or marketplace plan, but less certain.
  if (fields.rxBin?.value || /\b(ppo|hmo|epo|pos|hdhp)\b/i.test(all)) return pick("commercial", 0.75, "Commercial plan markers");
  return { value: null, confidence: 0, source: null };
}

function preferredPharmacyOf(lines: OcrLine[]): FieldMatch {
  for (const l of lines) {
    if (!/preferred\s+(retail\s+)?pharmac/i.test(l.text) || /caremark|express scripts|optum/i.test(l.text)) continue;
    const chain = CHAINS.find((c) => l.text.toLowerCase().includes(c.toLowerCase()));
    if (chain) {
      const confidence = round2(0.9 * (0.6 + 0.4 * l.confidence));
      return confidence >= MIN_CONFIDENCE ? { value: chain, confidence, source: l.text } : { value: null, confidence, source: null };
    }
  }
  return { value: null, confidence: 0, source: null };
}

// The line that names the plan: has a plan word, few digits, not a label/value line.
function planNameOf(lines: OcrLine[]): FieldMatch {
  const PLAN_WORDS = /\b(plan|ppo|hmo|epo|pos|pdp|choice|select|advantage|open access|blue|value rx|plus|gold|silver|bronze)\b/i;
  const best = lines
    .map((l) => ({ l, t: l.text.trim().replace(/^plan( name)?\s*:\s*/i, "") }))
    .filter(({ t }) => PLAN_WORDS.test(t) && t.length >= 6 && t.length <= 70 && (t.match(/\d/g)?.length ?? 0) <= 2 && !/[:$%]/.test(t) && !/\b(id|group|bin|pcn|member|copay|deductible|pharmac)/i.test(t))
    .sort((a, b) => b.l.confidence - a.l.confidence)[0];
  if (!best) return { value: null, confidence: 0, source: null };
  const confidence = round2(0.75 * (0.6 + 0.4 * best.l.confidence));
  return confidence >= MIN_CONFIDENCE ? { value: best.t, confidence, source: best.t } : { value: null, confidence, source: null };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function toPlan(f: Partial<Record<FieldKey, FieldMatch>>): Plan {
  const v = <T>(k: FieldKey) => (f[k]?.value ?? null) as T | null;
  const p = emptyPlan("scan");
  return {
    ...p,
    planType: v<PlanType>("planType"),
    planName: v<string>("planName"),
    memberId: v<string>("memberId"),
    groupNumber: v<string>("groupNumber"),
    rxBin: v<string>("rxBin"),
    rxPcn: v<string>("rxPcn"),
    rxGroup: v<string>("rxGroup"),
    deductibleTotal: v<number>("deductibleTotal"),
    deductibleMet: v<number>("deductibleMet"),
    oopMax: v<number>("oopMax"),
    oopMet: v<number>("oopMet"),
    tiers: {
      generic: v<TierCost>("tier.generic"),
      preferredBrand: v<TierCost>("tier.preferredBrand"),
      nonPreferredBrand: v<TierCost>("tier.nonPreferredBrand"),
      specialty: v<TierCost>("tier.specialty"),
    },
    preferredPharmacy: v<string>("preferredPharmacy"),
  };
}

// For tests and the web/RN adapters: turn plain text into OcrLines (one per line, given confidence).
export const linesFromText = (text: string, confidence = 0.95): OcrLine[] =>
  text.split("\n").map((t, i) => ({ text: t, confidence, bbox: { x0: 0, y0: i * 20, x1: 100, y1: i * 20 + 18 } }));
