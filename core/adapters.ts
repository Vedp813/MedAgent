// Platform adapters. core only depends on these interfaces; each app supplies an implementation.

export type OcrLine = {
  text: string;
  confidence: number; // 0–1 (adapters normalize: Tesseract reports 0–100)
  bbox: { x0: number; y0: number; x1: number; y1: number };
};

// `image` is whatever the platform can read: a File/Blob/canvas on the web, a file URI on React Native.
export interface OcrEngine {
  // `text`: the document's own reading order, when it has one (a PDF text layer). Lines are grouped by position,
  // which interleaves side-by-side columns; the EOB summary rules need the reading order.
  recognize(image: unknown, onProgress?: (fraction: number) => void): Promise<{ lines: OcrLine[]; text?: string }>;
}

// Must embed exactly as EMBEDDING (core/embedding.ts) describes — vectors from different settings aren't comparable.
export interface Embedder {
  readonly modelId: string;
  embed(texts: string[]): Promise<Float32Array[]>;
}
