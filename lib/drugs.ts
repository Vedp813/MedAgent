import { z } from "zod";

// Shared by server and client code — nothing secret or server-only in here.

export const DrugName = z.string().trim().min(2).max(60).regex(/^[\p{L}\d .,'()/-]+$/u);

// "LIPITOR 20 MG TABLET" and "ATORVASTATIN 20 MG TABLET" → both "20 MG TABLET"
export const strengthOf = (description: string) => description.match(/\d.*$/)?.[0] ?? description;
