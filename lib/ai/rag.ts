import "server-only";
import { admin, cached } from "@/lib/supabase/admin";
import { CHAT_FALLBACK_MODEL, CHAT_MODEL, embed, FAST_HTTP, genai } from "./gemini";
import { GROQ_MODEL, groq } from "./groq";

// General insurance knowledge only (CMS / Medicare documents). Never send EOB data or anything personal here —
// the diagnosis comes from DiagnosisEngine, not from this.

export type Passage = { content: string; title: string; url: string; similarity: number };
export type Answer = { answer: string; sources: { n: number; title: string; url: string }[] };

// Below this cosine similarity a passage is treated as unrelated (calibrated on test questions, see CLAUDE.md).
const MIN_SIMILARITY = 0.6;
const NOT_FOUND = "I couldn't find that in the insurance reference documents I have. Try asking about a term like deductible, copay, formulary tier, prior authorization or step therapy.";

const SYSTEM = `You explain US health insurance and prescription drug coverage in plain English for patients.
Answer ONLY from the numbered passages provided. End every sentence with the passage number(s) it came from, like [1] or [1, 2].
If the passages don't answer the question, say you don't know — never guess or use outside knowledge.
Keep it under 120 words. Plain text only: no markdown, no headings, no bullet symbols.
This is general information, not advice about the person's specific plan.`;

export async function retrieveContext(query: string, k = 5): Promise<Passage[]> {
  const [vector] = await embed([query], "RETRIEVAL_QUERY");
  const { data, error } = await admin().rpc("match_knowledge", { query_embedding: JSON.stringify(vector), match_count: k });
  if (error) throw error;
  return (data as { content: string; metadata: { title: string; url: string }; similarity: number }[])
    .filter((r) => r.similarity >= MIN_SIMILARITY)
    .map((r) => ({ content: r.content, title: r.metadata.title, url: r.metadata.url, similarity: r.similarity }));
}

// Gemini Flash-Lite → Gemini Flash → Groq (if GROQ_API_KEY is set). Free tiers hit 503/429 at busy times.
// skipGemini: the chat just saw both Gemini models fail — asking them again only adds ~20s before Groq.
async function complete(system: string, user: string, skipGemini = false): Promise<string> {
  let lastError: unknown = new Error("Gemini skipped and GROQ_API_KEY not set");
  for (const model of skipGemini ? [] : [CHAT_MODEL, CHAT_FALLBACK_MODEL]) {
    try {
      const res = await genai.models.generateContent({ model, contents: user, config: { systemInstruction: system, temperature: 0.2, httpOptions: FAST_HTTP } });
      if (res.text?.trim()) return res.text.trim();
      lastError = new Error(`Empty response from ${model}`);
    } catch (e) {
      lastError = e;
    }
  }
  const fallback = groq();
  if (!fallback) throw lastError;
  const res = await fallback.chat.completions.create({
    model: GROQ_MODEL,
    temperature: 0.2,
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
  });
  const text = res.choices[0]?.message?.content?.trim();
  if (!text) throw lastError;
  return text;
}

// "[1]", "[1, 2]" and "[1][3]" all count as citations.
export const citedNumbers = (answer: string) =>
  new Set([...answer.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)].flatMap((m) => m[1].split(",").map(Number)));

// Same question (ignoring case, spacing, trailing "?") → cached answer for 7 days. Saves the free Gemini quota,
// which has short per-minute limits (429 seen in testing). Failures throw and are never cached.
// Bump PROMPT_VERSION whenever SYSTEM or the retrieval changes, so cached answers from the old prompt are not reused.
const PROMPT_VERSION = 2;
export const questionKey = (q: string) => `qa:v${PROMPT_VERSION}:${q.toLowerCase().replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").trim()}`;

export function answerQuestion(question: string, opts: { skipGemini?: boolean } = {}): Promise<Answer> {
  return cached(questionKey(question), 7 * 86_400_000, () => answerFresh(question, opts.skipGemini));
}

async function answerFresh(question: string, skipGemini?: boolean): Promise<Answer> {
  const passages = await retrieveContext(question);
  if (!passages.length) return { answer: NOT_FOUND, sources: [] };

  const context = passages.map((p, i) => `[${i + 1}] (${p.title})\n${p.content}`).join("\n\n");
  const answer = await complete(SYSTEM, `Passages:\n${context}\n\nQuestion: ${question}`, skipGemini);

  // List the sources the answer cites. If the model cited nothing, still show which documents it was given
  // (one entry per document) — an answer is never shown without its sources.
  const cited = citedNumbers(answer);
  const all = passages.map((p, i) => ({ n: i + 1, title: p.title, url: p.url }));
  const sources = cited.size ? all.filter((s) => cited.has(s.n)) : all.filter((s, i) => all.findIndex((x) => x.url === s.url) === i);
  return { answer, sources };
}
