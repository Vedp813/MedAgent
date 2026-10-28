// Embed every knowledge-base entry locally and write core/knowledge/knowledge.vectors.json.
//   npm run build:kb      (re-run whenever core/knowledge/*.json changes; the test suite checks it's up to date)
// No hosted services: the model runs on this machine (Transformers.js + onnxruntime-node).
import { writeFile } from "node:fs/promises";
import { EMBEDDING } from "../core/embedding.ts";
import { embedText, ENTRIES, type KnowledgeVectors } from "../core/knowledge.ts";
import { createNodeEmbedder } from "../lib/node/embedder.ts";

const embedder = await createNodeEmbedder();
const vectors = await embedder.embed(ENTRIES.map(embedText));

const out: KnowledgeVectors = {
  modelId: EMBEDDING.modelId,
  revision: EMBEDDING.revision,
  dims: EMBEDDING.dims,
  builtAt: new Date().toISOString().slice(0, 10),
  // 5 decimals: cosine ranking is unchanged and the file stays small.
  entries: ENTRIES.map((e, i) => ({ id: e.id, vector: Array.from(vectors[i], (x) => Math.round(x * 1e5) / 1e5) })),
};
const path = new URL("../core/knowledge/knowledge.vectors.json", import.meta.url);
await writeFile(path, JSON.stringify(out));
console.log(`Embedded ${out.entries.length} entries with ${out.modelId} → ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
