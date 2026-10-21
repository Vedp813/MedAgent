import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { CheckParams } from "@/app/results/params";
import { runChat, type ChatEvent, type ChatMessage } from "@/lib/ai/chat";
import type { Source } from "@/lib/ai/tools";
import { redactPII } from "@/lib/redact";
import { createClient } from "@/lib/supabase/server";
import { tierOf } from "@/lib/tiers";

// POST { sessionId?, message, check? } → streams newline-delimited JSON ChatEvents.
// Conversation is stored in chat_sessions / chat_messages (RLS: the user's own rows only).

const Body = z.object({
  sessionId: z.uuid().optional(),
  message: z.string().trim().min(1).max(1000),
  check: CheckParams.partial().optional(), // the price check the user is looking at, if any
});
// Protects the free Gemini quota. ponytail: counted from audit_log; move to a real rate limiter if traffic grows.
const DAILY_LIMIT = 30;
const HISTORY = 20; // earlier messages sent back to the model

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Message must be 1–1000 characters" }, { status: 400 });
  const { check } = body.data;
  const message = redactPII(body.data.message); // never store or send SSNs, member IDs, emails, phone numbers

  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await supabase.from("audit_log").select("id", { count: "exact", head: true }).eq("action", "CHAT_MESSAGE").gte("created_at", since);
  if ((count ?? 0) >= DAILY_LIMIT) {
    return NextResponse.json({ error: `You've reached today's limit of ${DAILY_LIMIT} messages. Try again tomorrow.` }, { status: 429 });
  }

  // Continue the user's own session (RLS hides anyone else's) or start a new one.
  let sessionId = body.data.sessionId;
  if (sessionId) {
    const { data: own } = await supabase.from("chat_sessions").select("id").eq("id", sessionId).maybeSingle();
    if (!own) sessionId = undefined;
  }
  if (!sessionId) {
    const { data: created, error } = await supabase.from("chat_sessions").insert({}).select("id").single();
    if (error) return NextResponse.json({ error: "Could not start a chat" }, { status: 500 });
    sessionId = created.id as string;
  }

  const { data: past } = await supabase
    .from("chat_messages")
    .select("role, content")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(HISTORY);
  const history = ((past ?? []) as ChatMessage[]).reverse();

  await supabase.from("chat_messages").insert({ session_id: sessionId, role: "user", content: message });
  await supabase.from("audit_log").insert({ action: "CHAT_MESSAGE", resource_id: sessionId, ip_address: request.headers.get("x-forwarded-for") });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: ChatEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      const sources: Source[] = [];
      try {
        const answer = await runChat({ history, message, check, ctx: { supabase, sources, cards: [], tier: tierOf(data.user) }, send });
        await supabase.from("chat_messages").insert({ session_id: sessionId, role: "assistant", content: answer });
        send({ type: "done", sessionId: sessionId! });
      } catch (e) {
        console.error("chat failed", e);
        send({ type: "error", error: "The assistant is busy right now. Try again in a minute." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
