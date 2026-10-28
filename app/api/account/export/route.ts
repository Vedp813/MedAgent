import { NextResponse } from "next/server";
import { getCard, listEobs } from "@/lib/plan/store";
import { createClient } from "@/lib/supabase/server";

// GET → a JSON file with everything stored about the signed-in user (right of access). RLS limits every query
// to their own rows. EOB PDFs are not included: they are deleted right after parsing and never kept.
export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [card, eobStatements, eobs, searches, sessions, messages, audit] = await Promise.all([
    getCard(), // decrypted: the export is for the user to read
    listEobs(),
    supabase.from("eob_documents").select("*").order("created_at"),
    supabase.from("drug_searches").select("*").order("created_at"),
    supabase.from("chat_sessions").select("*").order("created_at"),
    supabase.from("chat_messages").select("session_id, role, content, created_at").order("created_at"),
    supabase.from("audit_log").select("action, resource_id, created_at").order("created_at"),
  ]);
  await supabase.from("audit_log").insert({ action: "ACCOUNT_EXPORT" });

  const body = {
    exportedAt: new Date().toISOString(),
    account: { id: user.id, email: user.email, createdAt: user.created_at, plan: user.app_metadata?.plan ?? "free" },
    insurance: card,
    eobStatements,
    planDetailsFromEOBs: eobs.data ?? [],
    drugSearches: searches.data ?? [],
    chatSessions: sessions.data ?? [],
    chatMessages: messages.data ?? [],
    activityLog: audit.data ?? [],
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="medagent-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
