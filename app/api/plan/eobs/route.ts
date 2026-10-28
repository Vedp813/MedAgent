import { NextResponse, type NextRequest } from "next/server";
import { EobStatement } from "@/core/plan";
import { listEobs, saveEob } from "@/lib/plan/store";

// EOB statements: GET the list (newest first), POST one (the confirmed numbers only — never the document).

export async function GET() {
  return NextResponse.json({ eobs: await listEobs() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const body = EobStatement.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Some EOB details aren't valid" }, { status: 400 });
  const { deductibleTotal: t, deductibleMet: m, oopMax: om, oopMet: oo } = body.data;
  if ((t !== null && m !== null && m > t) || (om !== null && oo !== null && oo > om)) {
    return NextResponse.json({ error: "An amount met can't be more than its total." }, { status: 400 });
  }
  return NextResponse.json(await saveEob(body.data));
}
