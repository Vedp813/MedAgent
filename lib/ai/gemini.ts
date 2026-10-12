import { GoogleGenAI } from "@google/genai";

// No "server-only" here: scripts/ingest.ts imports this too. Only server code may import it (it reads GEMINI_API_KEY).
export const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Measured 2026-10-11: Flash-Lite answers in ~1s with no "thinking"; Flash (3.8) thinks ~450 tokens (~8s) and
// often returns 503 "high demand". Summarising given passages doesn't need reasoning, so Lite goes first.
// Optional env overrides: swap models without a code change (IDs get retired often) and test the Groq fallback.
export const CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || "gemini-flash-lite-latest";
export const CHAT_FALLBACK_MODEL = process.env.GEMINI_CHAT_FALLBACK_MODEL || "gemini-flash-latest";
export const EMBED_MODEL = "gemini-embedding-001";
export const EMBED_DIMS = 768; // must match insurance_knowledge.embedding vector(768)

// The SDK default is 5 attempts with backoff up to 60s (a 31s answer in testing). A person is waiting:
// one retry, 15s per attempt, then the caller moves on to the next model.
export const FAST_HTTP = { timeout: 15_000, retryOptions: { attempts: 2 } };

export async function embed(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"): Promise<number[][]> {
  const res = await genai.models.embedContent({
    model: EMBED_MODEL,
    contents: texts,
    config: { outputDimensionality: EMBED_DIMS, taskType, httpOptions: FAST_HTTP },
  });
  const vectors = res.embeddings?.map((e) => e.values ?? []) ?? [];
  if (vectors.length !== texts.length || vectors.some((v) => v.length !== EMBED_DIMS)) throw new Error("Unexpected embedding response");
  return vectors;
}
