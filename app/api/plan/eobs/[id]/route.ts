import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { deleteEob } from "@/lib/plan/store";

export async function DELETE(_request: NextRequest, { params }: RouteContext<"/api/plan/eobs/[id]">) {
  const { id } = await params;
  if (id !== "session" && !z.uuid().safeParse(id).success) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await deleteEob(id);
  return NextResponse.json({ ok: true });
}
