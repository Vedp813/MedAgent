import { z } from "zod";
import { DrugName } from "@/lib/drugs";

const Money = z.coerce.number().min(0).max(100_000);

// The price check a user submits from the home page (GET form → /results?...).
export const CheckParams = z.object({
  drug: DrugName,
  qty: z.coerce.number().int().min(1).max(1000).default(30),
  quoted: Money, // what the pharmacy charged
  copay: Money.optional(), // copay printed on the insurance card
  zip: z.string().regex(/^\d{5}$/).optional(),
  pharmacy: z.string().trim().max(60).optional(), // where it was filled, matched to the plan's preferred chain

  product: z.string().max(120).optional(), // exact NADAC description once the user picks a strength
});
export type CheckParams = z.infer<typeof CheckParams>;

// Empty form fields arrive as "" — treat them as missing.
export function parseCheck(searchParams: Record<string, string | string[] | undefined>) {
  const present = Object.entries(searchParams).filter((e): e is [string, string] => typeof e[1] === "string" && e[1].trim() !== "");
  return CheckParams.safeParse(Object.fromEntries(present));
}

export function checkHref(path: "/" | "/results", params: Partial<CheckParams>) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  return `${path}?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}`;
}
