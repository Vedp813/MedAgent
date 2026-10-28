// Node implementation of core's Embedder (Transformers.js + onnxruntime-node), for `npm run build:kb` and tests.
// Never import this from app code: onnxruntime-node is ~290 MB and would blow Vercel's function size limit.
// Relative imports with .ts extensions so scripts can run it on plain Node.
import type { Embedder } from "../../core/adapters.ts";
import { EMBEDDING } from "../../core/embedding.ts";

export async function createNodeEmbedder(): Promise<Embedder> {
  const { pipeline, env } = await import("@huggingface/transformers");
  env.cacheDir = "./node_modules/.cache/transformers"; // one download, reused by scripts/vendor-assets.mjs
  const extractor = await pipeline("feature-extraction", EMBEDDING.modelId, { dtype: EMBEDDING.dtype, revision: EMBEDDING.revision });
  return {
    modelId: EMBEDDING.modelId,
    // One text per call (EMBEDDING.batch): the q8 model's activation scaling depends on the batch, so batching
    // would give a text a slightly different vector depending on its neighbours.
    async embed(texts) {
      const out: Float32Array[] = [];
      for (const text of texts) {
        const t = await extractor([text], { pooling: EMBEDDING.pooling, normalize: EMBEDDING.normalize });
        out.push((t.data as Float32Array).slice(0, EMBEDDING.dims));
      }
      return out;
    },
  };
}
