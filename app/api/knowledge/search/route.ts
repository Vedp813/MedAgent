import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { EMBEDDING } from "@/core/embedding";
import { knowledgeModelId, knowledgeStore } from "@/lib/knowledge/store";

// FAQ search. The question is embedded on the user's device (lib/web/embedder.ts); only its 384 numbers come here —
// never the question text — and we return the closest knowledge entries. No AI service involved.

const Body = z.object({
  modelId: z.literal(EMBEDDING.modelId),
  vector: z.array(z.number().finite().min(-1).max(1)).length(EMBEDDING.dims),
});

// Below this similarity nothing is shown (the FAQ says it doesn't know rather than showing a random entry).
const MIN_SCORE = 0.35;

export async function POST(request: NextRequest) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success || body.data.modelId !== knowledgeModelId) {
    return NextResponse.json({ error: "Unsupported embedding" }, { status: 400 });
  }
  const matches = await knowledgeStore.search(body.data.vector, { k: 3, filter: (e) => e.kind !== "copay_card" });
  return NextResponse.json({
    results: matches.filter((m) => m.score >= MIN_SCORE).map((m) => ({ id: m.id, title: m.metadata.title, body: m.metadata.body, score: Math.round(m.score * 100) / 100 })),
  });
}
