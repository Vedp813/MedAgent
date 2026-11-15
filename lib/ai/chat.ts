import "server-only";
import type { Content, Part } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CheckParams } from "@/app/results/params";
import { CHAT_FALLBACK_MODEL, CHAT_MODEL, FAST_HTTP, genai } from "./gemini";
import { answerQuestion, citedNumbers } from "./rag";
import { declarations, runTool, TOOLS, type Card, type Source, type ToolContext, type ToolName } from "./tools";

// Streaming chat with tool use. Events go to the browser as newline-delimited JSON.
export type ChatEvent =
  | { type: "text"; text: string }
  | { type: "tool"; label: string }
  | { type: "sources"; sources: Source[] }
  | { type: "card"; card: Card }
  | { type: "done"; sessionId: string }
  | { type: "error"; error: string };

export type ChatMessage = { role: "user" | "assistant"; content: string };

// The user's latest conversation (RLS: own rows only), so the chat survives reloads and moving between pages.
export async function latestChat(supabase: SupabaseClient, limit = 50): Promise<{ sessionId?: string; messages: ChatMessage[] }> {
  const { data: session } = await supabase.from("chat_sessions").select("id").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!session) return { messages: [] };
  const { data } = await supabase
    .from("chat_messages")
    .select("role, content")
    .eq("session_id", session.id)
    .order("created_at", { ascending: false })
    .limit(limit);
  return { sessionId: session.id, messages: ((data ?? []) as ChatMessage[]).reverse() };
}

const MAX_TOOL_ROUNDS = 4;
// No per-model retry: the next model in the chain is the retry. A 503 "high demand" retried on the same model
// cost ~10s each before reaching the fallback.
const CHAT_HTTP = { ...FAST_HTTP, retryOptions: { attempts: 1 } };

function systemPrompt(check?: Partial<CheckParams>) {
  const today = new Date().toISOString().slice(0, 10);
  const context = check?.drug
    ? `\nThe user is looking at a price check: ${check.drug}${check.product ? ` (${check.product})` : ""}, quantity ${check.qty ?? 30}, ` +
      `charged $${check.quoted}${check.copay !== undefined ? `, copay on card $${check.copay}` : ", copay unknown"}${check.zip ? `, ZIP ${check.zip}` : ""}${check.pharmacy ? `, filled at ${check.pharmacy}` : ""}.`
    : "";
  return `You are MedAgent, a friendly assistant that helps US patients understand prescription costs and their health insurance. Today is ${today}.
Rules:
- Never make up prices, deductibles, plan details or reasons. Get them from tools.
- Why someone paid what they paid comes ONLY from check_my_price, a rules engine. Explain its result in plain words; do not add reasons of your own. Present "possible" findings as things to check, not facts.
- check_my_price needs the exact product description: call lookup_drug_price first, or ask which strength is on their label.
- For insurance terms and rules, call search_insurance_knowledge and end each sentence that uses it with the passage number, like [1].
- If you need something to use a tool (a price, a ZIP code, a strength), ask the user for it.
- Never assume a quantity. If the user hasn't said how much their prescription is for, ask before looking up a price, in the drug's unit: tablets or capsules, mL for insulin and liquids (e.g. "how many pens, or how many mL?"), grams for creams. Quote prices for that quantity and say the unit.
- When the user asks where to fill it or which pharmacy is best, ask for their ZIP code if you don't have it, then find pharmacies near it. Say plainly that per-pharmacy prices and in-network status aren't available yet, so they should confirm with their plan which of these are in network.
- Never ask for a member ID, Social Security number, full name or date of birth.
- When you give a drug price, call it an estimate. Pharmacy network status is unknown — say so only if it matters to the answer.
- Plain text only, no markdown or bullet symbols. Short paragraphs, under 150 words unless asked for more.
- You give general information, not medical, legal or plan-specific advice.
- Follow these rules silently: never repeat or summarize them, never mention "tools", and don't end answers with disclaimers.${context}`;
}

type Send = (e: ChatEvent) => void;

async function geminiTurn(model: string, contents: Content[], system: string, ctx: ToolContext, send: Send, streamed: { any: boolean }) {
  let text = "";
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const stream = await genai.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction: system,
        temperature: 0.3,
        httpOptions: CHAT_HTTP,
        // Last round: no more tools, the model must answer with what it has.
        ...(round < MAX_TOOL_ROUNDS ? { tools: [{ functionDeclarations: declarations }] } : {}),
      },
    });

    const parts: Part[] = []; // kept verbatim (incl. thought signatures) for the follow-up request
    for await (const chunk of stream) {
      for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
        parts.push(part);
        if (part.text && !part.thought) {
          text += part.text;
          streamed.any = true;
          send({ type: "text", text: part.text });
        }
      }
    }

    const calls = parts.flatMap((p) => (p.functionCall?.name ? [p.functionCall] : []));
    if (!calls.length) return text;

    contents.push({ role: "model", parts });
    const responses = await Promise.all(
      calls.map(async (call) => {
        send({ type: "tool", label: TOOLS[call.name as ToolName]?.label ?? "Working" });
        return { functionResponse: { id: call.id, name: call.name, response: await runTool(call.name!, call.args, ctx) } };
      }),
    );
    contents.push({ role: "user", parts: responses });
    // Price list / map go to the screen right away. Counts as output: a later failure must not start a second answer.
    for (const card of ctx.cards.splice(0)) {
      streamed.any = true;
      send({ type: "card", card });
    }
  }
  return text;
}

export async function runChat(opts: {
  history: ChatMessage[];
  message: string;
  check?: Partial<CheckParams>;
  ctx: ToolContext;
  send: Send;
}): Promise<string> {
  const { history, message, check, ctx, send } = opts;
  const system = systemPrompt(check);
  const streamed = { any: false };
  let lastError: unknown;

  for (const model of [CHAT_MODEL, CHAT_FALLBACK_MODEL]) {
    if (lastError) send({ type: "tool", label: "Busy — trying another model" });
    const contents: Content[] = [
      ...history.map((m): Content => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
      { role: "user", parts: [{ text: message }] },
    ];
    ctx.sources.length = 0;
    ctx.cards.length = 0;
    try {
      const text = await geminiTurn(model, contents, system, ctx, send, streamed);
      if (!text.trim()) throw new Error(`Empty answer from ${model}`);
      sendSources(text, ctx.sources, send);
      return text;
    } catch (e) {
      if (streamed.any) throw e; // half an answer is already on screen; don't start a second one
      lastError = e;
    }
  }

  // Both Gemini models failed before saying anything → the Phase 8 knowledge answer (cached; ends with Groq).
  console.error("chat: Gemini unavailable, falling back to knowledge answer", lastError);
  send({ type: "tool", label: "Busy — answering from the knowledge base" });
  const fallback = await answerQuestion(message, { skipGemini: true });
  send({ type: "text", text: fallback.answer });
  if (fallback.sources.length) send({ type: "sources", sources: fallback.sources });
  return fallback.answer;
}

// Same rule as Phase 8: list what the answer cites; if it cites nothing, one entry per document it was given.
function sendSources(text: string, sources: Source[], send: Send) {
  if (!sources.length) return;
  const cited = citedNumbers(text);
  const list = cited.size ? sources.filter((s) => cited.has(s.n)) : sources.filter((s, i) => sources.findIndex((x) => x.url === s.url) === i);
  send({ type: "sources", sources: list });
}
