import "server-only";
import type { FunctionDeclaration } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { DrugName } from "@/lib/drugs";
import { lookupDrug, type DrugLookup } from "@/lib/services/DrugPricingService";
import { findPharmacies, geocodeZip, type Pharmacy } from "@/lib/services/PharmacyService";
import { planForModel } from "@/core/plan";
import { getPlan } from "@/lib/plan/store";
import { checkPrice } from "@/lib/services/PriceCheck";
import { limitPharmacies, type Tier } from "@/lib/tiers";
import { retrieveContext } from "./rag";

// Tools the chat model may call. All are read-only and run as the signed-in user (RLS applies).
// Each tool's Zod schema is both its declaration to Gemini and the validation of what Gemini sends back.

export type Source = { n: number; title: string; url: string };
// Cards: the full tool result, shown in the chat as the price list / map — the model only gets a summary.
export type Card =
  | { kind: "prices"; lookup: DrugLookup }
  | { kind: "pharmacies"; result: { origin: { lat: number; lng: number }; radiusKm: number; pharmacies: Pharmacy[] } };
export type ToolContext = { supabase: SupabaseClient; sources: Source[]; cards: Card[]; tier: Tier };

type Tool<S extends z.ZodObject> = {
  description: string;
  schema: S;
  label: string; // shown in the UI while the tool runs
  run: (args: z.infer<S>, ctx: ToolContext) => Promise<unknown>;
};
const tool = <S extends z.ZodObject>(t: Tool<S>) => t;

const Money = z.number().min(0).max(100_000);
// Required, no default: a guessed 30 is badly wrong for insulin (priced per mL) or a 90-day fill — the model must ask.
const Quantity = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("How much the prescription is for, in the drug's pricing unit (tablets/capsules, mL, or grams). Only from the user — never guess.");
const UNITS: Record<string, string> = { EA: "tablets/capsules/units", ML: "mL", GM: "grams" };

export const TOOLS = {
  search_insurance_knowledge: tool({
    description: "Search official CMS and Medicare documents to explain insurance terms and rules (deductible, coinsurance, formulary tiers, prior authorization, step therapy, appeals...).",
    schema: z.object({ query: z.string().min(3).max(300).describe("The question or term to look up") }),
    label: "Searching insurance documents",
    async run({ query }, ctx) {
      const passages = await retrieveContext(query);
      if (!passages.length) return { found: false };
      return {
        passages: passages.map((p) => {
          const n = ctx.sources.length + 1; // numbered across the whole answer, for [n] citations
          ctx.sources.push({ n, title: p.title, url: p.url });
          return { n, source: p.title, text: p.content };
        }),
      };
    },
  }),

  lookup_drug_price: tool({
    description:
      "Look up a prescription drug: generic name, brand names, and estimated cash prices for each strength. Accepts brand or generic names. The user also sees the full price list.",
    schema: z.object({ drug_name: DrugName, quantity: Quantity }),
    label: "Checking drug prices",
    async run({ drug_name, quantity }, ctx) {
      const lookup = await lookupDrug(drug_name, quantity);
      if (!lookup) return { found: false };
      ctx.cards.push({ kind: "prices", lookup });
      return {
        genericName: lookup.genericName,
        brandNames: lookup.brandNames,
        quantity,
        priceDataWeek: lookup.asOf,
        note: "estimatedCashPrice = government pharmacy acquisition cost (NADAC) + a typical dispensing fee. An estimate, not a quote.",
        products: lookup.products.slice(0, 15).map((p) => ({
          description: p.description,
          brand: p.isBrand,
          quantityUnit: UNITS[p.pricingUnit] ?? p.pricingUnit.toLowerCase(),
          estimatedCashPrice: p.estimatedCashPrice,
          specialty: p.isSpecialty,
        })),
      };
    },
  }),

  check_my_price: tool({
    description:
      "Explain why the user paid what they paid for a prescription, using a deterministic rules engine plus the user's saved plan (deductible, out-of-pocket). Needs the exact product description from lookup_drug_price and the price they were charged.",
    schema: z.object({
      drug_name: DrugName,
      product_description: z.string().min(2).max(120).describe('Exact product from lookup_drug_price, e.g. "LIPITOR 20 MG TABLET"'),
      quoted_price: Money.describe("What the pharmacy charged, in USD"),
      copay: Money.optional().describe("Flat copay printed on the insurance card, if the user knows it"),
      quantity: Quantity,
      pharmacy: z.string().max(60).optional().describe('Pharmacy where it was filled, e.g. "CVS", only if the user said'),
    }),
    label: "Checking your price",
    async run({ drug_name, product_description, quoted_price, copay, quantity, pharmacy }, ctx) {
      const lookup = await lookupDrug(drug_name, quantity);
      if (!lookup) return { found: false };
      const product = lookup.products.find((p) => p.description.toLowerCase() === product_description.toLowerCase());
      if (!product) return { error: "Unknown product. Ask the user which one is on their label.", options: lookup.products.map((p) => p.description) };

      const saved = ctx.tier === "plus" ? await getPlan() : null; // deductible engine = Plus
      await ctx.supabase.from("audit_log").insert({ action: "DRUG_SEARCH" });
      const { d } = checkPrice(lookup, product, saved, { quoted: quoted_price, copay, pharmacy });
      // The engine's one verdict + the reasons: the model explains these, it never adds its own.
      return {
        planOnFile: saved !== null,
        ...(ctx.tier === "free" && { note: "Free plan: the user's deductible was not used. MedAgent Plus uses their plan's deductible." }),
        copayKnown: copay !== undefined,
        verdict: { headline: d.verdict.headline, shouldPay: d.verdict.shouldPay, savings: d.verdict.savings, action: d.verdict.action, link: d.verdict.link },
        reasons: d.reasons.filter((r) => r.status !== "Ruled out").map((r) => ({ title: r.title, status: r.status, explanation: r.text })), // "Possible" = worth checking
        ruledOut: d.reasons.filter((r) => r.status === "Ruled out").map((r) => r.title),
      };
    },
  }),

  get_my_plan: tool({
    description: "Get the user's saved insurance plan: plan type and name, deductible and amount met, out-of-pocket max and amount met, copays/coinsurance by tier, preferred pharmacy.",
    schema: z.object({}),
    label: "Reading your plan details",
    async run(_args, ctx) {
      if (ctx.tier !== "plus") return { onFile: false, plusRequired: true, hint: "Saved plan details are part of MedAgent Plus (Your plan, in the account menu)." };
      const plan = await getPlan();
      if (!plan) return { onFile: false, hint: "The user can add their plan on the Your plan page (scan their card or EOB, or type it in)." };
      return { onFile: true, ...planForModel(plan) }; // no member, group or Rx IDs ever reach the model
    },
  }),

  find_pharmacies: tool({
    description: "Find pharmacies near a US ZIP code, nearest first. The user also sees them on a map with directions.",
    schema: z.object({ zip: z.string().regex(/^\d{5}$/).describe("5-digit US ZIP code") }),
    label: "Finding pharmacies",
    async run({ zip }, ctx) {
      const origin = await geocodeZip(zip);
      if (!origin) return { found: false };
      const pharmacies = await findPharmacies(origin, 5);
      ctx.cards.push({ kind: "pharmacies", result: { origin, radiusKm: 5, pharmacies: limitPharmacies(pharmacies, ctx.tier) } });
      return {
        note: "From OpenStreetMap. In-network status and per-pharmacy prices are not known.",
        ...(ctx.tier === "free" && { note: "Free plan shows the 3 nearest pharmacies. Network status and prices are not known." }),
        pharmacies: limitPharmacies(pharmacies, ctx.tier).slice(0, 5).map((p) => ({
          name: p.name,
          miles: Math.round(p.distanceKm * 0.621371 * 10) / 10,
          address: p.address,
          hours: p.openingHours,
        })),
      };
    },
  }),
};

export type ToolName = keyof typeof TOOLS;

export const declarations: FunctionDeclaration[] = Object.entries(TOOLS).map(([name, t]) => {
  const parametersJsonSchema = z.toJSONSchema(t.schema, { io: "input" });
  delete parametersJsonSchema.$schema; // Gemini only wants the schema itself
  return { name, description: t.description, parametersJsonSchema };
});

// Validate the model's arguments, then run. Errors go back to the model as data, never thrown at the user.
export async function runTool(name: string, args: unknown, ctx: ToolContext): Promise<Record<string, unknown>> {
  const t = TOOLS[name as ToolName] as Tool<z.ZodObject> | undefined;
  if (!t) return { error: `Unknown tool ${name}` };
  const parsed = t.schema.safeParse(args ?? {});
  if (!parsed.success) return { error: "Invalid arguments", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  try {
    return { result: await t.run(parsed.data, ctx) };
  } catch (e) {
    console.error(`tool ${name} failed`, e);
    return { error: "This service is unavailable right now." };
  }
}
