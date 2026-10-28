import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";
import { parseEobText } from "@/core/eobRules";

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

export function parseEOBText(raw: string): EOBFields {
  return EOBFields.parse({ ...parseEobText(raw), formularyTier: null }); // EOBs list tier per drug, not per plan
}
