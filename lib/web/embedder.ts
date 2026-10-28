// Browser implementation of core's Embedder: Transformers.js + onnxruntime-web, fully self-hosted.
// The library, the WASM runtime and the model files are served from /vendor (scripts/vendor-assets.mjs), so the
// browser downloads nothing from third parties and the text never leaves the device.
import type { Embedder } from "@/core/adapters";
import { EMBEDDING } from "@/core/embedding";

export const WEB_EMBEDDER_MODEL_ID = EMBEDDING.modelId; // checked against knowledge.vectors.json in tests

export type LoadProgress = { loaded: number; total: number }; // bytes of model files

type Extractor = (texts: string[], opts: { pooling: string; normalize: boolean }) => Promise<{ dims: number[]; data: Float32Array }>;
type TransformersModule = {
  env: { allowRemoteModels: boolean; allowLocalModels: boolean; localModelPath: string; backends: { onnx: { wasm: { wasmPaths: string } } } };
  pipeline: (task: string, model: string, opts: object) => Promise<Extractor>;
};

let loading: Promise<Embedder> | null = null;

// Loads once per page (and the browser caches the files). Only call this on the scan / FAQ paths.
export function loadWebEmbedder(onProgress?: (p: LoadProgress) => void): Promise<Embedder> {
  return (loading ??= (async () => {
    // A same-origin ES module loaded at runtime, not bundled (Transformers.js's Node fallbacks confuse bundlers).
    const url = "/vendor/transformers/transformers.min.js";
    const t = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as TransformersModule;
    t.env.allowRemoteModels = false;
    t.env.allowLocalModels = true;
    t.env.localModelPath = "/vendor/models/";
    t.env.backends.onnx.wasm.wasmPaths = "/vendor/ort/";

    const files = new Map<string, { loaded: number; total: number }>();
    const extractor = await t.pipeline("feature-extraction", EMBEDDING.modelId, {
      dtype: EMBEDDING.dtype,
      progress_callback: (e: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (e.status !== "progress" || !e.file) return;
        files.set(e.file, { loaded: e.loaded ?? 0, total: e.total ?? 0 });
        const sum = [...files.values()].reduce((a, f) => ({ loaded: a.loaded + f.loaded, total: a.total + f.total }), { loaded: 0, total: 0 });
        onProgress?.(sum);
      },
    });

    return {
      modelId: EMBEDDING.modelId,
      // One text per call — see EMBEDDING.batch.
      async embed(texts: string[]) {
        const out: Float32Array[] = [];
        for (const text of texts) {
          const t = await extractor([text], { pooling: EMBEDDING.pooling, normalize: EMBEDDING.normalize });
          out.push(t.data.slice(0, EMBEDDING.dims));
        }
        return out;
      },
    };
  })().catch((e) => {
    loading = null; // let the user retry
    throw e;
  }));
}
