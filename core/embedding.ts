// The one embedding configuration. The web embedder, the Node build/test embedder, a future React Native
// embedder (onnxruntime-react-native) and knowledge.vectors.json must all match this exactly — tested.

export const EMBEDDING = {
  modelId: "Xenova/all-MiniLM-L6-v2", // sentence-transformers/all-MiniLM-L6-v2 converted to ONNX (Apache-2.0)
  revision: "751bff37182d3f1213fa05d7196b954e230abad9", // Hugging Face commit, pinned 2026-10-22
  onnxFile: "onnx/model_quantized.onnx", // 8-bit quantized (Transformers.js dtype "q8"), ~23 MB
  dtype: "q8",
  // BertTokenizer, lower-cased, max 512 tokens (from tokenizer_config.json); inputs here are short labels/entries.
  tokenizer: { class: "BertTokenizer", doLowerCase: true, maxLength: 512 },
  pooling: "mean",
  normalize: true, // unit length → cosine similarity = dot product
  dims: 384,
  // Embed ONE text per model call on every platform. With q8 quantization, activation scaling depends on the batch,
  // so the same text batched with others gets a slightly different vector (measured: cosine 0.99, max Δ 0.03).
  batch: 1,
} as const;

export type EmbeddingConfig = typeof EMBEDDING;
