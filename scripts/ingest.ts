// Load the RAG corpus: download each document in documents/sources.json, split it into chunks,
// embed them with Gemini and store them in insurance_knowledge. Safe to re-run: a document's old rows are replaced.
//
//   npm run ingest            # all sources
//   npm run ingest -- --dry   # download + chunk only, print stats (no API keys used)

import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { extractText, getDocumentProxy } from "unpdf";
import { chunkText } from "../lib/ai/chunk.ts";
import { embed } from "../lib/ai/gemini.ts";

type Source = { title: string; url: string };

const dry = process.argv.includes("--dry");
const BATCH = 50; // chunks per embedding request
const sources: Source[] = JSON.parse(await readFile(new URL("../documents/sources.json", import.meta.url), "utf8"));
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Free-tier embedding quota is per minute; back off and retry on rate limits.
async function embedWithRetry(texts: string[]): Promise<number[][]> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await embed(texts, "RETRIEVAL_DOCUMENT");
    } catch (e) {
      if (attempt >= 5) throw e;
      console.warn(`  embedding failed (${(e as Error).message.slice(0, 80)}), retrying in ${attempt * 15}s`);
      await sleep(attempt * 15_000);
    }
  }
}

async function download(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 MedAgent-ingest" }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${res.status} downloading ${url}`);
  const pdf = await getDocumentProxy(new Uint8Array(await res.arrayBuffer()));
  return (await extractText(pdf, { mergePages: true })).text;
}

let total = 0;
for (const source of sources) {
  const chunks = chunkText(await download(source.url));
  console.log(`${source.title}: ${chunks.length} chunks`);
  total += chunks.length;
  if (dry) {
    console.log(`  e.g. "${chunks[Math.floor(chunks.length / 2)].slice(0, 160).replace(/\n/g, " ")}…"`);
    continue;
  }

  const rows = [];
  for (let i = 0; i < chunks.length; i += BATCH) {
    const batch = chunks.slice(i, i + BATCH);
    const vectors = await embedWithRetry(batch);
    rows.push(...batch.map((content, j) => ({
      content,
      metadata: { title: source.title, url: source.url, chunk: i + j },
      embedding: JSON.stringify(vectors[j]),
    })));
  }

  // Replace only after every chunk embedded, so a failed run never leaves a document half-loaded.
  const del = await db.from("insurance_knowledge").delete().eq("metadata->>url", source.url);
  if (del.error) throw del.error;
  const ins = await db.from("insurance_knowledge").insert(rows);
  if (ins.error) throw ins.error;
  console.log(`  stored ${rows.length} rows`);
}
console.log(`${dry ? "Dry run" : "Done"}: ${total} chunks from ${sources.length} documents`);
