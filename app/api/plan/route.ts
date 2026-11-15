import { NextResponse, type NextRequest } from "next/server";
import { Plan } from "@/core/plan";
import { clearCard, getCard, listEobs, saveCard } from "@/lib/plan/store";

// The user's insurance (card or typed in) and their EOB statements. Works signed in (stored in the account,
// encrypted) and anonymous (encrypted session cookies). Called through core/api.ts, so a mobile app can use it too.

export async function GET() {
  const [card, eobs] = await Promise.all([getCard(), listEobs()]);
  return NextResponse.json({ card, eobs }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: NextRequest) {
  const body = Plan.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Some plan details aren't valid" }, { status: 400 });
  // A re-scanned or re-typed card doesn't carry the drug-list entries; keep the ones already saved.
  const drugs = body.data.drugs ?? (await getCard())?.drugs;
  return NextResponse.json(await saveCard({ ...body.data, ...(drugs && { drugs }) }));
}

export async function DELETE() {
  await clearCard();
  return NextResponse.json({ ok: true });
}
